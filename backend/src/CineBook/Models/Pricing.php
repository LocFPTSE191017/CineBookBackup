<?php

declare(strict_types=1);

namespace CineBook\Models;

use DateTimeImmutable;
use PDO;

final class Pricing
{
    public const SEAT_LABELS = [
        'standard' => 'Standard',
        'vip' => 'Gold',
        'couple' => 'Platinum',
    ];

    /** @var array<int, array<string, int|null>> */
    private static array $moviePrices = [];

    /** @var array<int, int|null> */
    private static array $roomTheaters = [];

    /** Bảng giá chỉ đổi khi admin sửa, nên đọc một lần cho mỗi request. */
    /** @var array<int, array<string, mixed>>|null */
    private static ?array $rulesCache = null;

    /** Giá vé chung của phim, áp dụng cho mọi hạng ghế (null = dùng bảng giá chung). @return array<string, int|null> */
    public static function ofMovie(int $movieId): array
    {
        if (!array_key_exists($movieId, self::$moviePrices)) {
            $stmt = db()->prepare('SELECT price_standard FROM movies WHERE id = ?');
            $stmt->execute([$movieId]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC) ?: [];
            $price = isset($row['price_standard']) && $row['price_standard'] !== null
                ? (int) round((float) $row['price_standard'])
                : null;
            self::$moviePrices[$movieId] = ['standard' => $price, 'vip' => $price, 'couple' => $price];
        }
        return self::$moviePrices[$movieId];
    }

    /** @return array<int, array<string, mixed>> */
    public static function rules(): array
    {
        if (self::$rulesCache === null) {
            self::$rulesCache = db()->query('SELECT * FROM pricing_rules ORDER BY rule_type, seat_type, id')->fetchAll(PDO::FETCH_ASSOC);
        }

        return self::$rulesCache;
    }

    public static function seatLabel(string $type): string
    {
        return self::SEAT_LABELS[$type] ?? ucfirst($type);
    }

    /** CSV nhãn ghế -> mảng nhãn (rỗng = mọi ghế). @return array<int, string> */
    public static function seatLabelList(?string $csv): array
    {
        if ($csv === null || trim($csv) === '') {
            return [];
        }
        return array_values(array_filter(array_map('trim', explode(',', $csv)), static fn (string $label): bool => $label !== ''));
    }

    /** Sơ đồ ghế của một phòng (null = gộp mọi phòng theo nhãn ghế). @return array<int, array<string, mixed>> */
    public static function seatLayout(?int $roomId = null): array
    {
        if ($roomId !== null) {
            $stmt = db()->prepare('SELECT seat_row, seat_number, seat_type, is_active FROM seats WHERE room_id = ? ORDER BY seat_row, seat_number');
            $stmt->execute([$roomId]);
        } else {
            $stmt = db()->query('SELECT seat_row, seat_number, seat_type, is_active FROM seats ORDER BY seat_row, seat_number');
        }
        $rows = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $seat) {
            $row = (string) $seat['seat_row'];
            $label = $row . $seat['seat_number'];
            $rows[$row] ??= ['row' => $row, 'seats' => []];
            $rows[$row]['seats'][$label] = [
                'label' => $label,
                'number' => (int) $seat['seat_number'],
                'type' => (string) $seat['seat_type'],
                'is_active' => (int) $seat['is_active'] === 1,
            ];
        }
        return array_values(array_map(
            static fn (array $row): array => ['row' => $row['row'], 'seats' => array_values($row['seats'])],
            $rows
        ));
    }

    /** Rạp của một phòng chiếu (cache trong request để tính giá nhiều ghế không phải truy vấn lại). */
    public static function theaterOf(int $roomId): ?int
    {
        if (!array_key_exists($roomId, self::$roomTheaters)) {
            $stmt = db()->prepare('SELECT theater_id FROM rooms WHERE id = ?');
            $stmt->execute([$roomId]);
            $value = $stmt->fetchColumn();
            self::$roomTheaters[$roomId] = $value === false ? null : (int) $value;
        }
        return self::$roomTheaters[$roomId];
    }

    /** Giá vé một ghế theo hạng, định dạng và thời điểm chiếu. $seatLabel dùng cho quy tắc áp dụng theo vị trí ghế, $roomId cho quy tắc theo rạp/phòng. */
    public static function priceFor(string $seatType, string $format, DateTimeImmutable $start, ?int $movieId = null, ?string $seatLabel = null, ?int $roomId = null): int
    {
        $rules = self::rules();
        $override = $movieId !== null ? (self::ofMovie($movieId)[$seatType] ?? null) : null;
        $price = $override !== null ? (float) $override : 0.0;
        $theaterId = $roomId !== null ? self::theaterOf($roomId) : null;

        foreach ($rules as $rule) {
            if (!(int) $rule['is_active']) {
                continue;
            }
            $ruleRoom = isset($rule['room_id']) && $rule['room_id'] !== null ? (int) $rule['room_id'] : null;
            if ($ruleRoom !== null && $ruleRoom !== $roomId) {
                continue;
            }
            $ruleTheater = isset($rule['theater_id']) && $rule['theater_id'] !== null ? (int) $rule['theater_id'] : null;
            if ($ruleTheater !== null && $ruleTheater !== $theaterId) {
                continue;
            }
            $ruleSeats = self::seatLabelList($rule['seat_labels'] ?? null);
            if ($ruleSeats !== [] && ($seatLabel === null || !in_array($seatLabel, $ruleSeats, true))) {
                continue;
            }
            $type = $rule['rule_type'];
            $amount = (float) $rule['amount'];

            if ($type === 'base') {
                if ($override === null && $rule['seat_type'] === $seatType) {
                    $price += $amount;
                }
                continue;
            }
            if ($type === 'weekend') {
                $dow = (int) $start->format('N');
                if ($dow >= 6) {
                    $price += $rule['adjustment_type'] === 'percent' ? $price * $amount / 100 : $amount;
                }
                continue;
            }
            if ($type === 'peak') {
                $time = $start->format('H:i:s');
                $from = $rule['start_time'] ?: '00:00:00';
                $to = $rule['end_time'] ?: '23:59:59';
                if ($time >= $from && $time <= $to) {
                    $price += $rule['adjustment_type'] === 'percent' ? $price * $amount / 100 : $amount;
                }
                continue;
            }
            if ($type === 'format') {
                if (strcasecmp((string) $rule['format'], $format) === 0) {
                    $price += $rule['adjustment_type'] === 'percent' ? $price * $amount / 100 : $amount;
                }
                continue;
            }
            // Quy tắc admin tự nhập tên: phụ thu theo định dạng áp dụng (để trống = mọi định dạng).
            if ($rule['format'] === null || $rule['format'] === '' || strcasecmp((string) $rule['format'], $format) === 0) {
                $price += $rule['adjustment_type'] === 'percent' ? $price * $amount / 100 : $amount;
            }
        }

        return (int) round($price);
    }

    /** Giá cơ bản của một ghế (chưa cộng phụ thu cuối tuần/giờ cao điểm/định dạng). */
    public static function basePrice(string $seatType, ?int $movieId = null, ?int $roomId = null): int
    {
        $override = $movieId !== null ? (self::ofMovie($movieId)[$seatType] ?? null) : null;
        if ($override !== null) {
            return (int) round((float) $override);
        }

        $theaterId = $roomId !== null ? self::theaterOf($roomId) : null;
        $price = 0.0;
        foreach (self::rules() as $rule) {
            if (!(int) $rule['is_active'] || $rule['rule_type'] !== 'base' || $rule['seat_type'] !== $seatType) {
                continue;
            }
            $ruleRoom = isset($rule['room_id']) && $rule['room_id'] !== null ? (int) $rule['room_id'] : null;
            if ($ruleRoom !== null && $ruleRoom !== $roomId) {
                continue;
            }
            $ruleTheater = isset($rule['theater_id']) && $rule['theater_id'] !== null ? (int) $rule['theater_id'] : null;
            if ($ruleTheater !== null && $ruleTheater !== $theaterId) {
                continue;
            }
            $price += (float) $rule['amount'];
        }
        return (int) round($price);
    }

    public static function minPrice(string $format, DateTimeImmutable $start, ?int $movieId = null, ?string $seatLabel = null, ?int $roomId = null): int
    {
        $prices = [];
        foreach (array_keys(self::SEAT_LABELS) as $seatType) {
            $prices[] = self::priceFor($seatType, $format, $start, $movieId, $seatLabel, $roomId);
        }
        return min($prices);
    }
}
