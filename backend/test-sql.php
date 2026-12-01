<?php

require_once __DIR__ . '/vendor/autoload.php';
require_once __DIR__ . '/src/config/Database.php';

try {
    $pdo = Database::connect();

    echo "Database connected successfully!";

} catch (Throwable $e) {
    echo "Connection failed!";
    echo $e->getMessage();
}