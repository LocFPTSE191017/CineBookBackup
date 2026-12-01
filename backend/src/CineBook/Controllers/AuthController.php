<?php

declare(strict_types=1);

namespace CineBook\Controllers;

use CineBook\Core\Auth;
use CineBook\Core\Csrf;
use CineBook\Models\PasswordReset;
use CineBook\Models\User;
use CineBook\Support\Response;
use CineBook\Support\Validator;

final class AuthController
{
    public function me(): void
    {
        $user = Auth::user();
        Response::ok([
            'user' => $user ? User::publicData($user) : null,
            'is_admin' => $user !== null && strtoupper((string) $user['role']) === User::ROLE_ADMIN,
            'csrf_token' => Csrf::token(),
        ]);
    }

    public function register(): void
    {
        $input = Response::body();
        $v = (new Validator($input))
            ->name()
            ->email()
            ->phone()
            ->password();

        if (!$v->fails() && User::emailExists($v->value('email'))) {
            $v->add('email', 'Email này đã được đăng ký.');
        }

        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại thông tin.', 422, $v->errors());
            return;
        }

        $created = User::create(
            $v->value('name'),
            $v->value('email'),
            $v->value('password'),
            $v->value('phone'),
            User::ROLE_USER,
            User::STATUS_ACTIVE
        );

        $user = User::findById($created['id']);
        if (!$user) {
            Response::error('Không thể tạo tài khoản.', 500);
            return;
        }

        Auth::login($user, false);

        Response::json([
            'ok' => true,
            'message' => 'Đăng ký thành công. Chào mừng bạn đến với CineBook!',
            'data' => [
                'user' => User::publicData($user),
                'csrf_token' => Csrf::token(),
            ],
        ], 201);
    }

    public function login(): void
    {
        $input = Response::body();
        $v = (new Validator($input))
            ->required('contact', 'email hoặc số điện thoại')
            ->required('password', 'mật khẩu');

        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại thông tin.', 422, $v->errors());
            return;
        }

        $throttle = $_SESSION['login_throttle'] ?? ['count' => 0, 'until' => 0];
        if ($throttle['count'] >= 5 && (int) $throttle['until'] > time()) {
            $wait = (int) ceil(((int) $throttle['until'] - time()) / 60);
            Response::error("Bạn đã thử sai quá nhiều lần. Vui lòng thử lại sau {$wait} phút.", 429);
            return;
        }

        $user = User::findByContact($v->value('contact'));

        if (!$user || !password_verify($v->value('password'), (string) $user['password'])) {
            $throttle['count'] = (int) $throttle['count'] + 1;
            if ($throttle['count'] >= 5) {
                $throttle['until'] = time() + 300;
                $throttle['count'] = 0;
            }
            $_SESSION['login_throttle'] = $throttle;
            Response::error('Sai email/số điện thoại hoặc mật khẩu.', 401);
            return;
        }

        if (strtoupper((string) $user['status']) !== User::STATUS_ACTIVE) {
            Response::error('Tài khoản của bạn đã bị khoá. Vui lòng liên hệ hotro@cinebook.vn.', 403);
            return;
        }

        unset($_SESSION['login_throttle']);

        $remember = filter_var($input['remember'] ?? false, FILTER_VALIDATE_BOOLEAN);
        Auth::login($user, $remember);

        Response::json([
            'ok' => true,
            'message' => 'Đăng nhập thành công.',
            'data' => [
                'user' => User::publicData($user),
                'csrf_token' => Csrf::token(),
            ],
        ]);
    }

    public function logout(): void
    {
        Auth::logout();
        Response::json([
            'ok' => true,
            'message' => 'Đã đăng xuất.',
            'data' => ['csrf_token' => Csrf::token()],
        ]);
    }

    public function forgotPassword(): void
    {
        $input = Response::body();
        $v = (new Validator($input))->required('contact', 'email hoặc số điện thoại');

        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại thông tin.', 422, $v->errors());
            return;
        }

        $user = User::findByContact($v->value('contact'));
        $demo = filter_var($_ENV['APP_DEMO_RESET'] ?? 'true', FILTER_VALIDATE_BOOLEAN);
        $payload = [
            'delivery' => 'demo',
            'expires_in_minutes' => PasswordReset::TTL_MINUTES,
        ];

        if ($user) {
            if (PasswordReset::countRecent((string) $user['email']) >= 5) {
                Response::error('Bạn đã yêu cầu mã quá nhiều lần. Vui lòng thử lại sau vài phút.', 429);
                return;
            }
            $code = PasswordReset::issue((string) $user['email']);
            $payload['email'] = $user['email'];
            if ($demo) {
                $payload['demo_code'] = $code;
            }
            error_log("[CineBook] OTP reset cho {$user['email']}: {$code}");
        }

        Response::json([
            'ok' => true,
            'message' => 'Nếu tài khoản tồn tại, mã xác thực đã được tạo và có hiệu lực 15 phút.',
            'data' => $payload,
        ]);
    }

    public function resetPassword(): void
    {
        $input = Response::body();
        $v = (new Validator($input))
            ->required('contact', 'email hoặc số điện thoại')
            ->required('code', 'mã xác thực')
            ->password('password', 'password_confirmation');

        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại thông tin.', 422, $v->errors());
            return;
        }

        $user = User::findByContact($v->value('contact'));
        if (!$user) {
            Response::error('Mã xác thực không đúng hoặc đã hết hạn.', 422, ['code' => 'Mã không hợp lệ.']);
            return;
        }

        $check = PasswordReset::verify((string) $user['email'], $v->value('code'));
        if (!$check['ok']) {
            Response::error($check['error'] ?? 'Mã không hợp lệ.', 422, ['code' => $check['error'] ?? 'Mã không hợp lệ.']);
            return;
        }

        User::updatePassword((int) $user['id'], $v->value('password'));
        User::clearRememberToken((int) $user['id']);
        PasswordReset::consume((int) $check['id']);

        Response::json([
            'ok' => true,
            'message' => 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.',
            'data' => ['csrf_token' => Csrf::token()],
        ]);
    }
}
