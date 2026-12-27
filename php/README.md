# iSign PHP signing service

GitHub Pages is static hosting and cannot execute PHP. Deploy this folder to a separate HTTPS PHP 8.1+ server.

## Requirements
- PHP 8.1+
- PHP extensions: fileinfo, zip
- [zsign](https://github.com/zhlynn/zsign) installed on the server
- HTTPS, a request body limit suitable for your IPA size, and a private server filesystem

## Server configuration
Set these environment variables in the PHP host:

- `ISIGN_SIGNER_TOKEN`: long random bearer token required for every signing request.
- `ISIGN_ZSIGN_PATH`: absolute path to the zsign executable (default `/usr/local/bin/zsign`).
- `ISIGN_ALLOWED_ORIGIN`: exact GitHub Pages origin, e.g. `https://ftrevino739-ctrl.github.io`.

Configure PHP limits to match your maximum IPA size, for example `upload_max_filesize=1024M`, `post_max_size=1030M`, and a sufficiently long `max_execution_time`. Enforce disk quotas and request throttling at the web server.

## Deploy
1. Copy `sign.php` to your HTTPS PHP host.
2. Install and test zsign on that host.
3. Set the environment variables above.
4. Set `window.ISIGN_SIGNER_ENDPOINT` in the site's `signer-config.js` to the full HTTPS URL of `sign.php`.
5. Enter the bearer token in the website's Server token field when signing.

The endpoint validates the IPA ZIP structure, uses argument-array process execution (no shell string interpolation), stores uploads in a private temporary directory, and deletes temporary files after returning the signed IPA. Uploaded certificate material and passwords are sensitive: deploy only on a host you control, do not enable request-body logging, and rotate/revoke credentials if exposure is suspected.

## Signing compatibility
zsign is responsible for the actual code signing. A certificate, private key and provisioning profile must match the app's entitlements and bundle identifier. This endpoint does not bypass Apple's signing requirements or certificate revocation.
