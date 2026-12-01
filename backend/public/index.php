<?php

declare(strict_types=1);

require_once __DIR__ . '/../src/bootstrap.php';

use CineBook\Controllers\AccountController;
use CineBook\Controllers\AdminCatalogController;
use CineBook\Controllers\AdminInsightController;
use CineBook\Controllers\AdminUserController;
use CineBook\Controllers\AuthController;
use CineBook\Controllers\BookingController;
use CineBook\Controllers\CatalogController;
use CineBook\Controllers\NotificationController;
use CineBook\Controllers\ReviewController;
use CineBook\Core\Auth;
use CineBook\Core\Csrf;
use CineBook\Support\Env;
use CineBook\Support\Response;

set_exception_handler(static function (Throwable $e): void {
    error_log('[CineBook] ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    Response::error('Đã có lỗi xảy ra phía máy chủ. Vui lòng thử lại.', 500);
});

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
// CORS_ALLOWED_ORIGINS: danh sách origin Frontend, cách nhau dấu phẩy.
// Mặc định giữ nguyên 2 origin dev khi biến chưa được khai báo.
$allowedOrigins = Env::list('CORS_ALLOWED_ORIGINS');
if ($allowedOrigins === []) {
    $allowedOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173'];
}
if ($origin !== '' && in_array($origin, $allowedOrigins, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Headers: Content-Type, X-CSRF-Token, X-Requested-With');
    header('Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS');
    header('Vary: Origin');
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$path = rtrim($path, '/') ?: '/';

if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if (!str_starts_with($path, '/api')) {
    Response::json([
        'ok' => true,
        'name' => 'CineBook API',
        'docs' => 'Xem CineBookProject/README.md',
    ]);
    exit;
}

// CSRF cho mọi request làm thay đổi dữ liệu
if (!in_array($method, ['GET', 'HEAD'], true) && !Csrf::check()) {
    Response::error('Phiên làm việc đã hết hạn hoặc yêu cầu không hợp lệ (CSRF). Vui lòng tải lại trang.', 419);
    exit;
}

$requireAuth = static function (): void {
    if (!Auth::check()) {
        Response::error('Bạn cần đăng nhập để tiếp tục.', 401);
        exit;
    }
};

$requireAdmin = static function () use ($requireAuth): void {
    $requireAuth();
    if (!Auth::isAdmin()) {
        Response::error('Bạn không có quyền truy cập khu vực quản trị.', 403);
        exit;
    }
};

$auth = new AuthController();
$account = new AccountController();
$adminUsers = new AdminUserController();
$catalog = new CatalogController();
$booking = new BookingController();
$reviews = new ReviewController();
$notifications = new NotificationController();
$adminCatalog = new AdminCatalogController();
$adminInsight = new AdminInsightController();

$routes = [
    ['GET', '/api/health', static function (): void {
        $dbOk = false;
        try {
            db()->query('SELECT 1');
            $dbOk = true;
        } catch (Throwable) {
        }
        Response::ok(['status' => 'ok', 'database' => $dbOk, 'time' => date('c')]);
    }],

    ['GET', '/api/auth/me', [$auth, 'me']],
    ['POST', '/api/auth/register', [$auth, 'register']],
    ['POST', '/api/auth/login', [$auth, 'login']],
    ['POST', '/api/auth/logout', [$auth, 'logout']],
    ['POST', '/api/auth/forgot-password', [$auth, 'forgotPassword']],
    ['POST', '/api/auth/reset-password', [$auth, 'resetPassword']],

    ['GET', '/api/home', [$catalog, 'home']],
    ['GET', '/api/movies', [$catalog, 'movies']],
    ['GET', '/api/movies/{id}', [$catalog, 'movie']],
    ['GET', '/api/genres', [$catalog, 'genres']],
    ['GET', '/api/theaters', [$catalog, 'theaters']],
    ['GET', '/api/showtimes', [$catalog, 'showtimes']],
    ['GET', '/api/showtimes/{id}', [$catalog, 'showtime']],

    ['GET', '/api/bookings', static function () use ($requireAuth, $booking): void {
        $requireAuth();
        $booking->index();
    }],
    ['POST', '/api/bookings', static function () use ($requireAuth, $booking): void {
        $requireAuth();
        $booking->hold();
    }],
    ['GET', '/api/bookings/{code}', static function (array $params) use ($requireAuth, $booking): void {
        $requireAuth();
        $booking->show($params);
    }],
    ['POST', '/api/bookings/{code}/pay', static function (array $params) use ($requireAuth, $booking): void {
        $requireAuth();
        $booking->pay($params);
    }],
    ['POST', '/api/bookings/{code}/cancel', static function (array $params) use ($requireAuth, $booking): void {
        $requireAuth();
        $booking->cancel($params);
    }],
    ['POST', '/api/promotions/validate', static function () use ($requireAuth, $booking): void {
        $requireAuth();
        $booking->validatePromo();
    }],

    ['POST', '/api/reviews', static function () use ($requireAuth, $reviews): void {
        $requireAuth();
        $reviews->store();
    }],

    ['GET', '/api/notifications', static function () use ($requireAuth, $notifications): void {
        $requireAuth();
        $notifications->index();
    }],
    ['POST', '/api/notifications/read-all', static function () use ($requireAuth, $notifications): void {
        $requireAuth();
        $notifications->readAll();
    }],
    ['POST', '/api/notifications/{id}/read', static function (array $params) use ($requireAuth, $notifications): void {
        $requireAuth();
        $notifications->read($params);
    }],

    ['GET', '/api/account', static function () use ($requireAuth, $account): void {
        $requireAuth();
        $account->show();
    }],
    ['POST', '/api/account/profile', static function () use ($requireAuth, $account): void {
        $requireAuth();
        $account->updateProfile();
    }],
    ['POST', '/api/account/password', static function () use ($requireAuth, $account): void {
        $requireAuth();
        $account->changePassword();
    }],

    ['GET', '/api/admin/users', static function () use ($requireAdmin, $adminUsers): void {
        $requireAdmin();
        $adminUsers->index();
    }],
    ['POST', '/api/admin/users', static function () use ($requireAdmin, $adminUsers): void {
        $requireAdmin();
        $adminUsers->store();
    }],
    ['PATCH', '/api/admin/users/{id}', static function (array $params) use ($requireAdmin, $adminUsers): void {
        $requireAdmin();
        $adminUsers->update((int) $params['id']);
    }],

    ['GET', '/api/admin/dashboard', static function () use ($requireAdmin, $adminInsight): void {
        $requireAdmin();
        $adminInsight->dashboard();
    }],
    ['GET', '/api/admin/reports', static function () use ($requireAdmin, $adminInsight): void {
        $requireAdmin();
        $adminInsight->reports();
    }],
    ['GET', '/api/admin/reviews', static function () use ($requireAdmin, $adminInsight): void {
        $requireAdmin();
        $adminInsight->reviews();
    }],
    ['PATCH', '/api/admin/reviews/{id}', static function (array $params) use ($requireAdmin, $adminInsight): void {
        $requireAdmin();
        $adminInsight->reviewUpdate($params);
    }],
    ['DELETE', '/api/admin/reviews/{id}', static function (array $params) use ($requireAdmin, $adminInsight): void {
        $requireAdmin();
        $adminInsight->reviewDelete($params);
    }],

    ['GET', '/api/admin/movies', static function () use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->movies();
    }],
    ['POST', '/api/admin/movies', static function () use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->movieStore();
    }],
    ['GET', '/api/admin/movies/{id}', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->movie($params);
    }],
    ['PATCH', '/api/admin/movies/{id}', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->movieUpdate($params);
    }],
    ['DELETE', '/api/admin/movies/{id}', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->movieDelete($params);
    }],

    ['GET', '/api/admin/theaters', static function () use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->theaters();
    }],
    ['POST', '/api/admin/theaters', static function () use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->theaterStore();
    }],
    ['PATCH', '/api/admin/theaters/{id}', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->theaterUpdate($params);
    }],
    ['DELETE', '/api/admin/theaters/{id}', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->theaterDelete($params);
    }],
    ['POST', '/api/admin/theaters/{id}/status', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->theaterStatus($params);
    }],
    ['POST', '/api/admin/theaters/{id}/rooms', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->roomStore($params);
    }],
    ['GET', '/api/admin/rooms/{id}/showtimes', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->roomShowtimes($params);
    }],
    ['POST', '/api/admin/rooms/{id}/status', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->roomStatus($params);
    }],
    ['PATCH', '/api/admin/rooms/{id}', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->roomUpdate($params);
    }],
    ['DELETE', '/api/admin/rooms/{id}', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->roomDelete($params);
    }],

    ['GET', '/api/admin/showtimes', static function () use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->showtimes();
    }],
    ['POST', '/api/admin/showtimes', static function () use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->showtimeStore();
    }],
    ['PATCH', '/api/admin/showtimes/{id}', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->showtimeUpdate($params);
    }],
    ['DELETE', '/api/admin/showtimes/{id}', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->showtimeDelete($params);
    }],
    ['POST', '/api/admin/showtimes/{id}/status', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->showtimeStatus($params);
    }],

    ['GET', '/api/admin/pricing', static function () use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->pricing();
    }],
    ['POST', '/api/admin/pricing', static function () use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->pricingStore();
    }],
    ['PATCH', '/api/admin/pricing/{id}', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->pricingUpdate($params);
    }],
    ['DELETE', '/api/admin/pricing/{id}', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->pricingDelete($params);
    }],
    ['GET', '/api/admin/seats', static function () use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->seats();
    }],
    ['PATCH', '/api/admin/seats', static function () use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->seatToggle();
    }],
    ['POST', '/api/admin/promotions', static function () use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->promotionStore();
    }],
    ['PATCH', '/api/admin/promotions/{id}', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->promotionUpdate($params);
    }],
    ['DELETE', '/api/admin/promotions/{id}', static function (array $params) use ($requireAdmin, $adminCatalog): void {
        $requireAdmin();
        $adminCatalog->promotionDelete($params);
    }],
];

$matched = false;

foreach ($routes as [$routeMethod, $routePath, $handler]) {
    if ($routeMethod !== $method) {
        continue;
    }

    $pattern = '#^' . preg_replace('/\{(\w+)\}/', '(?P<$1>[^/]+)', $routePath) . '$#';
    if (!preg_match($pattern, $path, $matches)) {
        continue;
    }

    $matched = true;
    $params = array_filter($matches, 'is_string', ARRAY_FILTER_USE_KEY);
    $handler($params);
    break;
}

if (!$matched) {
    Response::error('Không tìm thấy API: ' . $method . ' ' . $path, 404);
}

if (function_exists('fastcgi_finish_request')) {
    fastcgi_finish_request();
}
