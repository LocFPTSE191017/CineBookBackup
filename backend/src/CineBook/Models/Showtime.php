<?php

declare(strict_types=1);

namespace CineBook\Models;

use DateTimeImmutable;
use PDO;
use RuntimeException;

final class Showtime
{
    public static function releaseExpiredHolds(?int $showtimeId = null): void
    {
        $sql = "UPDATE showtime_seats
                SET status = 'available', held_by_user_id = NULL, hold_expires_at = NULL, booking_id = NULL
                WHERE status = 'held' AND hold_expires_at IS NOT NULL AND hold_expires_at < SYSUTCDATETIME()";
        if ($showtimeId !== null) {
            $sql .= ' AND showtime_id = ?';
            db()->prepare($sql)->execute([$showtimeId]);
            return;
        }
        db()->exec($sql);
    }

    public static function find(int $id, ?int $userId = null): ?array
    {
        self::releaseExpiredHolds($id);
        $stmt = db()->prepare(
            "SELECT st.id, st.movie_id, st.room_id, st.start_time, st.end_time, st.format, st.status,
                    m.title, m.duration, m.age_rating, m.poster,
                    r.name AS room_name, th.id AS theater_id, th.name AS theater_name, th.address, th.city, th.phone
             FROM showtimes st
             JOIN movies m ON m.id = st.movie_id
             JOIN rooms r ON r.id = st.room_id
             JOIN theaters th ON th.id = r.theater_id
             WHERE st.id = ?"
        );
        $stmt->execute([$id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            return null;
        }
        $row['id'] = (int) $row['id'];
        $row['movie_id'] = (int) $row['movie_id'];
        $row['room_id'] = (int) $row['room_id'];
        $row['duration'] = (int) $row['duration'];
        $start = new DateTimeImmutable((string) $row['start_time']);
        $row['start_label'] = $start->format('d/m/Y · H:i');
        $row['date'] = $start->format('Y-m-d');
        $row['time'] = $start->format('H:i');
        $row['min_price'] = Pricing::minPrice((string) $row['format'], $start, (int) $row['movie_id'], null, $row['room_id']);
        $row['seats'] = self::seatMap($id, $userId);
        $row['total_seats'] = array_sum(array_map(static fn (array $r): int => count($r['seats']), $row['seats']));
        $row['booked_seats'] = 0;
        $row['disabled_seats'] = 0;
        foreach ($row['seats'] as $r) {
            foreach ($r['seats'] as $seat) {
                if ($seat['status'] === 'booked') {
                    $row['booked_seats']++;
                } elseif ($seat['status'] === 'disabled') {
                    $row['disabled_seats']++;
                }
            }
        }
        $row['available_seats'] = $row['total_seats'] - $row['booked_seats'] - $row['disabled_seats'];
        return $row;
    }

    /** @return array<int, array{row: string, seats: array<int, array<string, mixed>>}> */
    public static function seatMap(int $showtimeId, ?int $userId = null): array
    {
        $stmt = db()->prepare(
            "SELECT ss.id AS showtime_seat_id, s.seat_row, s.seat_number, s.seat_type, s.is_active, ss.status, ss.hold_by_self
             FROM (
                SELECT ss.*, CASE WHEN ss.held_by_user_id = ? THEN 1 ELSE 0 END AS hold_by_self
                FROM showtime_seats ss WHERE ss.showtime_id = ?
             ) ss
             JOIN seats s ON s.id = ss.seat_id
             ORDER BY s.seat_row, s.seat_number"
        );
        $stmt->execute([$userId ?? 0, $showtimeId]);

        $rows = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $seat) {
            $rowKey = (string) $seat['seat_row'];
            $rows[$rowKey] ??= ['row' => $rowKey, 'seats' => []];
            $rows[$rowKey]['seats'][] = [
                'id' => (int) $seat['showtime_seat_id'],
                'label' => $rowKey . $seat['seat_number'],
                'number' => (int) $seat['seat_number'],
                'type' => (string) $seat['seat_type'],
                'type_label' => Pricing::seatLabel((string) $seat['seat_type']),
                'status' => (int) $seat['is_active'] === 1 ? (string) $seat['status'] : 'disabled',
                'selected_by_me' => (int) $seat['hold_by_self'] === 1,
            ];
        }
        return array_values($rows);
    }

    public static function datesFor(int $movieId, int $days = 7): array
    {
        $stmt = db()->prepare(
            "SELECT DISTINCT CONVERT(date, start_time) AS show_date
             FROM showtimes
             WHERE movie_id = ? AND status = 'scheduled' AND start_time >= CAST(GETDATE() AS date)
             ORDER BY show_date"
        );
        $stmt->execute([$movieId]);
        return array_map(static fn (array $r): string => substr((string) $r['show_date'], 0, 10), $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    /** Lịch chiếu của một phim trong ngày, nhóm theo rạp. */
    public static function forMovie(int $movieId, string $date, string $city = ''): array
    {
        self::releaseExpiredHolds();
        $sql = "SELECT st.id, st.start_time, st.format, st.status, r.name AS room_name,
                       r.id AS room_id, th.id AS theater_id, th.name AS theater_name, th.address, th.city,
                       (SELECT COUNT(*) FROM showtime_seats ss WHERE ss.showtime_id = st.id) AS total_seats,
                       (SELECT COUNT(*) FROM showtime_seats ss WHERE ss.showtime_id = st.id AND ss.status = 'booked') AS booked_seats
                FROM showtimes st
                JOIN rooms r ON r.id = st.room_id
                JOIN theaters th ON th.id = r.theater_id
                WHERE st.movie_id = ? AND st.status = 'scheduled'
                  AND st.start_time >= ? AND st.start_time < ?
                  AND st.start_time > DATEADD(minute, 15, GETDATE())";
        $params = [$movieId, $date . ' 00:00:00', (new DateTimeImmutable($date))->modify('+1 day')->format('Y-m-d') . ' 00:00:00'];
        if ($city !== '') {
            $sql .= ' AND th.city = ?';
            $params[] = $city;
        }
        $sql .= ' ORDER BY th.name, st.start_time';

        $stmt = db()->prepare($sql);
        $stmt->execute($params);

        $groups = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $start = new DateTimeImmutable((string) $row['start_time']);
            $key = (int) $row['theater_id'];
            $groups[$key] ??= [
                'theater_id' => $key,
                'theater' => $row['theater_name'],
                'address' => $row['address'],
                'city' => $row['city'],
                'showtimes' => [],
            ];
            $total = (int) $row['total_seats'];
            $booked = (int) $row['booked_seats'];
            $groups[$key]['showtimes'][] = [
                'id' => (int) $row['id'],
                'time' => $start->format('H:i'),
                'start_time' => (string) $row['start_time'],
                'format' => (string) $row['format'],
                'room' => (string) $row['room_name'],
                'price_from' => Pricing::minPrice((string) $row['format'], $start, $movieId, null, (int) $row['room_id']),
                'available' => max(0, $total - $booked),
                'total' => $total,
                'sold_out' => $total > 0 && $total - $booked <= 0,
            ];
        }
        return array_values($groups);
    }

    /** @param array<string, mixed> $filters */
    public static function adminList(string $date, array $filters = []): array
    {
        $sql = "SELECT st.id, st.start_time, st.end_time, st.format, st.status, m.title, m.id AS movie_id, st.room_id,
                       r.name AS room_name, th.name AS theater_name, th.city,
                       (SELECT COUNT(*) FROM showtime_seats ss WHERE ss.showtime_id = st.id) AS total_seats,
                       (SELECT COUNT(*) FROM showtime_seats ss WHERE ss.showtime_id = st.id AND ss.status = 'booked') AS booked_seats
                FROM showtimes st
                JOIN movies m ON m.id = st.movie_id
                JOIN rooms r ON r.id = st.room_id
                JOIN theaters th ON th.id = r.theater_id
                WHERE st.start_time >= ? AND st.start_time < ?";
        $params = [$date . ' 00:00:00', (new DateTimeImmutable($date))->modify('+1 day')->format('Y-m-d') . ' 00:00:00'];
        if (!empty($filters['status'])) {
            $sql .= ' AND st.status = ?';
            $params[] = $filters['status'];
        }
        $sql .= ' ORDER BY st.start_time';
        $stmt = db()->prepare($sql);
        $stmt->execute($params);

        return array_map(static function (array $row): array {
            $start = new DateTimeImmutable((string) $row['start_time']);
            $row['id'] = (int) $row['id'];
            $row['time'] = $start->format('H:i');
            $row['date'] = $start->format('Y-m-d');
            $row['total_seats'] = (int) $row['total_seats'];
            $row['booked_seats'] = (int) $row['booked_seats'];
            $row['price_from'] = Pricing::minPrice((string) $row['format'], $start, (int) $row['movie_id'], null, (int) $row['room_id']);
            $row['status_label'] = self::statusLabel((string) $row['status']);
            return $row;
        }, $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    /** Lịch chiếu trong phòng (mặc định 7 ngày kể từ ngày chỉ định). */
    public static function forRoom(int $roomId, ?string $fromDate = null, int $days = 7): array
    {
        $from = $fromDate !== null && preg_match('/^\d{4}-\d{2}-\d{2}$/', $fromDate) ? $fromDate : date('Y-m-d');
        $until = (new DateTimeImmutable($from))->modify('+' . max(1, $days) . ' days')->format('Y-m-d') . ' 00:00:00';

        $stmt = db()->prepare(
            "SELECT st.id, st.start_time, st.end_time, st.format, st.status, st.movie_id, st.room_id,
                    m.title, m.duration, m.age_rating, m.poster,
                    (SELECT COUNT(*) FROM showtime_seats ss WHERE ss.showtime_id = st.id) AS total_seats,
                    (SELECT COUNT(*) FROM showtime_seats ss WHERE ss.showtime_id = st.id AND ss.status = 'booked') AS booked_seats
             FROM showtimes st
             JOIN movies m ON m.id = st.movie_id
             WHERE st.room_id = ? AND st.start_time >= ? AND st.start_time < ?
             ORDER BY st.start_time"
        );
        $stmt->execute([$roomId, $from . ' 00:00:00', $until]);

        return array_map(static function (array $row): array {
            $start = new DateTimeImmutable((string) $row['start_time']);
            $row['id'] = (int) $row['id'];
            $row['movie_id'] = (int) $row['movie_id'];
            $row['duration'] = (int) $row['duration'];
            $row['total_seats'] = (int) $row['total_seats'];
            $row['booked_seats'] = (int) $row['booked_seats'];
            $row['date'] = $start->format('Y-m-d');
            $row['date_label'] = $start->format('d/m');
            $row['day_label'] = $start->format('D');
            $row['time'] = $start->format('H:i');
            $row['price_from'] = Pricing::minPrice((string) $row['format'], $start, (int) $row['movie_id'], null, (int) $row['room_id']);
            $row['status_label'] = self::statusLabel((string) $row['status']);
            return $row;
        }, $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    public static function statusLabel(string $status): string
    {
        return match ($status) {
            'scheduled' => 'Đang mở bán',
            'cancelled' => 'Đã huỷ',
            'completed' => 'Đã chiếu',
            default => $status,
        };
    }

    /** @param array<string, mixed> $data */
    public static function create(array $data): int
    {
        $movie = self::movieDuration((int) $data['movie_id']);
        $start = new DateTimeImmutable((string) $data['start_time']);
        $end = $start->modify('+' . $movie . ' minutes');
        $roomId = (int) $data['room_id'];

        $conflict = self::conflictingShowtime($roomId, $start->format('Y-m-d H:i:s'), $end->format('Y-m-d H:i:s'));
        if ($conflict !== null) {
            throw new RuntimeException(self::conflictMessage($conflict));
        }

        $stmt = db()->prepare(
            'INSERT INTO showtimes (movie_id, room_id, start_time, end_time, format, status) VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            (int) $data['movie_id'],
            $roomId,
            $start->format('Y-m-d H:i:s'),
            $end->format('Y-m-d H:i:s'),
            $data['format'] ?? '2D',
            $data['status'] ?? 'scheduled',
        ]);
        $id = (int) db()->lastInsertId();
        db()->prepare("INSERT INTO showtime_seats (showtime_id, seat_id, status) SELECT ?, id, 'available' FROM seats WHERE room_id = ?")
            ->execute([$id, $roomId]);
        return $id;
    }

    /** @param array<string, mixed> $data */
    public static function update(int $id, array $data): void
    {
        $current = self::find($id);
        if (!$current) {
            throw new RuntimeException('Không tìm thấy suất chiếu.');
        }
        $movieId = (int) ($data['movie_id'] ?? $current['movie_id']);
        $roomId = (int) ($data['room_id'] ?? $current['room_id']);
        $start = new DateTimeImmutable((string) ($data['start_time'] ?? $current['start_time']));
        $duration = self::movieDuration($movieId);
        $end = $start->modify('+' . $duration . ' minutes');

        $conflict = self::conflictingShowtime($roomId, $start->format('Y-m-d H:i:s'), $end->format('Y-m-d H:i:s'), $id);
        if ($conflict !== null) {
            throw new RuntimeException(self::conflictMessage($conflict));
        }

        $roomChanged = $roomId !== (int) $current['room_id'];
        if ($roomChanged) {
            $stmt = db()->prepare('SELECT COUNT(*) FROM showtime_seats WHERE showtime_id = ? AND status <> ?');
            $stmt->execute([$id, 'available']);
            if ((int) $stmt->fetchColumn() > 0) {
                throw new RuntimeException('Không thể đổi phòng khi đã có ghế được giữ hoặc bán.');
            }
        }

        $stmt = db()->prepare(
            'UPDATE showtimes SET movie_id = ?, room_id = ?, start_time = ?, end_time = ?, format = ?, status = ? WHERE id = ?'
        );
        $stmt->execute([
            $movieId,
            $roomId,
            $start->format('Y-m-d H:i:s'),
            $end->format('Y-m-d H:i:s'),
            $data['format'] ?? $current['format'],
            $data['status'] ?? $current['status'],
            $id,
        ]);

        if ($roomChanged) {
            db()->prepare('DELETE FROM showtime_seats WHERE showtime_id = ?')->execute([$id]);
            db()->prepare("INSERT INTO showtime_seats (showtime_id, seat_id, status) SELECT ?, id, 'available' FROM seats WHERE room_id = ?")
                ->execute([$id, $roomId]);
        }
    }

    public static function setStatus(int $id, string $status): void
    {
        if (!in_array($status, ['scheduled', 'cancelled', 'completed'], true)) {
            throw new RuntimeException('Trạng thái suất chiếu không hợp lệ.');
        }
        db()->prepare('UPDATE showtimes SET status = ? WHERE id = ?')->execute([$status, $id]);
        if ($status === 'cancelled') {
            db()->prepare(
                "UPDATE showtime_seats SET status = 'available', held_by_user_id = NULL, hold_expires_at = NULL
                 WHERE showtime_id = ? AND status = 'held'"
            )->execute([$id]);
        }
    }

    public static function delete(int $id): void
    {
        $stmt = db()->prepare('SELECT COUNT(*) FROM bookings WHERE showtime_id = ? AND status = ?');
        $stmt->execute([$id, 'paid']);
        if ((int) $stmt->fetchColumn() > 0) {
            throw new RuntimeException('Suất chiếu đã bán vé — hãy huỷ suất thay vì xoá.');
        }
        db()->prepare('DELETE FROM showtime_seats WHERE showtime_id = ?')->execute([$id]);
        db()->prepare('DELETE FROM bookings WHERE showtime_id = ?')->execute([$id]);
        db()->prepare('DELETE FROM showtimes WHERE id = ?')->execute([$id]);
    }

    private static function movieDuration(int $movieId): int
    {
        $stmt = db()->prepare('SELECT duration FROM movies WHERE id = ?');
        $stmt->execute([$movieId]);
        $duration = $stmt->fetchColumn();
        if ($duration === false) {
            throw new RuntimeException('Phim không tồn tại.');
        }
        return (int) $duration + 15; // 15 phút dọn phòng
    }

    public static function hasConflict(int $roomId, string $start, string $end, ?int $excludeId = null): bool
    {
        return self::conflictingShowtime($roomId, $start, $end, $excludeId) !== null;
    }

    /** Suất chiếu đang chiếm khung giờ trong cùng phòng (nếu có). */
    public static function conflictingShowtime(int $roomId, string $start, string $end, ?int $excludeId = null): ?array
    {
        $sql = "SELECT st.id, st.start_time, st.end_time, m.title
                FROM showtimes st
                JOIN movies m ON m.id = st.movie_id
                WHERE st.room_id = ? AND st.status <> 'cancelled' AND st.start_time < ? AND st.end_time > ?";
        $params = [$roomId, $end, $start];
        if ($excludeId !== null) {
            $sql .= ' AND st.id <> ?';
            $params[] = $excludeId;
        }
        $sql .= ' ORDER BY st.start_time';
        $stmt = db()->prepare($sql);
        $stmt->execute($params);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            return null;
        }
        $from = new DateTimeImmutable((string) $row['start_time']);
        $to = new DateTimeImmutable((string) $row['end_time']);
        return [
            'id' => (int) $row['id'],
            'title' => (string) $row['title'],
            'start_time' => (string) $row['start_time'],
            'end_time' => (string) $row['end_time'],
            'label' => sprintf('%s (%s – %s, %s)', $row['title'], $from->format('H:i'), $to->format('H:i'), $from->format('d/m/Y')),
        ];
    }

    /** @param array{label: string} $conflict */
    private static function conflictMessage(array $conflict): string
    {
        return 'Trùng khung giờ: phòng đã có suất ' . $conflict['label'] . '. Vui lòng chọn khung giờ khác.';
    }
}
