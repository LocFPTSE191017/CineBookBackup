<?php

declare(strict_types=1);

namespace CineBook\Support;

final class Response
{
    public static function json(mixed $data, int $status = 200): void
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    public static function ok(mixed $data = null, array $extra = []): void
    {
        self::json(array_merge(['ok' => true, 'data' => $data], $extra));
    }

    public static function error(string $message, int $status = 400, array $errors = []): void
    {
        self::json([
            'ok' => false,
            'message' => $message,
            'errors' => $errors,
        ], $status);
    }

    public static function body(): array
    {
        $raw = file_get_contents('php://input') ?: '';
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            return $decoded;
        }
        return $_POST;
    }
}
