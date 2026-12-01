<?php

declare(strict_types=1);

namespace CineBook\Models;

use DateTimeImmutable;
use PDO;

final class User
{
    public const ROLE_USER = 'USER';
    public const ROLE_ADMIN = 'ADMIN';
    public const STATUS_ACTIVE = 'ACTIVE';
    public const STATUS_INACTIVE = 'INACTIVE';

    private const COLUMNS = 'id, name, email, phone, [role], [status], created_at, updated_at,
        remember_token, remember_token_expires_at, last_login_at, comment_banned';

    /** @return array<string, mixed>|null */
    public static function findById(int $id): ?array
    {
        $stmt = db()->prepare('SELECT ' . self::COLUMNS . ', [password] FROM users WHERE id = ?');
        $stmt->execute([$id]);
        return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
    }

    /** @return array<string, mixed>|null */
    public static function findByEmail(string $email): ?array
    {
        $stmt = db()->prepare('SELECT ' . self::COLUMNS . ', [password] FROM users WHERE email = ?');
        $stmt->execute([mb_strtolower(trim($email))]);
        return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
    }

    /** Tìm theo email hoặc số điện thoại (dùng cho đăng nhập / quên mật khẩu). */
    /** @return array<string, mixed>|null */
    public static function findByContact(string $contact): ?array
    {
        $contact = trim($contact);
        $digits = preg_replace('/\D+/', '', $contact) ?? '';

        $stmt = db()->prepare(
            'SELECT ' . self::COLUMNS . ', [password] FROM users WHERE email = ? OR (? <> \'\' AND phone = ?)'
        );
        $stmt->execute([mb_strtolower($contact), $digits, $digits]);
        return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
    }

    public static function emailExists(string $email, ?int $exceptId = null): bool
    {
        $sql = 'SELECT COUNT(*) FROM users WHERE email = ?';
        $params = [mb_strtolower(trim($email))];
        if ($exceptId !== null) {
            $sql .= ' AND id <> ?';
            $params[] = $exceptId;
        }
        $stmt = db()->prepare($sql);
        $stmt->execute($params);
        return (int) $stmt->fetchColumn() > 0;
    }

    /** @return array{id: int} */
    public static function create(
        string $name,
        string $email,
        string $plainPassword,
        ?string $phone,
        string $role = self::ROLE_USER,
        string $status = self::STATUS_ACTIVE
    ): array {
        $stmt = db()->prepare(
            'INSERT INTO users ([name], email, [password], phone, [role], [status])
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            trim($name),
            mb_strtolower(trim($email)),
            password_hash($plainPassword, PASSWORD_BCRYPT),
            $phone !== null && trim($phone) !== '' ? preg_replace('/\D+/', '', $phone) : null,
            strtoupper($role),
            strtoupper($status),
        ]);

        $id = (int) db()->lastInsertId();
        if ($id === 0) {
            $id = (int) (self::findByEmail($email)['id'] ?? 0);
        }

        return ['id' => $id];
    }

    public static function updatePassword(int $id, string $plainPassword): void
    {
        $stmt = db()->prepare('UPDATE users SET [password] = ?, updated_at = SYSUTCDATETIME() WHERE id = ?');
        $stmt->execute([password_hash($plainPassword, PASSWORD_BCRYPT), $id]);
    }

    public static function updateProfile(int $id, string $name, ?string $phone): void
    {
        $stmt = db()->prepare('UPDATE users SET [name] = ?, phone = ?, updated_at = SYSUTCDATETIME() WHERE id = ?');
        $stmt->execute([
            trim($name),
            $phone !== null && trim($phone) !== '' ? preg_replace('/\D+/', '', $phone) : null,
            $id,
        ]);
    }

    public static function updateRoleAndStatus(int $id, ?string $role, ?string $status): void
    {
        $sets = [];
        $params = [];
        if ($role !== null) {
            $sets[] = '[role] = ?';
            $params[] = strtoupper($role);
        }
        if ($status !== null) {
            $sets[] = '[status] = ?';
            $params[] = strtoupper($status);
        }
        if ($sets === []) {
            return;
        }
        $sets[] = 'updated_at = SYSUTCDATETIME()';
        $params[] = $id;
        $stmt = db()->prepare('UPDATE users SET ' . implode(', ', $sets) . ' WHERE id = ?');
        $stmt->execute($params);
    }

    public static function isCommentBanned(int $id): bool
    {
        $stmt = db()->prepare('SELECT comment_banned FROM users WHERE id = ?');
        $stmt->execute([$id]);
        return (bool) $stmt->fetchColumn();
    }

    public static function setCommentBanned(int $id, bool $banned): void
    {
        db()->prepare('UPDATE users SET comment_banned = ?, updated_at = SYSUTCDATETIME() WHERE id = ?')
            ->execute([$banned ? 1 : 0, $id]);
    }

    public static function touchLogin(int $id): void
    {
        $stmt = db()->prepare('UPDATE users SET last_login_at = SYSUTCDATETIME() WHERE id = ?');
        $stmt->execute([$id]);
    }

    public static function setRememberToken(int $id, string $hashed, DateTimeImmutable $expiresAt): void
    {
        $stmt = db()->prepare(
            'UPDATE users SET remember_token = ?, remember_token_expires_at = ? WHERE id = ?'
        );
        $stmt->execute([$hashed, $expiresAt->format('Y-m-d H:i:s'), $id]);
    }

    public static function clearRememberToken(int $id): void
    {
        $stmt = db()->prepare(
            'UPDATE users SET remember_token = NULL, remember_token_expires_at = NULL WHERE id = ?'
        );
        $stmt->execute([$id]);
    }

    /** @return array<int, array<string, mixed>> */
    public static function search(string $keyword = '', string $role = '', string $status = ''): array
    {
        $where = [];
        $params = [];

        if ($keyword !== '') {
            $where[] = '([name] LIKE ? OR email LIKE ? OR phone LIKE ?)';
            $like = '%' . $keyword . '%';
            array_push($params, $like, $like, $like);
        }
        if ($role !== '') {
            $where[] = '[role] = ?';
            $params[] = strtoupper($role);
        }
        if ($status !== '') {
            $where[] = '[status] = ?';
            $params[] = strtoupper($status);
        }

        $sql = 'SELECT ' . self::COLUMNS . ' FROM users'
            . ($where !== [] ? ' WHERE ' . implode(' AND ', $where) : '')
            . ' ORDER BY CASE WHEN [role] = \'ADMIN\' THEN 0 ELSE 1 END, id DESC';

        $stmt = db()->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /** @return array{total: int, admins: int, users: int, inactive: int, new_this_month: int} */
    public static function stats(): array
    {
        $row = db()->query(
            "SELECT
                COUNT(*) AS total,
                SUM(CASE WHEN [role] = 'ADMIN' THEN 1 ELSE 0 END) AS admins,
                SUM(CASE WHEN [role] = 'USER' THEN 1 ELSE 0 END) AS users,
                SUM(CASE WHEN [status] = 'INACTIVE' THEN 1 ELSE 0 END) AS inactive,
                SUM(CASE WHEN created_at >= DATEADD(month, DATEDIFF(month, 0, GETDATE()), 0) THEN 1 ELSE 0 END) AS new_this_month
             FROM users"
        )->fetch(PDO::FETCH_ASSOC);

        return [
            'total' => (int) ($row['total'] ?? 0),
            'admins' => (int) ($row['admins'] ?? 0),
            'users' => (int) ($row['users'] ?? 0),
            'inactive' => (int) ($row['inactive'] ?? 0),
            'new_this_month' => (int) ($row['new_this_month'] ?? 0),
        ];
    }

    /** Dữ liệu an toàn để trả về client (không có password). */
    public static function publicData(array $user): array
    {
        return [
            'id' => (int) $user['id'],
            'name' => $user['name'],
            'email' => $user['email'],
            'phone' => $user['phone'],
            'role' => strtoupper((string) $user['role']),
            'status' => strtoupper((string) $user['status']),
            'created_at' => $user['created_at'],
            'last_login_at' => $user['last_login_at'] ?? null,
        ];
    }
}
