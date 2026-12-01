# syntax=docker/dockerfile:1
#
# CineBook API — PHP 8.3 + Apache + pdo_mysql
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

# --- Driver MySQL (mysqlnd có sẵn trong image chính thức) -------------------
RUN set -eux; \
    docker-php-ext-install -j"$(nproc)" pdo_mysql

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
