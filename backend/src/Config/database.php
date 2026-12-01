<?php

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

        Dotenv::createImmutable($rootPath)->load();


        $server = $_ENV['DB_SERVER'] ?? '';
        $database = $_ENV['DB_DATABASE'] ?? '';
        $username = $_ENV['DB_USERNAME'] ?? '';
        $password = $_ENV['DB_PASSWORD'] ?? '';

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

     
        $dsn = "sqlsrv:Server=$server;Database=$database;Encrypt=yes;TrustServerCertificate=yes";

   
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
