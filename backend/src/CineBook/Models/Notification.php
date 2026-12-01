<?php

declare(strict_types=1);

namespace CineBook\Models;

use PDO;

final class Notification
{
    public static function create(int $userId, string $type, string $title, string $message, ?string $link = null): void
    {
        db()->prepare(
            'INSERT INTO notifications (user_id, type, title, message, link) VALUES (?, ?, ?, ?, ?)'
        )->execute([$userId, $type, $title, $message, $link]);
    }

    public static function forUser(int $userId, ?string $type = null): array
    {
        $sql = 'SELECT id, type, title, message, link, read_at, created_at FROM notifications WHERE user_id = ?';
        $params = [$userId];
        if ($type !== null && $type !== '' && $type !== 'all') {
            $sql .= ' AND type = ?';
            $params[] = $type;
        }
        $sql .= ' ORDER BY created_at DESC, id DESC';
        $stmt = db()->prepare($sql);
        $stmt->execute($params);
        $items = $stmt->fetchAll(PDO::FETCH_ASSOC);
        foreach ($items as &$item) {
            $item['id'] = (int) $item['id'];
            $item['unread'] = $item['read_at'] === null;
        }
        return $items;
    }

    public static function unreadCount(int $userId): int
    {
        $stmt = db()->prepare('SELECT COUNT(*) FROM notifications WHERE user_id = ? AND read_at IS NULL');
        $stmt->execute([$userId]);
        return (int) $stmt->fetchColumn();
    }

    public static function markRead(int $userId, int $id): void
    {
        db()->prepare('UPDATE notifications SET read_at = SYSUTCDATETIME() WHERE id = ? AND user_id = ?')->execute([$id, $userId]);
    }

    public static function markAllRead(int $userId): void
    {
        db()->prepare('UPDATE notifications SET read_at = SYSUTCDATETIME() WHERE user_id = ? AND read_at IS NULL')->execute([$userId]);
    }
}
