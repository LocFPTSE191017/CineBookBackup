<?php

use CineBook\Support\Env;
use Dotenv\Dotenv;

class Database
{
    private static ?PDO $connection = null;

    public static function connect(): PDO
    {
        if (self::$connection !== null) {
            return self::$connection;
        }

        $rootPath = dirname(__DIR__, 2);

        // Local: nạp .env nếu có. Trên Render không có .env — biến do container cấp.
        // safeLoad() để không ném lỗi khi thiếu file.
        Dotenv::createImmutable($rootPath)->safeLoad();

        // MySQL (Railway/Render/...). DB_SERVER giữ làm fallback cho cấu hình cũ.
        $host = Env::get('DB_HOST', Env::get('DB_SERVER', '')) ?? '';
        $port = Env::get('DB_PORT', '3306') ?? '3306';
        $database = Env::get('DB_DATABASE', '') ?? '';
        $username = Env::get('DB_USERNAME', '') ?? '';
        $password = Env::get('DB_PASSWORD', '') ?? '';
        $charset = Env::get('DB_CHARSET', 'utf8mb4') ?? 'utf8mb4';
        $timezone = Env::get('DB_TIMEZONE', '+07:00') ?? '+07:00';

        // Validate configuration
        if ($host === '' || $database === '' || $username === '') {
            throw new RuntimeException(
                'Missing database configuration.'
            );
        }

        // Chỉ chấp nhận offset hợp lệ để không nội suy bừa vào câu SET time_zone.
        if (!preg_match('/^(?:UTC|[+-]\d{2}:\d{2})$/', $timezone)) {
            $timezone = '+07:00';
        }

        $dsn = "mysql:host={$host};port={$port};dbname={$database};charset={$charset}";

        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 30,
        ];

        self::$connection = new PDO($dsn, $username, $password, $options);

        // Đồng bộ múi giờ server với ứng dụng (Asia/Ho_Chi_Minh) để NOW()/CURDATE()
        // khớp với thời gian PHP đang dùng khi so sánh suất chiếu, giữ ghế, khuyến mãi.
        self::$connection->exec("SET time_zone = '{$timezone}'");

        return self::$connection;
    }
}
