<?php

declare(strict_types=1);

namespace CineBook\Controllers;

use CineBook\Core\Auth;
use CineBook\Models\User;
use CineBook\Support\Response;
use CineBook\Support\Validator;

final class AccountController
{
    public function show(): void
    {
        $user = Auth::user();
        if (!$user) {
            Response::error('Bạn cần đăng nhập.', 401);
            return;
        }
        Response::ok(['user' => User::publicData($user)]);
    }

    public function updateProfile(): void
    {
        $user = Auth::user();
        if (!$user) {
            Response::error('Bạn cần đăng nhập.', 401);
            return;
        }

        $input = Response::body();
        $v = (new Validator($input))->name()->phone();
        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại thông tin.', 422, $v->errors());
            return;
        }

        User::updateProfile((int) $user['id'], $v->value('name'), $v->value('phone'));
        $fresh = User::findById((int) $user['id']);

        Response::json([
            'ok' => true,
            'message' => 'Đã cập nhật hồ sơ.',
            'data' => ['user' => $fresh ? User::publicData($fresh) : null],
        ]);
    }

    public function changePassword(): void
    {
        $user = Auth::user();
        if (!$user) {
            Response::error('Bạn cần đăng nhập.', 401);
            return;
        }

        $input = Response::body();
        $v = (new Validator($input))
            ->required('current_password', 'mật khẩu hiện tại')
            ->password('new_password', 'new_password_confirmation');

        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại thông tin.', 422, $v->errors());
            return;
        }

        if (!password_verify($v->value('current_password'), (string) $user['password'])) {
            Response::error('Mật khẩu hiện tại không đúng.', 422, ['current_password' => 'Mật khẩu hiện tại không đúng.']);
            return;
        }

        if ($v->value('current_password') === $v->value('new_password')) {
            Response::error('Mật khẩu mới phải khác mật khẩu cũ.', 422, ['new_password' => 'Mật khẩu mới phải khác mật khẩu cũ.']);
            return;
        }

        User::updatePassword((int) $user['id'], $v->value('new_password'));
        User::clearRememberToken((int) $user['id']);
        session_regenerate_id(true);

        Response::json([
            'ok' => true,
            'message' => 'Đổi mật khẩu thành công.',
            'data' => [],
        ]);
    }
}
