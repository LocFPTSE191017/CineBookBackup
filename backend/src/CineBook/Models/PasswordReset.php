<?php

declare(strict_types=1);

namespace CineBook\Models;

use PDO;

final class PasswordReset
{
    public const TTL_MINUTES = 15;
    public const MAX_ATTEMPTS = 5;

    /** Tạo mã OTP 6 số mới, vô hiệu các mã cũ. Trả về mã dạng plaintext. */
    public static function issue(string $email): string
    {
        $email = mb_strtolower(trim($email));

        $stmt = db()->prepare(
            'UPDATE password_resets SET used_at = NOW()
             WHERE email = ? AND used_at IS NULL'
        );
        $stmt->execute([$email]);

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        $expiresAt = (new \DateTimeImmutable('+' . self::TTL_MINUTES . ' minutes'))->format('Y-m-d H:i:s');

        $stmt = db()->prepare(
            'INSERT INTO password_resets (email, code_hash, attempts, expires_at)
             VALUES (?, ?, 0, ?)'
        );
        $stmt->execute([$email, password_hash($code, PASSWORD_BCRYPT), $expiresAt]);

        return $code;
    }

    /**
     * Kiểm tra mã OTP còn hiệu lực.
     * @return array{ok: bool, error?: string, id?: int}
     */
    public static function verify(string $email, string $code): array
    {
        $email = mb_strtolower(trim($email));

        $stmt = db()->prepare(
            'SELECT id, code_hash, attempts FROM password_resets
             WHERE email = ? AND used_at IS NULL AND expires_at > NOW()
             ORDER BY id DESC LIMIT 1'
        );
        $stmt->execute([$email]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$row) {
            return ['ok' => false, 'error' => 'Mã xác thực không đúng hoặc đã hết hạn.'];
        }

        if ((int) $row['attempts'] >= self::MAX_ATTEMPTS) {
            return ['ok' => false, 'error' => 'Bạn đã nhập sai quá nhiều lần. Vui lòng yêu cầu mã mới.'];
        }

        if (!password_verify(trim($code), (string) $row['code_hash'])) {
            $stmt = db()->prepare('UPDATE password_resets SET attempts = attempts + 1 WHERE id = ?');
            $stmt->execute([(int) $row['id']]);
            return ['ok' => false, 'error' => 'Mã xác thực không đúng hoặc đã hết hạn.'];
        }

        return ['ok' => true, 'id' => (int) $row['id']];
    }

    public static function consume(int $id): void
    {
        $stmt = db()->prepare('UPDATE password_resets SET used_at = NOW() WHERE id = ?');
        $stmt->execute([$id]);
    }

    public static function countRecent(string $email): int
    {
        $stmt = db()->prepare(
            'SELECT COUNT(*) FROM password_resets
             WHERE email = ? AND created_at > DATE_SUB(NOW(), INTERVAL 5 MINUTE)'
        );
        $stmt->execute([mb_strtolower(trim($email))]);
        return (int) $stmt->fetchColumn();
    }
}
