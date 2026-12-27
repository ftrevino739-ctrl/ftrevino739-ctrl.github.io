<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
$zsign = getenv('ISIGN_ZSIGN_PATH') ?: '/usr/local/bin/zsign';
$ready = is_executable($zsign) && class_exists(ZipArchive::class) && (getenv('ISIGN_SIGNER_TOKEN') ?: '') !== '';
http_response_code($ready ? 200 : 503);
echo json_encode(['service'=>'iSign PHP signer','status'=>$ready?'ready':'not_configured','engine'=>is_executable($zsign)?'zsign':'missing','zip'=>class_exists(ZipArchive::class),'authentication'=>(getenv('ISIGN_SIGNER_TOKEN') ?: '') !== ''], JSON_UNESCAPED_SLASHES);
