<?php

declare(strict_types=1);

namespace CineBook\Models;

use DateTimeImmutable;
use PDO;

final class Promotion
{
    /**
     * @return array{ok: bool, discount: int, message: string, promotion?: array}
     */
    public static function validate(?string $code, DateTimeImmutable $start, int $subtotal, ?int $roomId = null): array
    {
        $code = strtoupper(trim((string) $code));
        if ($code === '') {
            return ['ok' => false, 'discount' => 0, 'message' => 'Vui lòng nhập mã khuyến mãi.'];
        }

        $stmt = db()->prepare('SELECT * FROM promotions WHERE UPPER(code) = ? AND is_active = 1');
        $stmt->execute([$code]);
        $promo = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$promo) {
            return ['ok' => false, 'discount' => 0, 'message' => 'Mã khuyến mãi không tồn tại hoặc đã hết hiệu lực.'];
        }

        $promoRoom = isset($promo['room_id']) && $promo['room_id'] !== null ? (int) $promo['room_id'] : null;
        $promoTheater = isset($promo['theater_id']) && $promo['theater_id'] !== null ? (int) $promo['theater_id'] : null;
        if ($promoRoom !== null || $promoTheater !== null) {
            $theaterId = $roomId !== null ? Pricing::theaterOf($roomId) : null;
            if ($promoRoom !== null && $promoRoom !== $roomId) {
                return ['ok' => false, 'discount' => 0, 'message' => 'Mã khuyến mãi không áp dụng cho phòng chiếu của suất này.'];
            }
            if ($promoTheater !== null && $promoTheater !== $theaterId) {
                return ['ok' => false, 'discount' => 0, 'message' => 'Mã khuyến mãi không áp dụng cho rạp của suất chiếu này.'];
            }
        }

        $now = new DateTimeImmutable();
        if ($promo['starts_at'] && $now < new DateTimeImmutable((string) $promo['starts_at'])) {
            return ['ok' => false, 'discount' => 0, 'message' => 'Mã khuyến mãi chưa đến thời gian áp dụng.'];
        }
        if ($promo['ends_at'] && $now > new DateTimeImmutable((string) $promo['ends_at'])) {
            return ['ok' => false, 'discount' => 0, 'message' => 'Mã khuyến mãi đã hết hạn.'];
        }
        if ($promo['before_time'] && $start->format('H:i:s') >= $promo['before_time']) {
            return ['ok' => false, 'discount' => 0, 'message' => 'Mã chỉ áp dụng cho suất chiếu trước ' . substr((string) $promo['before_time'], 0, 5) . '.'];
        }
        if ($subtotal < (int) $promo['min_amount']) {
            return ['ok' => false, 'discount' => 0, 'message' => 'Đơn hàng tối thiểu ' . number_format((float) $promo['min_amount'], 0, ',', '.') . ' ₫ để dùng mã này.'];
        }

        $discount = $promo['discount_type'] === 'percent'
            ? (int) floor($subtotal * (float) $promo['amount'] / 100)
            : (int) $promo['amount'];

        if ($promo['max_discount'] !== null) {
            $discount = min($discount, (int) $promo['max_discount']);
        }
        $discount = min($discount, $subtotal);

        return [
            'ok' => true,
            'discount' => $discount,
            'message' => 'Đã áp dụng ' . $code . ' — giảm ' . number_format($discount, 0, ',', '.') . ' ₫.',
            'promotion' => $promo,
        ];
    }

    public static function active(): array
    {
        return db()->query(
            "SELECT code, description, image FROM promotions
             WHERE is_active = 1 AND (ends_at IS NULL OR ends_at > SYSUTCDATETIME())
             ORDER BY code"
        )->fetchAll(PDO::FETCH_ASSOC);
    }
}
