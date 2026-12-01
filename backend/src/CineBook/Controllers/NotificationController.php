<?php

declare(strict_types=1);

namespace CineBook\Controllers;

use CineBook\Core\Auth;
use CineBook\Models\Notification;
use CineBook\Support\Response;

final class NotificationController
{
    public function index(): void
    {
        $user = Auth::user();
        if (!$user) {
            Response::error('Bạn cần đăng nhập.', 401);
            return;
        }
        Response::ok([
            'notifications' => Notification::forUser((int) $user['id'], (string) ($_GET['type'] ?? '')),
            'unread' => Notification::unreadCount((int) $user['id']),
        ]);
    }

    public function read(array $params): void
    {
        $user = Auth::user();
        if (!$user) {
            Response::error('Bạn cần đăng nhập.', 401);
            return;
        }
        Notification::markRead((int) $user['id'], (int) ($params['id'] ?? 0));
        Response::ok(['unread' => Notification::unreadCount((int) $user['id'])]);
    }

    public function readAll(): void
    {
        $user = Auth::user();
        if (!$user) {
            Response::error('Bạn cần đăng nhập.', 401);
            return;
        }
        Notification::markAllRead((int) $user['id']);
        Response::ok(['unread' => 0]);
    }
}
