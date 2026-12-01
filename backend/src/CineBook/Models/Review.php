<?php

declare(strict_types=1);

namespace CineBook\Models;

use PDO;

final class Review
{
    public static function forMovie(int $movieId, string $sort = 'newest'): array
    {
        $order = $sort === 'rating' ? 'r.rating DESC, r.created_at DESC' : 'r.created_at DESC';
        $stmt = db()->prepare(
            "SELECT r.id, r.rating, r.comment, r.created_at, u.name AS user_name
             FROM reviews r JOIN users u ON u.id = r.user_id
             WHERE r.movie_id = ? AND r.status = 'approved'
             ORDER BY $order"
        );
        $stmt->execute([$movieId]);
        return array_map(static function (array $row): array {
            $row['id'] = (int) $row['id'];
            $row['rating'] = (int) $row['rating'];
            return $row;
        }, $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    public static function summary(int $movieId): array
    {
        $stmt = db()->prepare("SELECT COUNT(*) AS total, AVG(CAST(rating AS decimal(4,2))) AS avg FROM reviews WHERE movie_id = ? AND status = 'approved'");
        $stmt->execute([$movieId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        $total = (int) $row['total'];

        $histogram = [5 => 0, 4 => 0, 3 => 0, 2 => 0, 1 => 0];
        $stmt = db()->prepare("SELECT rating, COUNT(*) AS c FROM reviews WHERE movie_id = ? AND status = 'approved' GROUP BY rating");
        $stmt->execute([$movieId]);
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $histogram[(int) $r['rating']] = (int) $r['c'];
        }
        $bars = [];
        foreach ($histogram as $stars => $count) {
            $bars[] = [
                'stars' => $stars,
                'count' => $count,
                'percent' => $total > 0 ? (int) round($count * 100 / $total) : 0,
            ];
        }

        return [
            'total' => $total,
            'average' => $row['avg'] !== null ? round((float) $row['avg'], 1) : null,
            'histogram' => $bars,
        ];
    }

    public static function hasWatched(int $userId, int $movieId): bool
    {
        $stmt = db()->prepare(
            "SELECT COUNT(*) FROM bookings b
             JOIN showtimes st ON st.id = b.showtime_id
             WHERE b.user_id = ? AND st.movie_id = ? AND b.status = 'paid'"
        );
        $stmt->execute([$userId, $movieId]);
        return (int) $stmt->fetchColumn() > 0;
    }

    public static function mine(int $userId, int $movieId): ?array
    {
        $stmt = db()->prepare('SELECT id, rating, comment, status, created_at FROM reviews WHERE user_id = ? AND movie_id = ?');
        $stmt->execute([$userId, $movieId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public static function save(int $userId, int $movieId, int $rating, string $comment): array
    {
        if ($rating < 1 || $rating > 5) {
            throw new \RuntimeException('Số sao phải từ 1 đến 5.');
        }
        $status = 'approved';
        $existing = self::mine($userId, $movieId);

        if ($existing) {
            db()->prepare('UPDATE reviews SET rating = ?, comment = ?, status = ?, created_at = SYSUTCDATETIME() WHERE id = ?')
                ->execute([$rating, $comment, $status, (int) $existing['id']]);
        } else {
            db()->prepare('INSERT INTO reviews (user_id, movie_id, rating, comment, status) VALUES (?, ?, ?, ?, ?)')
                ->execute([$userId, $movieId, $rating, $comment, $status]);
        }

        Notification::create(
            $userId,
            'review',
            'Đánh giá của bạn đã được ghi nhận',
            'Cảm ơn bạn đã đánh giá phim ' . $rating . '/5 sao.',
            '/movies/' . $movieId
        );

        return ['status' => $status];
    }

    public static function adminList(?string $status = null, string $q = ''): array
    {
        $sql = "SELECT r.id, r.user_id, r.rating, r.comment, r.status, r.created_at, u.name AS user_name, u.email, u.comment_banned,
                m.title AS movie_title, m.id AS movie_id
                FROM reviews r
                JOIN users u ON u.id = r.user_id
                JOIN movies m ON m.id = r.movie_id
                WHERE 1 = 1";
        $params = [];
        if ($status !== null && $status !== '' && $status !== 'all') {
            $sql .= ' AND r.status = ?';
            $params[] = $status;
        }
        if ($q !== '') {
            $sql .= ' AND (r.comment LIKE ? OR u.name LIKE ? OR m.title LIKE ?)';
            $like = '%' . $q . '%';
            array_push($params, $like, $like, $like);
        }
        $sql .= ' ORDER BY r.created_at DESC';
        $stmt = db()->prepare($sql);
        $stmt->execute($params);
        return array_map(static function (array $row): array {
            $row['id'] = (int) $row['id'];
            $row['user_id'] = (int) $row['user_id'];
            $row['rating'] = (int) $row['rating'];
            $row['movie_id'] = (int) $row['movie_id'];
            $row['comment_banned'] = (bool) $row['comment_banned'];
            return $row;
        }, $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    public static function stats(): array
    {
        $row = db()->query(
            "SELECT COUNT(*) AS total,
                    SUM(CASE WHEN status = 'hidden' THEN 1 ELSE 0 END) AS hidden,
                    AVG(CAST(rating AS decimal(4,2))) AS avg_rating,
                    SUM(CASE WHEN rating >= 4 THEN 1 ELSE 0 END) AS positive,
                    (SELECT COUNT(*) FROM users WHERE comment_banned = 1) AS banned
             FROM reviews"
        )->fetch(PDO::FETCH_ASSOC);

        $dist = [1 => 0, 2 => 0, 3 => 0, 4 => 0, 5 => 0];
        foreach (db()->query('SELECT rating, COUNT(*) AS c FROM reviews GROUP BY rating')->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $dist[(int) $r['rating']] = (int) $r['c'];
        }

        $top = db()->query(
            "SELECT m.title, AVG(CAST(r.rating AS decimal(4,2))) AS avg_rating, COUNT(*) AS total
             FROM reviews r JOIN movies m ON m.id = r.movie_id
             GROUP BY m.title ORDER BY total DESC"
        )->fetchAll(PDO::FETCH_ASSOC);

        return [
            'total' => (int) $row['total'],
            'hidden' => (int) $row['hidden'],
            'banned' => (int) $row['banned'],
            'average' => $row['avg_rating'] !== null ? round((float) $row['avg_rating'], 1) : null,
            'positive_rate' => (int) $row['total'] > 0 ? (int) round((int) $row['positive'] * 100 / (int) $row['total']) : 0,
            'distribution' => $dist,
            'top_movies' => array_map(static fn (array $r): array => [
                'title' => $r['title'],
                'average' => round((float) $r['avg_rating'], 1),
                'total' => (int) $r['total'],
            ], $top),
        ];
    }

    public static function userId(int $id): ?int
    {
        $stmt = db()->prepare('SELECT user_id FROM reviews WHERE id = ?');
        $stmt->execute([$id]);
        $userId = $stmt->fetchColumn();
        return $userId !== false ? (int) $userId : null;
    }

    public static function setStatus(int $id, string $status): void
    {
        if (!in_array($status, ['approved', 'hidden'], true)) {
            throw new \RuntimeException('Trạng thái đánh giá không hợp lệ.');
        }
        if ($id <= 0) {
            throw new \RuntimeException('Đánh giá không tồn tại.');
        }
        db()->prepare('UPDATE reviews SET status = ? WHERE id = ?')->execute([$status, $id]);
    }

    public static function setUserBan(int $userId, bool $banned): void
    {
        $stmt = db()->prepare('SELECT [role] FROM users WHERE id = ?');
        $stmt->execute([$userId]);
        $role = $stmt->fetchColumn();
        if ($role === false) {
            throw new \RuntimeException('Người dùng không tồn tại.');
        }
        if (strtoupper((string) $role) === User::ROLE_ADMIN) {
            throw new \RuntimeException('Không thể cấm quản trị viên bình luận.');
        }
        User::setCommentBanned($userId, $banned);
    }

    public static function delete(int $id): void
    {
        db()->prepare('DELETE FROM reviews WHERE id = ?')->execute([$id]);
    }
}
