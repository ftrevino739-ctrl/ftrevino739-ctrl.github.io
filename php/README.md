# iSign PHP signing service

This service runs PHP 8.3 + Apache + upstream zsign v1.1.3. The static website remains on GitHub Pages; PHP runs as a separate HTTPS web service.

## Deploy on Render

1. Open Render and choose New → Blueprint.
2. Select this repository: ftrevino739-ctrl/ftrevino739-ctrl.github.io.
3. Render reads the root render.yaml. Review the service named isign-signer and confirm creation.
4. Wait for the Docker build and health check to pass.
5. In the Render service Environment page, copy the generated ISIGN_SIGNER_TOKEN value. Keep it private.
6. Set window.ISIGN_SIGNER_ENDPOINT in the website root signer-config.js to https://YOUR-SERVICE.onrender.com/sign.php, then commit that file.
7. In iSign's signer form, paste the generated token in Server token.

The Blueprint uses a paid Starter web service because IPA signing is CPU- and memory-intensive. Review Render's current price before confirming creation.

## Local Docker test

    docker build -f php/Dockerfile -t isign-signer ./php
    docker run --rm -p 8080:80 -e ISIGN_SIGNER_TOKEN='replace-with-a-long-random-secret' -e ISIGN_ALLOWED_ORIGIN='http://localhost:8080' isign-signer
    curl http://localhost:8080/health.php

## Configuration

- ISIGN_SIGNER_TOKEN: required bearer token; Render generates one through the Blueprint.
- ISIGN_ALLOWED_ORIGIN: exact website origin allowed by CORS.
- ISIGN_ZSIGN_PATH: path to the zsign executable.

The container builds zsign from upstream v1.1.3 and installs PHP ZipArchive. PHP upload limits are set to 1 GB per file. The service needs sufficient RAM, temporary disk and CPU for the IPA size.

## Security and signing notes

- Use HTTPS only. Never share certificates or passwords in public issues or chat.
- Uploads are held in a private temporary directory and removed after the response.
- The endpoint requires a bearer token and uses proc_open argument arrays rather than shell command strings.
- Use only certificates and provisioning profiles you are authorized to use. The profile, signing identity, bundle ID and entitlements must be compatible.
- This first web flow accepts one provisioning profile. Apps with extensions that require separate profiles need a later multi-profile UI/backend update.
- Do not enable request-body logging. Rotate the signing token and revoke/replace exposed signing credentials.
- Temporary files are not retained as a product feature.

GitHub Pages cannot execute PHP, so the website and backend must remain separate services.
