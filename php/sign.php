<?php
declare(strict_types=1);

/* iSign IPA signer. PHP 8.1+, ZipArchive, zsign. */
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
$allowedOrigin = getenv('ISIGN_ALLOWED_ORIGIN') ?: '';
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($allowedOrigin !== '' && hash_equals($allowedOrigin, $origin)) {
    header('Access-Control-Allow-Origin: ' . $allowedOrigin);
    header('Vary: Origin');
    header('Access-Control-Allow-Headers: Authorization, Content-Type');
    header('Access-Control-Allow-Methods: POST, OPTIONS');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }
function failRequest(int $status, string $message): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => $message], JSON_UNESCAPED_SLASHES);
    exit;
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') failRequest(405, 'POST required.');
$expectedToken = getenv('ISIGN_SIGNER_TOKEN') ?: '';
$auth = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
if (strlen($expectedToken) < 32 || !preg_match('/^Bearer\s+(.+)$/i', $auth, $matches) || !hash_equals($expectedToken, trim($matches[1]))) {
    failRequest(401, 'Invalid or missing server access token.');
}
if (!class_exists(ZipArchive::class)) failRequest(500, 'ZipArchive is unavailable.');
foreach (['ipa', 'certificate', 'profile'] as $field) {
    if (!isset($_FILES[$field]) || $_FILES[$field]['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($_FILES[$field]['tmp_name'])) {
        failRequest(400, 'Missing or invalid upload: ' . $field);
    }
}
$maxBytes = 1024 * 1024 * 1024;
foreach (['ipa', 'certificate', 'profile'] as $field) {
    if ((int)$_FILES[$field]['size'] <= 0 || (int)$_FILES[$field]['size'] > $maxBytes) failRequest(413, 'Each uploaded file must be smaller than 1 GB.');
}
if (!str_ends_with(strtolower((string)$_FILES['ipa']['name']), '.ipa')) failRequest(400, 'The application file must be an IPA.');
if (!preg_match('/\.(p12|pfx)$/i', (string)$_FILES['certificate']['name'])) failRequest(400, 'The certificate must be P12 or PFX.');
if (!str_ends_with(strtolower((string)$_FILES['profile']['name']), '.mobileprovision')) failRequest(400, 'The profile must be a .mobileprovision file.');
$password = (string)($_POST['password'] ?? '');
if ($password === '' || strlen($password) > 1024) failRequest(400, 'Certificate password is required.');
$zsign = getenv('ISIGN_ZSIGN_PATH') ?: '/usr/local/bin/zsign';
if (!is_executable($zsign)) failRequest(503, 'Signing engine is not installed.');
$workRoot = sys_get_temp_dir() . '/isign-' . bin2hex(random_bytes(16));
if (!mkdir($workRoot, 0700, true)) failRequest(500, 'Could not create a private signing workspace.');
$cleanup = static function (string $dir): void {
    if (!is_dir($dir)) return;
    $items = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
    foreach ($items as $item) { $item->isDir() ? @rmdir($item->getPathname()) : @unlink($item->getPathname()); }
    @rmdir($dir);
};
try {
    $ipa = $workRoot . '/input.ipa';
    $cert = $workRoot . '/identity.p12';
    $profile = $workRoot . '/profile.mobileprovision';
    $output = $workRoot . '/signed.ipa';
    if (!move_uploaded_file($_FILES['ipa']['tmp_name'], $ipa) ||
        !move_uploaded_file($_FILES['certificate']['tmp_name'], $cert) ||
        !move_uploaded_file($_FILES['profile']['tmp_name'], $profile)) {
        throw new RuntimeException('Could not move uploads into the private signing workspace.');
    }
    $archive = new ZipArchive();
    if ($archive->open($ipa) !== true) throw new RuntimeException('The IPA is not a valid ZIP archive.');
    $hasApp = false;
    for ($i = 0; $i < $archive->numFiles; $i++) {
        $entry = $archive->getNameIndex($i);
        if (is_string($entry) && preg_match('#^Payload/[^/]+\.app/Info\.plist$#', $entry)) { $hasApp = true; break; }
    }
    $archive->close();
    if (!$hasApp) throw new RuntimeException('The IPA does not contain a valid Payload app bundle.');
    $stdoutPath = $workRoot . '/stdout.log';
    $stderrPath = $workRoot . '/stderr.log';
    // Argument-array execution avoids shell interpolation; -f disables stale cache reuse.
    $command = [$zsign, '-f', '-k', $cert, '-p', $password, '-m', $profile, '-z', '9', '-o', $output, $ipa];
    $descriptors = [0 => ['pipe', 'r'], 1 => ['file', $stdoutPath, 'w'], 2 => ['file', $stderrPath, 'w']];
    $process = proc_open($command, $descriptors, $pipes, $workRoot, ['PATH' => '/usr/local/bin:/usr/bin:/bin']);
    if (!is_resource($process)) throw new RuntimeException('Could not start zsign.');
    fclose($pipes[0]);
    $exitCode = proc_close($process);
    if ($exitCode !== 0 || !is_file($output) || filesize($output) === 0) {
        $diagnostic = is_file($stderrPath) ? (string)file_get_contents($stderrPath) : '';
        error_log('iSign zsign failed (exit ' . $exitCode . '): ' . substr($diagnostic, 0, 1500));
        throw new RuntimeException('Signing failed. Check the certificate password and that the certificate, profile and app identifier match.');
    }
    header('Content-Type: application/octet-stream');
    header('Content-Disposition: attachment; filename="iSign-signed.ipa"');
    header('Content-Length: ' . filesize($output));
    readfile($output);
} catch (Throwable $error) {
    $cleanup($workRoot);
    failRequest(422, $error->getMessage());
}
$cleanup($workRoot);
