<?php

declare(strict_types=1);

namespace CineBook\Controllers;

use CineBook\Core\Auth;
use CineBook\Models\Booking;
use CineBook\Models\Promotion;
use CineBook\Models\Showtime;
use CineBook\Support\Response;
use CineBook\Support\Validator;
use RuntimeException;

final class BookingController
{
    public function index(): void
    {
        $user = Auth::user();
        if (!$user) {
            Response::error('Bạn cần đăng nhập.', 401);
            return;
        }
        $data = Booking::mine((int) $user['id']);
        Response::ok($data);
    }

    public function show(array $params): void
    {
        $user = Auth::user();
        if (!$user) {
            Response::error('Bạn cần đăng nhập.', 401);
            return;
        }
        $booking = Booking::findByCode((string) ($params['code'] ?? ''), (int) $user['id']);
        if (!$booking) {
            Response::error('Không tìm thấy vé.', 404);
            return;
        }
        Response::ok(['booking' => $booking]);
    }

    public function hold(): void
    {
        $user = Auth::user();
        if (!$user) {
            Response::error('Bạn cần đăng nhập để đặt vé.', 401);
            return;
        }

        $input = Response::body();
        $v = (new Validator($input))->name('contact_name')->email('contact_email')->phone('contact_phone', true);
        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra thông tin liên hệ.', 422, $v->errors());
            return;
        }

        $showtimeId = (int) ($input['showtime_id'] ?? 0);
        $seatIds = is_array($input['seat_ids'] ?? null) ? $input['seat_ids'] : [];
        if ($showtimeId <= 0) {
            Response::error('Thiếu suất chiếu.', 422, ['showtime_id' => 'Suất chiếu không hợp lệ.']);
            return;
        }
        if ($seatIds === []) {
            Response::error('Vui lòng chọn ghế.', 422, ['seat_ids' => 'Bạn chưa chọn ghế nào.']);
            return;
        }

        try {
            $booking = Booking::hold((int) $user['id'], $showtimeId, $seatIds, [
                'name' => $v->value('contact_name'),
                'email' => $v->value('contact_email'),
                'phone' => $v->value('contact_phone'),
            ]);
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 409);
            return;
        }

        Response::json(['ok' => true, 'message' => 'Đã giữ ghế trong 10 phút.', 'data' => ['booking' => $booking]], 201);
    }

    public function pay(array $params): void
    {
        $user = Auth::user();
        if (!$user) {
            Response::error('Bạn cần đăng nhập.', 401);
            return;
        }
        $input = Response::body();
        $method = (string) ($input['method'] ?? 'card');
        if (!in_array($method, ['card', 'wallet', 'counter'], true)) {
            Response::error('Phương thức thanh toán không hợp lệ.', 422, ['method' => 'Phương thức không hợp lệ.']);
            return;
        }

        try {
            $booking = Booking::pay((string) ($params['code'] ?? ''), (int) $user['id'], $method, $input['promo_code'] ?? null);
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 422);
            return;
        }

        Response::ok(['booking' => $booking]);
    }

    public function cancel(array $params): void
    {
        $user = Auth::user();
        if (!$user) {
            Response::error('Bạn cần đăng nhập.', 401);
            return;
        }
        try {
            Booking::cancel((string) ($params['code'] ?? ''), (int) $user['id']);
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 422);
            return;
        }
        Response::ok(['message' => 'Đã huỷ vé.']);
    }

    public function validatePromo(): void
    {
        $user = Auth::user();
        if (!$user) {
            Response::error('Bạn cần đăng nhập.', 401);
            return;
        }
        $input = Response::body();
        $showtime = Showtime::find((int) ($input['showtime_id'] ?? 0));
        if (!$showtime) {
            Response::error('Không tìm thấy suất chiếu.', 404);
            return;
        }
        $subtotal = max(0, (int) ($input['subtotal'] ?? 0));
        $result = Promotion::validate(
            (string) ($input['code'] ?? $input['promo_code'] ?? ''),
            new \DateTimeImmutable((string) $showtime['start_time']),
            $subtotal,
            (int) $showtime['room_id']
        );

        if (!$result['ok']) {
            Response::error($result['message'], 422, ['code' => $result['message']]);
            return;
        }
        Response::ok(['discount' => $result['discount'], 'message' => $result['message']]);
    }
}
