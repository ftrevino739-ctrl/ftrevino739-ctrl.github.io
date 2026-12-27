FROM php:8.3-apache AS zsign-build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates git g++ make pkg-config libssl-dev && rm -rf /var/lib/apt/lists/*
ARG ZSIGN_VERSION=v1.1.3
RUN git clone --depth 1 --branch ${ZSIGN_VERSION} https://github.com/zhlynn/zsign.git /tmp/zsign && make -C /tmp/zsign/build/linux -j2 && install -m 0755 /tmp/zsign/bin/zsign /usr/local/bin/zsign && /usr/local/bin/zsign -v

FROM php:8.3-apache
RUN apt-get update && apt-get install -y --no-install-recommends libzip4 libzip-dev && docker-php-ext-install zip && apt-get purge -y --auto-remove libzip-dev && rm -rf /var/lib/apt/lists/*
COPY --from=zsign-build /usr/local/bin/zsign /usr/local/bin/zsign
COPY sign.php /var/www/html/sign.php
COPY health.php /var/www/html/health.php
COPY php.ini /usr/local/etc/php/conf.d/isign.ini
COPY apache-timeout.conf /etc/apache2/conf-enabled/isign-timeout.conf
RUN chown -R www-data:www-data /var/www/html && chmod 0555 /usr/local/bin/zsign && php -m | grep -q '^zip$' && /usr/local/bin/zsign -v
EXPOSE 80
