<?php

declare(strict_types=1);

namespace CineBook\Core;

use CineBook\Models\User;
use DateTimeImmutable;

final class Auth
{
    public const REMEMBER_COOKIE = 'cb_remember';
    private const REMEMBER_DAYS = 30;

    /** @var array<string, mixed>|null */
    private static ?array $cached = null;

    /** @return array<string, mixed>|null */
    public static function user(): ?array
    {
        if (self::$cached !== null) {
            return self::$cached;
        }

        if (!empty($_SESSION['user_id'])) {
            $user = User::findById((int) $_SESSION['user_id']);
            if ($user && self::isActive($user)) {
                return self::$cached = $user;
            }
            self::clearSession();
        }

        return self::$cached = self::userFromRememberCookie();
    }

    public static function id(): ?int
    {
        $user = self::user();
        return $user ? (int) $user['id'] : null;
    }

    public static function check(): bool
    {
        return self::user() !== null;
    }

    public static function isAdmin(): bool
    {
        $user = self::user();
        return $user !== null && strtoupper((string) $user['role']) === 'ADMIN';
    }

    public static function isActive(array $user): bool
    {
        return strtoupper((string) ($user['status'] ?? 'ACTIVE')) === 'ACTIVE';
    }

    public static function login(array $user, bool $remember = false): void
    {
        session_regenerate_id(true);
        $_SESSION['user_id'] = (int) $user['id'];
        $_SESSION['login_at'] = time();
        Csrf::rotate();
        self::$cached = $user;
        User::touchLogin((int) $user['id']);

        if ($remember) {
            self::issueRememberToken((int) $user['id']);
        }
    }

    public static function logout(): void
    {
        $userId = self::id();
        self::clearSession();
        if ($userId !== null) {
            User::clearRememberToken($userId);
        }
        setcookie(self::REMEMBER_COOKIE, '', [
            'expires' => time() - 3600,
            'path' => '/',
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }

    private static function clearSession(): void
    {
        self::$cached = null;
        unset($_SESSION['user_id'], $_SESSION['login_at']);
        Csrf::rotate();
    }

    private static function issueRememberToken(int $userId): void
    {
        $plain = bin2hex(random_bytes(32));
        $expires = new DateTimeImmutable('+' . self::REMEMBER_DAYS . ' days');
        User::setRememberToken($userId, hash('sha256', $plain), $expires);
        setcookie(self::REMEMBER_COOKIE, $userId . ':' . $plain, [
            'expires' => $expires->getTimestamp(),
            'path' => '/',
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }

    /** @return array<string, mixed>|null */
    private static function userFromRememberCookie(): ?array
    {
        $raw = $_COOKIE[self::REMEMBER_COOKIE] ?? '';
        if (!is_string($raw) || !str_contains($raw, ':')) {
            return null;
        }

        [$id, $plain] = explode(':', $raw, 2);
        $user = User::findById((int) $id);
        if (!$user || empty($user['remember_token'])) {
            return null;
        }
        if (!empty($user['remember_token_expires_at']) && strtotime((string) $user['remember_token_expires_at']) < time()) {
            User::clearRememberToken((int) $user['id']);
            return null;
        }
        if (!hash_equals((string) $user['remember_token'], hash('sha256', $plain))) {
            return null;
        }
        if (!self::isActive($user)) {
            return null;
        }

        $_SESSION['user_id'] = (int) $user['id'];
        return $user;
    }
}
