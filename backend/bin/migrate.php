<?php

declare(strict_types=1);

/**
 * Chạy migration (MySQL) + seed tài khoản demo.
 *   php backend/bin/migrate.php
 */

require_once __DIR__ . '/../src/bootstrap.php';

use CineBook\Models\User;

/**
 * Tách nội dung file .sql thành từng câu lệnh riêng.
 * Bỏ comment (--, #, /* *\/) và tôn trọng chuỗi '...', "..." và `...`.
 *
 * @return list<string>
 */
function splitStatements(string $sql): array
{
    $statements = [];
    $buffer = '';
    $length = strlen($sql);
    $inSingle = false;
    $inDouble = false;
    $inBacktick = false;
    $inLineComment = false;
    $inBlockComment = false;

    for ($i = 0; $i < $length; $i++) {
        $char = $sql[$i];
        $next = $i + 1 < $length ? $sql[$i + 1] : '';

        if ($inLineComment) {
            if ($char === "\n") {
                $inLineComment = false;
                $buffer .= $char;
            }
            continue;
        }
        if ($inBlockComment) {
            if ($char === '*' && $next === '/') {
                $inBlockComment = false;
                $i++;
            }
            continue;
        }

        if (!$inSingle && !$inDouble && !$inBacktick) {
            if ($char === '-' && $next === '-') {
                $inLineComment = true;
                $i++;
                continue;
            }
            if ($char === '#') {
                $inLineComment = true;
                continue;
            }
            if ($char === '/' && $next === '*') {
                $inBlockComment = true;
                $i++;
                continue;
            }
        }

        if ($char === '\\' && ($inSingle || $inDouble)) {
            // Giữ nguyên escape của MySQL (\' , \" ...)
            $buffer .= $char . $next;
            $i++;
            continue;
        }

        if ($char === "'" && !$inDouble && !$inBacktick) {
            if ($inSingle && $next === "'") {
                $buffer .= $char . $next;
                $i++;
                continue;
            }
            $inSingle = !$inSingle;
        } elseif ($char === '"' && !$inSingle && !$inBacktick) {
            $inDouble = !$inDouble;
        } elseif ($char === '`' && !$inSingle && !$inDouble) {
            $inBacktick = !$inBacktick;
        } elseif ($char === ';' && !$inSingle && !$inDouble && !$inBacktick) {
            $statement = trim($buffer);
            if ($statement !== '') {
                $statements[] = $statement;
            }
            $buffer = '';
            continue;
        }

        $buffer .= $char;
    }

    $statement = trim($buffer);
    if ($statement !== '') {
        $statements[] = $statement;
    }

    return $statements;
}

function runSqlFile(string $file): void
{
    $sql = file_get_contents($file);
    if ($sql === false) {
        throw new RuntimeException("Không đọc được file: {$file}");
    }

    // Hỗ trợ cả script kiểu SQL Server cũ có dòng GO phân batch.
    $batches = preg_split('/^\s*GO\s*$/mi', $sql) ?: [$sql];

    foreach ($batches as $batch) {
        foreach (splitStatements($batch) as $statement) {
            db()->exec($statement);
        }
    }
    echo '  ✓ ' . basename($file) . PHP_EOL;
}

echo "== CineBook migration (MySQL) ==\n";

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
