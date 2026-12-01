<?php

declare(strict_types=1);

namespace CineBook\Controllers;

use CineBook\Models\Review;
use CineBook\Models\Showtime;
use CineBook\Support\Response;
use DateTimeImmutable;
use PDO;

final class AdminInsightController
{
    private static function scalar(string $sql, array $params = []): float
    {
        $stmt = db()->prepare($sql);
        $stmt->execute($params);
        return (float) $stmt->fetchColumn();
    }

    private static function revenueBetween(string $from, string $to): int
    {
        return (int) self::scalar(
            "SELECT ISNULL(SUM(total_amount), 0) FROM bookings WHERE status = 'paid' AND paid_at >= ? AND paid_at < ?",
            [$from, $to]
        );
    }

    public static function dailySeries(int $days): array
    {
        $start = new DateTimeImmutable('today -' . ($days - 1) . ' days');
        $stmt = db()->prepare(
            "SELECT CONVERT(date, paid_at) AS d, SUM(total_amount) AS revenue, COUNT(*) AS bookings
             FROM bookings WHERE status = 'paid' AND paid_at >= ?
             GROUP BY CONVERT(date, paid_at) ORDER BY d"
        );
        $stmt->execute([$start->format('Y-m-d') . ' 00:00:00']);
        $map = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $map[substr((string) $row['d'], 0, 10)] = [
                'revenue' => (int) $row['revenue'],
                'bookings' => (int) $row['bookings'],
            ];
        }

        $series = [];
        for ($i = 0; $i < $days; $i++) {
            $day = $start->modify('+' . $i . ' days');
            $key = $day->format('Y-m-d');
            $series[] = [
                'date' => $key,
                'label' => $day->format('d/m'),
                'weekday' => ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][(int) $day->format('w')],
                'revenue' => $map[$key]['revenue'] ?? 0,
                'bookings' => $map[$key]['bookings'] ?? 0,
            ];
        }
        return $series;
    }

    private static function occupancy(string $from, string $to): array
    {
        $stmt = db()->prepare(
            "SELECT COUNT(*) AS total,
                    SUM(CASE WHEN ss.status = 'booked' THEN 1 ELSE 0 END) AS booked
             FROM showtime_seats ss
             JOIN showtimes st ON st.id = ss.showtime_id
             WHERE st.start_time >= ? AND st.start_time < ? AND st.status <> 'cancelled'"
        );
        $stmt->execute([$from, $to]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        $total = (int) $row['total'];
        $booked = (int) $row['booked'];
        return [
            'total' => $total,
            'booked' => $booked,
            'rate' => $total > 0 ? (int) round($booked * 100 / $total) : 0,
        ];
    }

    public function dashboard(): void
    {
        $today = new DateTimeImmutable('today');
        $tomorrow = $today->modify('+1 day');
        $yesterday = $today->modify('-1 day');

        $revenueToday = self::revenueBetween($today->format('Y-m-d') . ' 00:00:00', $tomorrow->format('Y-m-d') . ' 00:00:00');
        $revenueYesterday = self::revenueBetween($yesterday->format('Y-m-d') . ' 00:00:00', $today->format('Y-m-d') . ' 00:00:00');

        $ticketsToday = (int) self::scalar(
            "SELECT COUNT(*) FROM booking_details bd
             JOIN bookings b ON b.id = bd.booking_id
             WHERE b.status = 'paid' AND b.paid_at >= ? AND b.paid_at < ?",
            [$today->format('Y-m-d') . ' 00:00:00', $tomorrow->format('Y-m-d') . ' 00:00:00']
        );

        $showtimesToday = (int) self::scalar(
            "SELECT COUNT(*) FROM showtimes WHERE start_time >= ? AND start_time < ? AND status <> 'cancelled'",
            [$today->format('Y-m-d') . ' 00:00:00', $tomorrow->format('Y-m-d') . ' 00:00:00']
        );

        $occupancy = self::occupancy($today->format('Y-m-d') . ' 00:00:00', $tomorrow->format('Y-m-d') . ' 00:00:00');

        $recent = db()->query(
            "SELECT b.booking_code, b.total_amount, b.paid_at, u.name AS user_name, m.title
             FROM bookings b
             JOIN users u ON u.id = b.user_id
             JOIN showtimes st ON st.id = b.showtime_id
             JOIN movies m ON m.id = st.movie_id
             WHERE b.status = 'paid'
             ORDER BY b.paid_at DESC"
        )->fetchAll(PDO::FETCH_ASSOC);

        $topMovies = db()->query(
            "SELECT m.title, SUM(b.total_amount) AS revenue, COUNT(DISTINCT b.id) AS bookings
             FROM bookings b
             JOIN showtimes st ON st.id = b.showtime_id
             JOIN movies m ON m.id = st.movie_id
             WHERE b.status = 'paid'
             GROUP BY m.title ORDER BY revenue DESC"
        )->fetchAll(PDO::FETCH_ASSOC);

        $change = $revenueYesterday > 0
            ? round(($revenueToday - $revenueYesterday) * 100 / $revenueYesterday, 1)
            : null;

        Response::ok([
            'today' => $today->format('d/m/Y'),
            'kpi' => [
                'revenue_today' => $revenueToday,
                'revenue_change' => $change,
                'tickets_today' => $ticketsToday,
                'showtimes_today' => $showtimesToday,
                'occupancy_rate' => $occupancy['rate'],
                'booked_seats' => $occupancy['booked'],
                'total_seats' => $occupancy['total'],
            ],
            'chart' => self::dailySeries(7),
            'showtimes' => array_slice(Showtime::adminList($today->format('Y-m-d')), 0, 6),
            'recent_bookings' => array_slice($recent, 0, 5),
            'top_movies' => array_slice($topMovies, 0, 4),
        ]);
    }

    public function reports(): void
    {
        $days = (int) ($_GET['range'] ?? 7);
        $days = in_array($days, [7, 14, 30], true) ? $days : 7;
        $from = (new DateTimeImmutable('today -' . ($days - 1) . ' days'))->format('Y-m-d') . ' 00:00:00';
        $to = (new DateTimeImmutable('tomorrow'))->format('Y-m-d') . ' 00:00:00';

        $revenue = (int) self::scalar(
            "SELECT ISNULL(SUM(total_amount), 0) FROM bookings WHERE status = 'paid' AND paid_at >= ? AND paid_at < ?",
            [$from, $to]
        );
        $bookings = (int) self::scalar(
            "SELECT COUNT(*) FROM bookings WHERE status = 'paid' AND paid_at >= ? AND paid_at < ?",
            [$from, $to]
        );
        $tickets = (int) self::scalar(
            "SELECT COUNT(*) FROM booking_details bd JOIN bookings b ON b.id = bd.booking_id
             WHERE b.status = 'paid' AND b.paid_at >= ? AND b.paid_at < ?",
            [$from, $to]
        );
        $discount = (int) self::scalar(
            "SELECT ISNULL(SUM(discount_amount), 0) FROM bookings WHERE status = 'paid' AND paid_at >= ? AND paid_at < ?",
            [$from, $to]
        );
        $occupancy = self::occupancy($from, $to);

        $byMovieStmt = db()->prepare(
            "SELECT m.title, m.id AS movie_id, SUM(per.amount) AS revenue, COUNT(*) AS bookings, SUM(per.tickets) AS tickets
             FROM (
                SELECT b.id, b.total_amount AS amount, st.movie_id, COUNT(bd.id) AS tickets
                FROM bookings b
                JOIN showtimes st ON st.id = b.showtime_id
                LEFT JOIN booking_details bd ON bd.booking_id = b.id
                WHERE b.status = 'paid' AND b.paid_at >= ? AND b.paid_at < ?
                GROUP BY b.id, b.total_amount, st.movie_id
             ) per
             JOIN movies m ON m.id = per.movie_id
             GROUP BY m.title, m.id ORDER BY revenue DESC"
        );
        $byMovieStmt->execute([$from, $to]);

        $byTheaterStmt = db()->prepare(
            "SELECT th.name, SUM(b.total_amount) AS revenue, COUNT(DISTINCT b.id) AS bookings
             FROM bookings b
             JOIN showtimes st ON st.id = b.showtime_id
             JOIN rooms r ON r.id = st.room_id
             JOIN theaters th ON th.id = r.theater_id
             WHERE b.status = 'paid' AND b.paid_at >= ? AND b.paid_at < ?
             GROUP BY th.name ORDER BY revenue DESC"
        );
        $byTheaterStmt->execute([$from, $to]);

        $methodsStmt = db()->prepare(
            "SELECT p.payment_method, COUNT(*) AS total, SUM(p.amount) AS amount
             FROM payments p JOIN bookings b ON b.id = p.booking_id
             WHERE b.status = 'paid' AND b.paid_at >= ? AND b.paid_at < ? AND p.payment_status = 'success'
             GROUP BY p.payment_method ORDER BY amount DESC"
        );
        $methodsStmt->execute([$from, $to]);

        Response::ok([
            'range' => $days,
            'totals' => [
                'revenue' => $revenue,
                'bookings' => $bookings,
                'tickets' => $tickets,
                'discount' => $discount,
                'avg_ticket' => $tickets > 0 ? (int) round($revenue / $tickets) : 0,
                'occupancy_rate' => $occupancy['rate'],
            ],
            'chart' => self::dailySeries($days),
            'by_movie' => $byMovieStmt->fetchAll(PDO::FETCH_ASSOC),
            'by_theater' => $byTheaterStmt->fetchAll(PDO::FETCH_ASSOC),
            'methods' => $methodsStmt->fetchAll(PDO::FETCH_ASSOC),
        ]);
    }

    public function reviews(): void
    {
        $status = (string) ($_GET['status'] ?? 'all');
        Response::ok([
            'reviews' => Review::adminList($status === 'all' ? null : $status, trim((string) ($_GET['q'] ?? ''))),
            'stats' => Review::stats(),
        ]);
    }

    public function reviewUpdate(array $params): void
    {
        $input = Response::body();
        $reviewId = (int) ($params['id'] ?? 0);

        try {
            if (array_key_exists('comment_banned', $input)) {
                $userId = Review::userId($reviewId);
                if ($userId === null) {
                    throw new \RuntimeException('Đánh giá không tồn tại.');
                }
                $banned = filter_var($input['comment_banned'], FILTER_VALIDATE_BOOLEAN);
                Review::setUserBan($userId, $banned);
                Response::ok([
                    'message' => $banned
                        ? 'Đã cấm người dùng bình luận.'
                        : 'Đã bỏ cấm bình luận cho người dùng.',
                ]);
                return;
            }

            Review::setStatus($reviewId, (string) ($input['status'] ?? ''));
        } catch (\RuntimeException $e) {
            Response::error($e->getMessage(), 422);
            return;
        }
        Response::ok(['message' => 'Đã cập nhật trạng thái đánh giá.']);
    }

    public function reviewDelete(array $params): void
    {
        Review::delete((int) ($params['id'] ?? 0));
        Response::ok(['message' => 'Đã xoá đánh giá.']);
    }
}
