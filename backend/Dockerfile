# syntax=docker/dockerfile:1
#
# CineBook API — PHP 8.3 + Apache + Microsoft ODBC Driver 18 + sqlsrv/pdo_sqlsrv
# Dùng cho Render > Web Service > Runtime: Docker.
#
# Build context = thư mục backend (Render "Root Directory" = CineBookProject/backend,
# "Dockerfile Path" = ./Dockerfile).

# ---------------------------------------------------------------------------
# 1. Cài dependency Composer ở stage riêng để image cuối không chứa Composer
# ---------------------------------------------------------------------------
FROM composer:2 AS vendor

WORKDIR /app

COPY composer.json composer.lock ./
RUN composer install \
        --no-dev \
        --no-interaction \
        --no-progress \
        --prefer-dist \
        --no-scripts \
        --optimize-autoloader

# ---------------------------------------------------------------------------
# 2. Image chạy thật
# ---------------------------------------------------------------------------
FROM php:8.3-apache-bookworm

ENV APACHE_DOCUMENT_ROOT=/var/www/html/public \
    PHP_INI_DIR=/usr/local/etc/php

# --- Microsoft ODBC Driver 18 + driver PHP cho SQL Server -------------------
# sqlsrv/pdo_sqlsrv 5.13.3 là bản PECL hỗ trợ PHP 8.3 (5.14+ đã bỏ PHP 8.3).
RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends \
        apt-transport-https \
        ca-certificates \
        curl \
        gnupg \
        unzip \
        unixodbc-dev \
        libgssapi-krb5-2 \
        g++ \
        make; \
    curl -fsSL https://packages.microsoft.com/keys/microsoft.asc \
        | gpg --dearmor -o /usr/share/keyrings/microsoft-prod.gpg; \
    echo "deb [arch=amd64 signed-by=/usr/share/keyrings/microsoft-prod.gpg] https://packages.microsoft.com/debian/12/prod bookworm main" \
        > /etc/apt/sources.list.d/mssql-release.list; \
    apt-get update; \
    ACCEPT_EULA=Y apt-get install -y --no-install-recommends msodbcsql18; \
    pecl install sqlsrv-5.13.3; \
    pecl install pdo_sqlsrv-5.13.3; \
    docker-php-ext-enable sqlsrv pdo_sqlsrv; \
    apt-get purge -y --auto-remove g++ make; \
    rm -rf /var/lib/apt/lists/* /tmp/pear

# mbstring có sẵn trong image chính thức; chỉ cài nếu thiếu.
RUN php -m | grep -qi '^mbstring$' || docker-php-ext-install -j"$(nproc)" mbstring

# --- Cấu hình Apache + PHP --------------------------------------------------
RUN a2enmod rewrite headers remoteip setenvif

COPY docker/apache-vhost.conf /etc/apache2/sites-available/000-default.conf
COPY docker/php.ini /usr/local/etc/php/conf.d/zz-cinebook.ini
COPY docker/entrypoint.sh /usr/local/bin/cinebook-entrypoint

RUN sed -i 's/\r$//' \
        /etc/apache2/sites-available/000-default.conf \
        /usr/local/etc/php/conf.d/zz-cinebook.ini \
        /usr/local/bin/cinebook-entrypoint \
    && chmod +x /usr/local/bin/cinebook-entrypoint

# --- Mã nguồn ---------------------------------------------------------------
WORKDIR /var/www/html

COPY --from=vendor /app/vendor ./vendor
COPY . .

# .env KHÔNG được copy vào image (xem .dockerignore) — cấu hình lấy từ Environment Variables.
RUN mkdir -p storage/sessions \
    && chown -R www-data:www-data storage \
    && chmod -R 775 storage

EXPOSE 10000

ENTRYPOINT ["cinebook-entrypoint"]
CMD ["apache2-foreground"]
