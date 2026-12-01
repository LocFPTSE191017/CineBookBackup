<?php

declare(strict_types=1);

namespace CineBook\Controllers;

use CineBook\Core\Auth;
use CineBook\Models\Movie;
use CineBook\Models\Review;
use CineBook\Models\User;
use CineBook\Support\Response;

final class ReviewController
{
    public function store(): void
    {
        $user = Auth::user();
        if (!$user) {
            Response::error('Bạn cần đăng nhập để đánh giá.', 401);
            return;
        }

        if (User::isCommentBanned((int) $user['id'])) {
            Response::error('Tài khoản của bạn đã bị cấm bình luận. Vui lòng liên hệ quản trị viên.', 403);
            return;
        }

        $input = Response::body();
        $movieId = (int) ($input['movie_id'] ?? 0);
        $rating = (int) ($input['rating'] ?? 0);
        $comment = trim((string) ($input['comment'] ?? ''));
        $errors = [];

        if (!Movie::find($movieId)) {
            $errors['movie_id'] = 'Phim không tồn tại.';
        }
        if ($rating < 1 || $rating > 5) {
            $errors['rating'] = 'Vui lòng chọn từ 1 đến 5 sao.';
        }
        if (mb_strlen($comment) > 2000) {
            $errors['comment'] = 'Nội dung đánh giá tối đa 2.000 ký tự.';
        }
        if ($errors !== []) {
            Response::error('Vui lòng kiểm tra lại đánh giá.', 422, $errors);
            return;
        }

        $result = Review::save((int) $user['id'], $movieId, $rating, $comment);
        Response::json([
            'ok' => true,
            'message' => 'Đã gửi đánh giá của bạn.',
            'data' => ['status' => $result['status']],
        ], 201);
    }
}
