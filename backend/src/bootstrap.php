<?php

declare(strict_types=1);

use CineBook\Support\Env;

/**
 * Bootstrap cho toàn bộ backend CineBook.
 * - Nạp autoloader PSR-4 (không cần chạy composer dump-autoload)
 * - Nạp .env + kết nối Database
 * - Khởi tạo session an toàn
 */

spl_autoload_register(static function (string $class): void {
    $prefix = 'CineBook\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }
    $relative = substr($class, strlen($prefix));
    $file = __DIR__ . '/CineBook/' . str_replace('\\', '/', $relative) . '.php';
    if (is_file($file)) {
        require_once $file;
    }
});

require_once __DIR__ . '/../vendor/autoload.php';
require_once __DIR__ . '/Config/database.php';

if (session_status() === PHP_SESSION_NONE) {
    // Thư mục session riêng của dự án (C:\Windows\Temp không ghi được với user thường)
    $sessionDir = dirname(__DIR__) . '/storage/sessions';
    if (!is_dir($sessionDir)) {
        mkdir($sessionDir, 0775, true);
    }
    ini_set('session.save_path', $sessionDir);

    session_name('CINEBOOKSID');
    // Secure/SameSite lấy từ ENV: localhost giữ Lax, khi Frontend khác site
    // (React trên Render Static Site) đặt SESSION_COOKIE_SAMESITE=None + Secure.
    session_set_cookie_params(Env::cookieOptions(['lifetime' => 0]));
    ini_set('session.use_strict_mode', '1');
    session_start();
}

date_default_timezone_set('Asia/Ho_Chi_Minh');

function db(): PDO
{
    return Database::connect();
}
