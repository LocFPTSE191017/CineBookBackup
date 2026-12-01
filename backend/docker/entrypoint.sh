#!/bin/sh
# Entrypoint cho Render: Render cấp cổng qua biến PORT (mặc định 10000).
# Apache không đọc được $PORT trong Listen, nên ghi lại cấu hình trước khi start.
set -eu

PORT="${PORT:-10000}"

sed -ri "s/^Listen [0-9]+$/Listen ${PORT}/" /etc/apache2/ports.conf
sed -ri "s/<VirtualHost \*:[0-9]+>/<VirtualHost *:${PORT}>/" \
    /etc/apache2/sites-available/000-default.conf

# Thư mục session ghi được (filesystem container là tạm thời: mất khi deploy lại)
mkdir -p /var/www/html/storage/sessions
chown -R www-data:www-data /var/www/html/storage 2>/dev/null || true

echo "[cinebook] Apache listening on 0.0.0.0:${PORT} — DocumentRoot /var/www/html/public"

exec docker-php-entrypoint "$@"
