<?php

declare(strict_types=1);

namespace CineBook\Models;

use PDO;
use RuntimeException;

final class Theater
{
    public static function all(?string $city = null): array
    {
        $sql = "SELECT th.id, th.name, th.address, th.city, th.phone, th.status,
                       (SELECT COUNT(*) FROM rooms r WHERE r.theater_id = th.id) AS room_count,
                       (SELECT COUNT(*) FROM seats s JOIN rooms r ON r.id = s.room_id WHERE r.theater_id = th.id) AS seat_count
                FROM theaters th";
        $params = [];
        if ($city !== null && $city !== '') {
            $sql .= ' WHERE th.city = ?';
            $params[] = $city;
        }
        $sql .= ' ORDER BY th.name';
        $stmt = db()->prepare($sql);
        $stmt->execute($params);
        return array_map(static function (array $row): array {
            $row['id'] = (int) $row['id'];
            $row['room_count'] = (int) $row['room_count'];
            $row['seat_count'] = (int) $row['seat_count'];
            $row['formats'] = self::formatsFor((int) $row['id']);
            return $row;
        }, $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    public static function find(int $id): ?array
    {
        $stmt = db()->prepare('SELECT * FROM theaters WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            return null;
        }
        $row['id'] = (int) $row['id'];
        $row['rooms'] = self::rooms($id);
        return $row;
    }

    public static function room(int $roomId): ?array
    {
        $stmt = db()->prepare(
            "SELECT r.id, r.name, r.capacity, r.[format], r.[status], r.theater_id,
                    th.name AS theater_name, th.city, th.address,
                    (SELECT COUNT(*) FROM seats s WHERE s.room_id = r.id) AS seat_count
             FROM rooms r JOIN theaters th ON th.id = r.theater_id
             WHERE r.id = ?"
        );
        $stmt->execute([$roomId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            return null;
        }
        foreach (['id', 'capacity', 'theater_id', 'seat_count'] as $key) {
            $row[$key] = (int) $row[$key];
        }
        return $row;
    }

    public const STATUSES = ['ACTIVE', 'MAINTENANCE', 'CLOSED'];

    public static function setStatus(int $id, string $status): void
    {
        if (!in_array($status, self::STATUSES, true)) {
            throw new RuntimeException('Trạng thái rạp không hợp lệ.');
        }
        db()->prepare('UPDATE theaters SET [status] = ? WHERE id = ?')->execute([$status, $id]);
    }

    public static function setRoomStatus(int $roomId, string $status): void
    {
        if (!in_array($status, self::STATUSES, true)) {
            throw new RuntimeException('Trạng thái phòng chiếu không hợp lệ.');
        }
        db()->prepare('UPDATE rooms SET [status] = ? WHERE id = ?')->execute([$status, $roomId]);
    }

    public static function rooms(int $theaterId): array
    {
        $stmt = db()->prepare(
            "SELECT r.id, r.name, r.capacity, r.[format], r.[status],
                    (SELECT COUNT(*) FROM seats s WHERE s.room_id = r.id) AS seat_count,
                    (SELECT COUNT(*) FROM seats s WHERE s.room_id = r.id AND s.seat_type = 'standard') AS standard_count,
                    (SELECT COUNT(*) FROM seats s WHERE s.room_id = r.id AND s.seat_type = 'vip') AS vip_count,
                    (SELECT COUNT(*) FROM seats s WHERE s.room_id = r.id AND s.seat_type = 'couple') AS couple_count
             FROM rooms r WHERE r.theater_id = ? ORDER BY r.name"
        );
        $stmt->execute([$theaterId]);
        return array_map(static function (array $row): array {
            foreach (['id', 'capacity', 'seat_count', 'standard_count', 'vip_count', 'couple_count'] as $key) {
                $row[$key] = (int) $row[$key];
            }
            return $row;
        }, $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    private static function formatsFor(int $theaterId): array
    {
        $stmt = db()->prepare('SELECT DISTINCT [format] FROM rooms WHERE theater_id = ? AND [format] IS NOT NULL');
        $stmt->execute([$theaterId]);
        return array_values(array_filter($stmt->fetchAll(PDO::FETCH_COLUMN)));
    }

    public static function create(array $data): int
    {
        $stmt = db()->prepare('INSERT INTO theaters (name, address, city, phone, [status]) VALUES (?, ?, ?, ?, ?)');
        $stmt->execute([
            trim((string) $data['name']),
            trim((string) $data['address']),
            trim((string) $data['city']),
            $data['phone'] ?? null,
            $data['status'] ?? 'ACTIVE',
        ]);
        return (int) db()->lastInsertId();
    }

    public static function update(int $id, array $data): void
    {
        $stmt = db()->prepare('UPDATE theaters SET name = ?, address = ?, city = ?, phone = ?, [status] = ? WHERE id = ?');
        $stmt->execute([
            trim((string) $data['name']),
            trim((string) $data['address']),
            trim((string) $data['city']),
            $data['phone'] ?? null,
            $data['status'] ?? 'ACTIVE',
            $id,
        ]);
    }

    public static function delete(int $id): void
    {
        $stmt = db()->prepare(
            'SELECT COUNT(*) FROM showtimes st JOIN rooms r ON r.id = st.room_id WHERE r.theater_id = ? AND st.status = ? AND st.start_time > GETDATE()'
        );
        $stmt->execute([$id, 'scheduled']);
        if ((int) $stmt->fetchColumn() > 0) {
            throw new RuntimeException('Rạp còn suất chiếu sắp tới — hãy huỷ các suất chiếu trước khi xoá.');
        }
        db()->beginTransaction();
        try {
            $stmt = db()->prepare('SELECT id FROM rooms WHERE theater_id = ?');
            $stmt->execute([$id]);
            foreach ($stmt->fetchAll(PDO::FETCH_COLUMN) as $roomId) {
                db()->prepare('DELETE FROM showtime_seats WHERE showtime_id IN (SELECT id FROM showtimes WHERE room_id = ?)')->execute([(int) $roomId]);
                db()->prepare('DELETE FROM showtimes WHERE room_id = ?')->execute([(int) $roomId]);
                db()->prepare('DELETE FROM seats WHERE room_id = ?')->execute([(int) $roomId]);
            }
            db()->prepare('DELETE FROM rooms WHERE theater_id = ?')->execute([$id]);
            db()->prepare('DELETE FROM theaters WHERE id = ?')->execute([$id]);
            db()->commit();
        } catch (\Throwable $e) {
            if (db()->inTransaction()) {
                db()->rollBack();
            }
            throw $e;
        }
    }

    public static function createRoom(int $theaterId, array $data): int
    {
        $rows = max(4, min(15, (int) ($data['rows'] ?? 8)));
        $columns = max(6, min(20, (int) ($data['columns'] ?? 10)));
        $format = in_array($data['format'] ?? '2D', ['2D', '3D', 'IMAX'], true) ? $data['format'] : '2D';

        $stmt = db()->prepare('SELECT COUNT(*) FROM rooms WHERE theater_id = ? AND name = ?');
        $stmt->execute([$theaterId, $data['name']]);
        if ((int) $stmt->fetchColumn() > 0) {
            throw new RuntimeException('Tên phòng đã tồn tại trong rạp này.');
        }

        $capacity = $rows * $columns - ($rows >= 6 ? intdiv($columns, 2) : 0);
        $stmt = db()->prepare('INSERT INTO rooms (theater_id, name, capacity, [format], [status]) VALUES (?, ?, ?, ?, ?)');
        $stmt->execute([$theaterId, trim((string) $data['name']), $capacity, $format, 'ACTIVE']);
        $roomId = (int) db()->lastInsertId();

        self::generateSeats($roomId, $rows, $columns);
        $stmt = db()->prepare('SELECT COUNT(*) FROM seats WHERE room_id = ?');
        $stmt->execute([$roomId]);
        db()->prepare('UPDATE rooms SET capacity = ? WHERE id = ?')->execute([(int) $stmt->fetchColumn(), $roomId]);

        return $roomId;
    }

    private static function generateSeats(int $roomId, int $rows, int $columns): void
    {
        $letters = range('A', 'Z');
        $stmt = db()->prepare('INSERT INTO seats (room_id, seat_row, seat_number, seat_type) VALUES (?, ?, ?, ?)');
        for ($r = 0; $r < $rows; $r++) {
            $rowLetter = $letters[$r];
            $isLast = $r === $rows - 1;
            $type = $r < 4 ? 'standard' : ($isLast ? 'couple' : 'vip');
            $max = $isLast && $rows >= 6 ? (int) floor($columns / 2) : $columns;
            for ($n = 1; $n <= $max; $n++) {
                $stmt->execute([$roomId, $rowLetter, $n, $type]);
            }
        }
    }

    public static function updateRoom(int $roomId, array $data): void
    {
        $stmt = db()->prepare(
            'SELECT COUNT(*) FROM showtimes st JOIN showtime_seats ss ON ss.showtime_id = st.id
             WHERE st.room_id = ? AND ss.status <> ?'
        );
        $stmt->execute([$roomId, 'available']);
        if ((int) $stmt->fetchColumn() > 0) {
            throw new RuntimeException('Phòng đã có ghế được giữ/bán — không thể đổi cấu hình.');
        }
        $format = in_array($data['format'] ?? '2D', ['2D', '3D', 'IMAX'], true) ? $data['format'] : '2D';
        db()->prepare('UPDATE rooms SET name = ?, [format] = ?, [status] = ? WHERE id = ?')->execute([
            trim((string) $data['name']),
            $format,
            $data['status'] ?? 'ACTIVE',
            $roomId,
        ]);
    }

    public static function deleteRoom(int $roomId): void
    {
        $stmt = db()->prepare('SELECT COUNT(*) FROM showtimes WHERE room_id = ? AND start_time > GETDATE() AND status = ?');
        $stmt->execute([$roomId, 'scheduled']);
        if ((int) $stmt->fetchColumn() > 0) {
            throw new RuntimeException('Phòng còn suất chiếu sắp tới — hãy huỷ trước khi xoá.');
        }
        db()->prepare('DELETE FROM showtime_seats WHERE showtime_id IN (SELECT id FROM showtimes WHERE room_id = ?)')->execute([$roomId]);
        db()->prepare('DELETE FROM showtimes WHERE room_id = ?')->execute([$roomId]);
        db()->prepare('DELETE FROM seats WHERE room_id = ?')->execute([$roomId]);
        db()->prepare('DELETE FROM rooms WHERE id = ?')->execute([$roomId]);
    }
}
