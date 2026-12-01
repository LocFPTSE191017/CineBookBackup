<?php

declare(strict_types=1);

namespace CineBook\Models;

use DateTimeImmutable;
use PDO;
use RuntimeException;

final class Booking
{
    public const HOLD_MINUTES = 10;
    public const MAX_SEATS = 8;

    /**
     * Tạo đơn tạm giữ ghế 10 phút.
     * @param array<int, int> $showtimeSeatIds
     * @param array{name: string, email: string, phone: string} $contact
     */
    public static function hold(int $userId, int $showtimeId, array $showtimeSeatIds, array $contact): array
    {
        Showtime::releaseExpiredHolds($showtimeId);
        $seatIds = array_values(array_unique(array_map('intval', $showtimeSeatIds)));

        if ($seatIds === []) {
            throw new RuntimeException('Vui lòng chọn ít nhất một ghế.');
        }
        if (count($seatIds) > self::MAX_SEATS) {
            throw new RuntimeException('Mỗi giao dịch chỉ được chọn tối đa ' . self::MAX_SEATS . ' ghế.');
        }

        db()->beginTransaction();
        try {
            $stmt = db()->prepare(
                "SELECT st.id, st.start_time, st.status, st.format, st.room_id, m.id AS movie_id, m.title, m.duration
                 FROM showtimes st
                 JOIN movies m ON m.id = st.movie_id
                 WHERE st.id = ?
                 FOR UPDATE"
            );
            $stmt->execute([$showtimeId]);
            $showtime = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$showtime || $showtime['status'] !== 'scheduled') {
                throw new RuntimeException('Suất chiếu không còn mở bán.');
            }
            $start = new DateTimeImmutable((string) $showtime['start_time']);
            if ($start <= new DateTimeImmutable('+10 minutes')) {
                throw new RuntimeException('Suất chiếu đã bắt đầu hoặc quá gần giờ chiếu.');
            }

            $in = implode(',', array_fill(0, count($seatIds), '?'));
            $stmt = db()->prepare(
                "SELECT ss.id, ss.status, ss.held_by_user_id, s.seat_row, s.seat_number, s.seat_type, s.is_active
                 FROM showtime_seats ss
                 JOIN seats s ON s.id = ss.seat_id
                 WHERE ss.showtime_id = ? AND ss.id IN ($in)
                 FOR UPDATE"
            );
            $stmt->execute(array_merge([$showtimeId], $seatIds));
            $seats = $stmt->fetchAll(PDO::FETCH_ASSOC);

            if (count($seats) !== count($seatIds)) {
                throw new RuntimeException('Ghế bạn chọn không thuộc suất chiếu này.');
            }

            foreach ($seats as $seat) {
                if ((int) $seat['is_active'] !== 1) {
                    throw new RuntimeException('Ghế ' . $seat['seat_row'] . $seat['seat_number'] . ' đang tạm ngưng hoạt động. Vui lòng chọn ghế khác.');
                }
                $available = $seat['status'] === 'available'
                    || ($seat['status'] === 'held' && (int) $seat['held_by_user_id'] === $userId);
                if (!$available) {
                    throw new RuntimeException('Ghế ' . $seat['seat_row'] . $seat['seat_number'] . ' vừa được người khác đặt. Vui lòng chọn ghế khác.');
                }
            }

            $code = self::generateCode();
            $account = User::findById($userId);
            $contactName = trim($contact['name']) !== ''
                ? trim($contact['name'])
                : (string) ($account['name'] ?? 'Khách hàng');

            $stmt = db()->prepare(
                'INSERT INTO bookings (user_id, showtime_id, booking_code, total_amount, discount_amount, status, contact_name, contact_email, contact_phone)
                 VALUES (?, ?, ?, 0, 0, \'pending\', ?, ?, ?)'
            );
            $stmt->execute([$userId, $showtimeId, $code, $contactName, $contact['email'], $contact['phone']]);
            $bookingId = (int) db()->lastInsertId();

            $insertDetail = db()->prepare(
                'INSERT INTO booking_details (booking_id, showtime_seat_id, seat_label, seat_type, ticket_price) VALUES (?, ?, ?, ?, ?)'
            );
            $holdExpiresAt = (new DateTimeImmutable())
                ->modify('+' . self::HOLD_MINUTES . ' minutes')
                ->format('Y-m-d H:i:s');
            $holdSeat = db()->prepare(
                "UPDATE showtime_seats
                 SET status = 'held', held_by_user_id = ?, booking_id = ?,
                     hold_expires_at = ?
                 WHERE id = ?"
            );

            $subtotal = 0;
            foreach ($seats as $seat) {
                $label = $seat['seat_row'] . $seat['seat_number'];
                $price = Pricing::priceFor((string) $seat['seat_type'], (string) $showtime['format'], $start, (int) $showtime['movie_id'], $label, (int) $showtime['room_id']);
                $subtotal += $price;
                $insertDetail->execute([$bookingId, (int) $seat['id'], $label, $seat['seat_type'], $price]);
                $holdSeat->execute([$userId, $bookingId, $holdExpiresAt, (int) $seat['id']]);
            }

            db()->prepare('UPDATE bookings SET total_amount = ? WHERE id = ?')->execute([$subtotal, $bookingId]);
            db()->commit();
        } catch (\Throwable $e) {
            if (db()->inTransaction()) {
                db()->rollBack();
            }
            throw $e;
        }

        $booking = self::findByCode($code, $userId);
        if (!$booking) {
            throw new RuntimeException('Không thể tạo đơn đặt vé.');
        }
        return $booking;
    }

    /** Xác nhận thanh toán (mô phỏng) cho đơn đang giữ ghế. */
    public static function pay(string $code, int $userId, string $method, ?string $promoCode = null): array
    {
        db()->beginTransaction();
        try {
            $stmt = db()->prepare(
                "SELECT b.*, st.start_time, st.format, st.room_id
                 FROM bookings b
                 JOIN showtimes st ON st.id = b.showtime_id
                 WHERE b.booking_code = ?
                 FOR UPDATE"
            );
            $stmt->execute([$code]);
            $booking = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$booking || (int) $booking['user_id'] !== $userId) {
                throw new RuntimeException('Không tìm thấy đơn đặt vé.');
            }
            if ($booking['status'] !== 'pending') {
                throw new RuntimeException('Đơn đặt vé không ở trạng thái chờ thanh toán.');
            }

            $start = new DateTimeImmutable((string) $booking['start_time']);

            $stmt = db()->prepare(
                "SELECT COUNT(*) FROM showtime_seats
                 WHERE booking_id = ? AND (hold_expires_at IS NULL OR hold_expires_at < NOW())"
            );
            $stmt->execute([(int) $booking['id']]);
            if ((int) $stmt->fetchColumn() > 0) {
                self::expireBooking((int) $booking['id']);
                db()->commit();
                throw new RuntimeException('Thời gian giữ ghế đã hết. Vui lòng chọn ghế lại.');
            }

            $stmt = db()->prepare('SELECT ticket_price FROM booking_details WHERE booking_id = ?');
            $stmt->execute([(int) $booking['id']]);
            $subtotal = (int) array_sum(array_map('floatval', $stmt->fetchAll(PDO::FETCH_COLUMN)));

            $discount = 0;
            $appliedCode = null;
            if ($promoCode !== null && trim($promoCode) !== '') {
                $promo = Promotion::validate($promoCode, $start, $subtotal, (int) $booking['room_id']);
                if (!$promo['ok']) {
                    throw new RuntimeException($promo['message']);
                }
                $discount = $promo['discount'];
                $appliedCode = strtoupper(trim($promoCode));
            }

            $total = max(0, $subtotal - $discount);

            db()->prepare(
                "UPDATE bookings SET status = 'paid', total_amount = ?, discount_amount = ?, promo_code = ?, paid_at = NOW()
                 WHERE id = ?"
            )->execute([$total, $discount, $appliedCode, (int) $booking['id']]);

            db()->prepare(
                "UPDATE showtime_seats SET status = 'booked', hold_expires_at = NULL, held_by_user_id = NULL
                 WHERE booking_id = ?"
            )->execute([(int) $booking['id']]);

            db()->prepare(
                "INSERT INTO payments (booking_id, transaction_code, amount, payment_method, payment_status, paid_at)
                 VALUES (?, ?, ?, ?, 'success', NOW())"
            )->execute([
                (int) $booking['id'],
                'TXN-' . strtoupper(bin2hex(random_bytes(5))),
                $total,
                $method,
            ]);

            Notification::create(
                $userId,
                'booking',
                'Đặt vé thành công',
                'Vé ' . $code . ' đã được xác nhận. E-ticket đã sẵn sàng trong mục Vé của tôi.',
                '/tickets/' . $code
            );

            db()->commit();
        } catch (\Throwable $e) {
            if (db()->inTransaction()) {
                db()->rollBack();
            }
            throw $e;
        }

        $booking = self::findByCode($code, $userId);
        if (!$booking) {
            throw new RuntimeException('Không tìm thấy đơn đặt vé.');
        }
        return $booking;
    }

    public static function cancel(string $code, int $userId): void
    {
        db()->beginTransaction();
        try {
            $stmt = db()->prepare('SELECT * FROM bookings WHERE booking_code = ? AND user_id = ? FOR UPDATE');
            $stmt->execute([$code, $userId]);
            $booking = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$booking) {
                throw new RuntimeException('Không tìm thấy đơn đặt vé.');
            }
            if (!in_array($booking['status'], ['pending', 'paid'], true)) {
                throw new RuntimeException('Đơn đặt vé không thể huỷ.');
            }

            $stmt = db()->prepare('SELECT start_time FROM showtimes WHERE id = ?');
            $stmt->execute([(int) $booking['showtime_id']]);
            $start = new DateTimeImmutable((string) $stmt->fetchColumn());
            if ($start <= new DateTimeImmutable()) {
                throw new RuntimeException('Suất chiếu đã bắt đầu, không thể huỷ vé.');
            }

            db()->prepare(
                "UPDATE showtime_seats SET status = 'available', booking_id = NULL, held_by_user_id = NULL, hold_expires_at = NULL
                 WHERE booking_id = ?"
            )->execute([(int) $booking['id']]);
            db()->prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?")->execute([(int) $booking['id']]);
            db()->prepare("UPDATE payments SET payment_status = 'refunded' WHERE booking_id = ?")->execute([(int) $booking['id']]);

            Notification::create(
                $userId,
                'booking',
                'Đã huỷ vé ' . $code,
                'Đơn đặt vé của bạn đã được huỷ và ghế được trả lại hệ thống.',
                '/my-tickets'
            );

            db()->commit();
        } catch (\Throwable $e) {
            if (db()->inTransaction()) {
                db()->rollBack();
            }
            throw $e;
        }
    }

    public static function mine(int $userId): array
    {
        Showtime::releaseExpiredHolds();
        self::expireStale();

        $stmt = db()->prepare(
            "SELECT b.id, b.booking_code, b.status, b.total_amount, b.discount_amount, b.promo_code, b.created_at, b.paid_at,
                    st.id AS showtime_id, st.start_time, st.end_time, st.format,
                    m.id AS movie_id, m.title, m.duration, m.poster, m.age_rating,
                    r.name AS room_name, th.name AS theater_name, th.address, th.city
             FROM bookings b
             JOIN showtimes st ON st.id = b.showtime_id
             JOIN movies m ON m.id = st.movie_id
             JOIN rooms r ON r.id = st.room_id
             JOIN theaters th ON th.id = r.theater_id
             WHERE b.user_id = ?
             ORDER BY st.start_time DESC"
        );
        $stmt->execute([$userId]);
        $bookings = $stmt->fetchAll(PDO::FETCH_ASSOC);

        if ($bookings === []) {
            return ['upcoming' => [], 'past' => []];
        }

        $ids = array_map(static fn (array $b): int => (int) $b['id'], $bookings);
        $in = implode(',', array_fill(0, count($ids), '?'));
        $stmt = db()->prepare(
            "SELECT booking_id, seat_label, seat_type, ticket_price FROM booking_details WHERE booking_id IN ($in) ORDER BY seat_label"
        );
        $stmt->execute($ids);
        $details = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $d) {
            $details[(int) $d['booking_id']][] = [
                'label' => $d['seat_label'],
                'type' => $d['seat_type'],
                'type_label' => Pricing::seatLabel((string) $d['seat_type']),
                'price' => (int) $d['ticket_price'],
            ];
        }

        $now = new DateTimeImmutable();
        $upcoming = [];
        $past = [];
        foreach ($bookings as $booking) {
            $start = new DateTimeImmutable((string) $booking['start_time']);
            $booking['id'] = (int) $booking['id'];
            $booking['movie_id'] = (int) $booking['movie_id'];
            $booking['total_amount'] = (int) $booking['total_amount'];
            $booking['discount_amount'] = (int) $booking['discount_amount'];
            $booking['seats'] = $details[$booking['id']] ?? [];
            $booking['seat_labels'] = implode(', ', array_map(static fn (array $s): string => $s['label'], $booking['seats']));
            $booking['start_label'] = $start->format('d/m/Y · H:i');
            $booking['is_past'] = $start < $now;
            $booking['can_cancel'] = in_array($booking['status'], ['pending', 'paid'], true) && $start > $now;

            if ($booking['status'] === 'paid' && !$booking['is_past']) {
                $upcoming[] = $booking;
            } else {
                $past[] = $booking;
            }
        }

        return ['upcoming' => $upcoming, 'past' => $past];
    }

    public static function findByCode(string $code, ?int $userId = null): ?array
    {
        $sql = "SELECT b.*, st.start_time, st.end_time, st.format, st.room_id,
                       m.id AS movie_id, m.title, m.duration, m.poster, m.age_rating,
                       r.name AS room_name, th.name AS theater_name, th.address, th.city
                FROM bookings b
                JOIN showtimes st ON st.id = b.showtime_id
                JOIN movies m ON m.id = st.movie_id
                JOIN rooms r ON r.id = st.room_id
                JOIN theaters th ON th.id = r.theater_id
                WHERE b.booking_code = ?";
        $params = [$code];
        if ($userId !== null) {
            $sql .= ' AND b.user_id = ?';
            $params[] = $userId;
        }
        $stmt = db()->prepare($sql);
        $stmt->execute($params);
        $booking = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$booking) {
            return null;
        }

        $stmt = db()->prepare('SELECT seat_label, seat_type, ticket_price FROM booking_details WHERE booking_id = ? ORDER BY seat_label');
        $stmt->execute([(int) $booking['id']]);
        $baseAmount = 0;
        $booking['seats'] = array_map(static function (array $d) use ($booking, &$baseAmount): array {
            $basePrice = Pricing::basePrice(
                (string) $d['seat_type'],
                (int) $booking['movie_id'],
                isset($booking['room_id']) ? (int) $booking['room_id'] : null
            );
            $baseAmount += $basePrice;
            return [
                'label' => $d['seat_label'],
                'type' => $d['seat_type'],
                'type_label' => Pricing::seatLabel((string) $d['seat_type']),
                'price' => (int) $d['ticket_price'],
                'base_price' => $basePrice,
            ];
        }, $stmt->fetchAll(PDO::FETCH_ASSOC));

        $stmt = db()->prepare('SELECT payment_method, payment_status, transaction_code, amount FROM payments WHERE booking_id = ? ORDER BY id DESC');
        $stmt->execute([(int) $booking['id']]);
        $booking['payment'] = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;

        $stmt = db()->prepare('SELECT MAX(hold_expires_at) FROM showtime_seats WHERE booking_id = ?');
        $stmt->execute([(int) $booking['id']]);
        $hold = $stmt->fetchColumn();
        $booking['hold_expires_at'] = $hold
            ? (new \DateTimeImmutable((string) $hold, new \DateTimeZone('UTC')))->format('Y-m-d\TH:i:s\Z')
            : null;

        $start = new DateTimeImmutable((string) $booking['start_time']);
        $booking['id'] = (int) $booking['id'];
        $booking['movie_id'] = (int) $booking['movie_id'];
        $booking['total_amount'] = (int) $booking['total_amount'];
        $booking['discount_amount'] = (int) $booking['discount_amount'];
        $booking['start_label'] = $start->format('d/m/Y · H:i');
        $booking['seat_labels'] = implode(', ', array_map(static fn (array $s): string => $s['label'], $booking['seats']));
        $booking['seat_types'] = implode(', ', array_unique(array_map(static fn (array $s): string => $s['type_label'], $booking['seats'])));
        $booking['qr_text'] = 'CINEBOOK|' . $booking['booking_code'] . '|' . $start->format('YmdHi');
        $booking['subtotal'] = array_sum(array_map(static fn (array $s): int => $s['price'], $booking['seats']));
        $booking['base_amount'] = $baseAmount;
        $booking['surcharge_amount'] = max(0, $booking['subtotal'] - $baseAmount);
        return $booking;
    }

    public static function expireStale(): void
    {
        $stmt = db()->query("SELECT id FROM bookings WHERE status = 'pending' AND created_at < DATE_SUB(NOW(), INTERVAL " . self::HOLD_MINUTES . " MINUTE)");
        foreach ($stmt->fetchAll(PDO::FETCH_COLUMN) as $id) {
            self::expireBooking((int) $id);
        }
    }

    private static function expireBooking(int $bookingId): void
    {
        db()->prepare(
            "UPDATE showtime_seats SET status = 'available', booking_id = NULL, held_by_user_id = NULL, hold_expires_at = NULL
             WHERE booking_id = ?"
        )->execute([$bookingId]);
        db()->prepare("UPDATE bookings SET status = 'expired' WHERE id = ? AND status = 'pending'")->execute([$bookingId]);
    }

    private static function generateCode(): string
    {
        for ($i = 0; $i < 10; $i++) {
            $code = 'CB-' . date('ymd') . '-' . strtoupper(substr(bin2hex(random_bytes(3)), 0, 4));
            $stmt = db()->prepare('SELECT COUNT(*) FROM bookings WHERE booking_code = ?');
            $stmt->execute([$code]);
            if ((int) $stmt->fetchColumn() === 0) {
                return $code;
            }
        }
        return 'CB-' . strtoupper(bin2hex(random_bytes(6)));
    }
}
