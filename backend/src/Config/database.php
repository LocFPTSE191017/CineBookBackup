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

        $server = Env::get('DB_SERVER', '') ?? '';
        $database = Env::get('DB_DATABASE', '') ?? '';
        $username = Env::get('DB_USERNAME', '') ?? '';
        $password = Env::get('DB_PASSWORD', '') ?? '';

        // Validate configuration
        if (
            $server === '' ||
            $database === '' ||
            $username === ''
        ) {
            throw new RuntimeException(
                "Missing database configuration."
            );
        }

     
        $encrypt = Env::bool('DB_ENCRYPT', true) ? 'yes' : 'no';
        $trustCert = Env::bool('DB_TRUST_SERVER_CERTIFICATE', true) ? 'yes' : 'no';

        $dsn = "sqlsrv:Server=$server;Database=$database;Encrypt=$encrypt;TrustServerCertificate=$trustCert;LoginTimeout=30";

   
        self::$connection = new PDO(
            $dsn,
            $username,
            $password,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false
            ]
        );

        return self::$connection;
    }
}
