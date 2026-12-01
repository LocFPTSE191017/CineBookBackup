<?php

declare(strict_types=1);

namespace CineBook\Controllers;

use CineBook\Core\Auth;
use CineBook\Models\User;
use CineBook\Support\Response;
use CineBook\Support\Validator;

final class AdminUserController
{
    public function index(): void
    {
        $keyword = trim((string) ($_GET['q'] ?? ''));
        $role = trim((string) ($_GET['role'] ?? ''));
        $status = trim((string) ($_GET['status'] ?? ''));

        $users = array_map(
            static fn (array $u): array => User::publicData($u),
            User::search($keyword, $role, $status)
        );

        Response::ok([
            'users' => $users,
            'stats' => User::stats(),
        ]);
    }

    public function store(): void
    {
        $input = Response::body();
        $v = (new Validator($input))
            ->name()
            ->email()
            ->phone()
            ->password('password', '')
            ->in('role', [User::ROLE_USER, User::ROLE_ADMIN], 'Vai trò')
            ->in('status', [User::STATUS_ACTIVE, User::STATUS_INACTIVE], 'Trạng thái');

        if (!$v->fails() && User::emailExists($v->value('email'))) {
            $v->add('email', 'Email này đã được sử dụng.');
        }
        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại thông tin.', 422, $v->errors());
            return;
        }

        $role = $v->value('role') !== '' ? strtoupper($v->value('role')) : User::ROLE_USER;
        $status = $v->value('status') !== '' ? strtoupper($v->value('status')) : User::STATUS_ACTIVE;

        $created = User::create(
            $v->value('name'),
            $v->value('email'),
            $v->value('password'),
            $v->value('phone'),
            $role,
            $status
        );

        Response::json([
            'ok' => true,
            'message' => 'Đã tạo tài khoản mới.',
            'data' => ['user' => User::publicData(User::findById($created['id']) ?? [])],
        ], 201);
    }

    public function update(int $id): void
    {
        $input = Response::body();
        $target = User::findById($id);
        if (!$target) {
            Response::error('Không tìm thấy người dùng.', 404);
            return;
        }

        $v = (new Validator($input))
            ->in('role', [User::ROLE_USER, User::ROLE_ADMIN], 'Vai trò')
            ->in('status', [User::STATUS_ACTIVE, User::STATUS_INACTIVE], 'Trạng thái');

        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại thông tin.', 422, $v->errors());
            return;
        }

        $role = $v->value('role') !== '' ? strtoupper($v->value('role')) : null;
        $status = $v->value('status') !== '' ? strtoupper($v->value('status')) : null;

        // Không cho tự hạ quyền hoặc tự khoá chính mình
        if ($id === Auth::id()) {
            if ($role !== null && $role !== User::ROLE_ADMIN) {
                Response::error('Bạn không thể tự hạ quyền quản trị của chính mình.', 422, ['role' => 'Không thể tự hạ quyền.']);
                return;
            }
            if ($status !== null && $status !== User::STATUS_ACTIVE) {
                Response::error('Bạn không thể tự khoá tài khoản của chính mình.', 422, ['status' => 'Không thể tự khoá.']);
                return;
            }
        }

        // Luôn phải còn ít nhất một quản trị viên đang hoạt động
        if (strtoupper((string) $target['role']) === User::ROLE_ADMIN
            && ($role === User::ROLE_USER || $status === User::STATUS_INACTIVE)
        ) {
            $remaining = db()->query(
                "SELECT COUNT(*) FROM users WHERE [role] = 'ADMIN' AND [status] = 'ACTIVE'"
            )->fetchColumn();
            if ((int) $remaining <= 1) {
                Response::error('Hệ thống cần ít nhất một quản trị viên đang hoạt động.', 422);
                return;
            }
        }

        User::updateRoleAndStatus($id, $role, $status);
        if ($status === User::STATUS_INACTIVE) {
            User::clearRememberToken($id);
        }

        Response::json([
            'ok' => true,
            'message' => 'Đã cập nhật người dùng.',
            'data' => ['user' => User::publicData(User::findById($id) ?? [])],
        ]);
    }
}
