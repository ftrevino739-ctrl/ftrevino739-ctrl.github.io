<?php
declare(strict_types=1);

/*
 * iSign PHP IPA signing endpoint.
 * Requirements: PHP 8.1+, ZipArchive, fileinfo, zsign installed on the host.
 * Configure ISIGN_SIGNER_TOKEN, ISIGN_ZSIGN_PATH and ISIGN_ALLOWED_ORIGIN.
 */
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
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
function failRequest(int $status, string $message): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => $message], JSON_UNESCAPED_SLASHES);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') failRequest(405, 'POST required.');
$expectedToken = getenv('ISIGN_SIGNER_TOKEN') ?: '';
$auth = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
if ($expectedToken === '' || !preg_match('/^Bearer\s+(.+)$/i', $auth, $matches) || !hash_equals($expectedToken, trim($matches[1]))) {
    failRequest(401, 'Invalid or missing server access token.');
}
foreach (['ipa', 'certificate', 'profile'] as $field) {
    if (!isset($_FILES[$field]) || $_FILES[$field]['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($_FILES[$field]['tmp_name'])) {
        failRequest(400, 'Missing or invalid upload: ' . $field);
    }
}
$maxBytes = 1024 * 1024 * 1024;
foreach (['ipa', 'certificate', 'profile'] as $field) {
    if ((int)$_FILES[$field]['size'] <= 0 || (int)$_FILES[$field]['size'] > $maxBytes) failRequest(413, 'Upload exceeds the 1 GB limit.');
}
$ipaName = strtolower((string)$_FILES['ipa']['name']);
$certName = strtolower((string)$_FILES['certificate']['name']);
$profileName = strtolower((string)$_FILES['profile']['name']);
if (!str_ends_with($ipaName, '.ipa')) failRequest(400, 'The application file must be an IPA.');
if (!preg_match('/\.(p12|pfx)$/', $certName)) failRequest(400, 'The certificate must be P12 or PFX.');
if (!str_ends_with($profileName, '.mobileprovision')) failRequest(400, 'The profile must be a .mobileprovision file.');
$password = (string)($_POST['password'] ?? '');
if ($password === '' || strlen($password) > 1024) failRequest(400, 'Certificate password is required.');
if (!class_exists(ZipArchive::class)) failRequest(500, 'ZipArchive is not installed on the signing host.');
$workRoot = sys_get_temp_dir() . '/isign-' . bin2hex(random_bytes(16));
if (!mkdir($workRoot, 0700, true)) failRequest(500, 'Could not create a secure signing workspace.');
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
        throw new RuntimeException('Could not move uploaded files into the signing workspace.');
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
    $zsign = getenv('ISIGN_ZSIGN_PATH') ?: '/usr/local/bin/zsign';
    if (!is_executable($zsign)) throw new RuntimeException('zsign is not installed or ISIGN_ZSIGN_PATH is incorrect.');
    $command = [$zsign, '-k', $cert, '-p', $password, '-m', $profile, '-o', $output, $ipa];
    $descriptors = [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']];
    $process = proc_open($command, $descriptors, $pipes, $workRoot, ['PATH' => '/usr/local/bin:/usr/bin:/bin']);
    if (!is_resource($process)) throw new RuntimeException('Could not start the signing engine.');
    fclose($pipes[0]);
    $stdout = stream_get_contents($pipes[1]); fclose($pipes[1]);
    $stderr = stream_get_contents($pipes[2]); fclose($pipes[2]);
    $exitCode = proc_close($process);
    if ($exitCode !== 0 || !is_file($output) || filesize($output) === 0) {
        error_log('iSign zsign failure: ' . substr((string)$stderr, 0, 2000));
        throw new RuntimeException('zsign could not sign this IPA. Check the certificate, profile, password and bundle identifier.');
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
