<?php

declare(strict_types=1);

/**
 * Chạy migration + seed tài khoản demo.
 *   php backend/bin/migrate.php
 */

require_once __DIR__ . '/../src/bootstrap.php';

use CineBook\Models\User;

function runSqlFile(string $file): void
{
    $sql = file_get_contents($file);
    if ($sql === false) {
        throw new RuntimeException("Không đọc được file: {$file}");
    }

    // Tách theo dòng GO (nếu có) để chạy từng batch
    $batches = preg_split('/^\s*GO\s*$/mi', $sql) ?: [$sql];

    foreach ($batches as $batch) {
        $batch = trim($batch);
        if ($batch === '') {
            continue;
        }
        db()->exec($batch);
    }
    echo '  ✓ ' . basename($file) . PHP_EOL;
}

echo "== CineBook migration ==\n";

$files = glob(__DIR__ . '/../database/*.sql') ?: [];
sort($files);
foreach ($files as $file) {
    runSqlFile($file);
}

echo "\n== Tài khoản demo ==\n";

$accounts = [
    ['Quản trị viên CineBook', 'admin@cinebook.vn', 'admin2026', '0900000001', User::ROLE_ADMIN, User::STATUS_ACTIVE],
    ['Nguyễn Minh Anh', 'minhanh@example.com', 'cinebook2026', '0901234567', User::ROLE_USER, User::STATUS_ACTIVE],
    ['Nguyễn Thị Lan', 'lan.nguyen@example.com', 'cinebook2026', '0944786205', User::ROLE_USER, User::STATUS_ACTIVE],
    ['Đỗ Văn Hùng', 'hung.do@example.com', 'cinebook2026', '0963114700', User::ROLE_USER, User::STATUS_INACTIVE],
];

foreach ($accounts as [$name, $email, $password, $phone, $role, $status]) {
    $existing = User::findByEmail($email);

    if ($existing) {
        User::updateRoleAndStatus((int) $existing['id'], $role, $status);
        echo "  • đã có: {$email} ({$role}, {$status})" . PHP_EOL;
        continue;
    }

    User::create($name, $email, $password, $phone, $role, $status);
    echo "  + tạo mới: {$email} / {$password} ({$role}, {$status})" . PHP_EOL;
}

echo "\nXong. Đăng nhập admin: admin@cinebook.vn / admin2026\n";
echo "Đăng nhập khách: minhanh@example.com / cinebook2026\n";
