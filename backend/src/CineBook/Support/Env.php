<?php

declare(strict_types=1);

namespace CineBook\Support;

/**
 * Đọc biến môi trường theo thứ tự: $_ENV -> $_SERVER -> getenv().
 * Trên Render (và mọi container) biến được inject sẵn, không có file .env,
 * nên helper này thay cho việc chỉ đọc $_ENV như trước.
 */
final class Env
{
    public static function get(string $key, ?string $default = null): ?string
    {
        $value = $_ENV[$key] ?? $_SERVER[$key] ?? getenv($key);

        if ($value === false || $value === null || $value === '') {
            return $default;
        }

        return is_string($value) ? $value : (string) $value;
    }

    public static function bool(string $key, bool $default = false): bool
    {
        $value = self::get($key);
        if ($value === null) {
            return $default;
        }

        return filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) ?? $default;
    }

    /** @return list<string> */
    public static function list(string $key): array
    {
        $raw = self::get($key, '') ?? '';
        $items = preg_split('/\s*,\s*/', trim($raw)) ?: [];

        return array_values(array_filter(
            array_map(static fn (string $item): string => trim($item), $items),
            static fn (string $item): bool => $item !== ''
        ));
    }

    /** Request hiện tại có đi qua HTTPS không (Render kết thúc TLS ở proxy). */
    public static function isHttps(): bool
    {
        $https = $_SERVER['HTTPS'] ?? '';
        if ($https !== '' && strtolower((string) $https) !== 'off') {
            return true;
        }

        $proto = (string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '');
        $first = strtolower(trim(explode(',', $proto)[0]));

        return $first === 'https';
    }

    /**
     * Tham số cookie dùng chung cho session + cookie remember.
     * - SESSION_COOKIE_SAMESITE: Lax (mặc định) | None (khi Frontend khác site) | Strict
     * - SESSION_COOKIE_SECURE: tự bật khi request là HTTPS; SameSite=None luôn buộc Secure
     *
     * @param array<string, mixed> $extra
     * @return array<string, mixed>
     */
    public static function cookieOptions(array $extra = []): array
    {
        $sameSite = ucfirst(strtolower(self::get('SESSION_COOKIE_SAMESITE', 'Lax') ?? 'Lax'));
        if (!in_array($sameSite, ['Lax', 'Strict', 'None'], true)) {
            $sameSite = 'Lax';
        }

        $secure = self::bool('SESSION_COOKIE_SECURE', self::isHttps());
        if ($sameSite === 'None') {
            $secure = true;
        }

        return array_merge([
            'path' => '/',
            'httponly' => true,
            'secure' => $secure,
            'samesite' => $sameSite,
        ], $extra);
    }
}
