<?php

declare(strict_types=1);

/**
 * Nạp dữ liệu mẫu cho module phim / rạp / suất chiếu / đặt vé.
 *   php backend/bin/seed_catalog.php [--force]
 * Mặc định chỉ chạy khi bảng movies còn trống.
 */

require_once __DIR__ . '/../src/bootstrap.php';

$force = in_array('--force', $argv, true);

$movieCount = (int) db()->query('SELECT COUNT(*) FROM movies')->fetchColumn();
if ($movieCount > 0 && !$force) {
    echo "Đã có {$movieCount} phim trong CSDL — bỏ qua seed (dùng --force để nạp lại).\n";
    exit(0);
}

function ins(string $sql, array $params = []): int
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    return (int) db()->lastInsertId();
}

/**
 * Chèn nhiều dòng trong một câu lệnh.
 * CSDL cloud có độ trễ mỗi round-trip khá cao (~0,3 giây), nên gộp lệnh giúp
 * seed nhanh hơn nhiều lần so với INSERT từng dòng.
 *
 * @param list<string> $columns
 * @param list<list<mixed>> $rows
 */
function bulkIns(string $table, array $columns, array $rows, int $chunkSize = 200): void
{
    if ($rows === []) {
        return;
    }
    $chunkSize = max(1, $chunkSize);
    $tuple = '(' . implode(', ', array_fill(0, count($columns), '?')) . ')';
    $prefix = 'INSERT INTO ' . $table . ' (' . implode(', ', $columns) . ') VALUES ';

    foreach (array_chunk($rows, $chunkSize) as $chunk) {
        $sql = $prefix . implode(', ', array_fill(0, count($chunk), $tuple));
        $params = [];
        foreach ($chunk as $row) {
            foreach ($row as $value) {
                $params[] = $value;
            }
        }
        db()->prepare($sql)->execute($params);
    }
}

if ($force) {
    foreach (['booking_details', 'payments', 'showtime_seats', 'bookings', 'showtimes', 'reviews', 'notifications', 'movie_genre', 'movie_theaters', 'movies', 'seats', 'rooms', 'theaters', 'genres', 'pricing_rules', 'promotions'] as $table) {
        db()->exec("DELETE FROM {$table}");
    }
    echo "Đã xoá dữ liệu catalog cũ.\n";
}

/* ---------------- Thể loại ---------------- */
$genreNames = ['Hành động', 'Tâm lý', 'Hình sự', 'Tình cảm', 'Hài', 'Gia đình', 'Khoa học viễn tưởng', 'Chính kịch', 'Phiêu lưu', 'Hoạt hình'];
$genreIds = [];
$existingGenres = [];
foreach (db()->query('SELECT id, name FROM genres') as $row) {
    $existingGenres[$row['name']] = (int) $row['id'];
}
foreach ($genreNames as $name) {
    $genreIds[$name] = $existingGenres[$name] ?? ins('INSERT INTO genres (name) VALUES (?)', [$name]);
}

/* ---------------- Bảng giá ---------------- */
db()->exec("DELETE FROM pricing_rules");
$rules = [
    ['base', 'standard', 'fixed', 75000, null, null, null],
    ['base', 'vip', 'fixed', 90000, null, null, null],
    ['base', 'couple', 'fixed', 220000, null, null, null],
    ['weekend', null, 'percent', 15, null, null, null],
    ['peak', null, 'fixed', 10000, '18:00', '22:00', null],
    ['format', null, 'fixed', 20000, null, null, '3D'],
    ['format', null, 'fixed', 50000, null, null, 'IMAX'],
];
foreach ($rules as [$type, $seat, $adj, $amount, $from, $to, $format]) {
    ins(
        'INSERT INTO pricing_rules (rule_type, seat_type, adjustment_type, amount, start_time, end_time, format, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
        [$type, $seat, $adj, $amount, $from, $to, $format]
    );
}

/* ---------------- Khuyến mãi ---------------- */
db()->exec("DELETE FROM promotions");
ins(
    "INSERT INTO promotions (code, description, discount_type, amount, max_discount, min_amount, before_time, starts_at, ends_at, is_active)
     VALUES ('TUE30', 'Thứ Ba vui vẻ — giảm 30% mọi suất chiếu trước 18:00', 'percent', 30, 60000, 0, '18:00', NULL, NULL, 1)"
);
ins(
    "INSERT INTO promotions (code, description, discount_type, amount, max_discount, min_amount, before_time, starts_at, ends_at, is_active)
     VALUES ('CINE50', 'Giảm 50.000 ₫ cho đơn từ 200.000 ₫', 'fixed', 50000, NULL, 200000, NULL, NULL, NULL, 1)"
);

/* ---------------- Rạp / phòng / ghế ---------------- */
db()->exec("DELETE FROM seats");
db()->exec("DELETE FROM rooms");
db()->exec("DELETE FROM theaters");

$theaters = [
    ['CGV Vincom Đồng Khởi', 'Tầng 3, 72 Lê Thánh Tôn, Phường Bến Nghé, Quận 1', 'TP. Hồ Chí Minh', '028 3827 4919', [
        ['Phòng 3', 'IMAX'],
        ['Phòng 1', '2D'],
    ]],
    ['Galaxy Nguyễn Du', '116 Nguyễn Du, Phường Bến Thành, Quận 1', 'TP. Hồ Chí Minh', '028 3822 6688', [
        ['Phòng 2', '2D'],
        ['Phòng 4', '3D'],
    ]],
    ['Lotte Cinema Cantavil', 'Tầng 5, Cantavil Premier, Quận 2', 'TP. Hồ Chí Minh', '028 3744 2266', [
        ['Phòng 5', '2D'],
    ]],
    ['BHD Star Phạm Ngũ Lão', 'Tầng 5, 181 Phạm Ngũ Lão, Quận 1', 'TP. Hồ Chí Minh', '028 3838 6688', [
        ['Phòng 1', '2D'],
    ]],
];

$rooms = [];
$seatIds = [];
$pendingSeats = [];
$rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
foreach ($theaters as [$name, $address, $city, $phone, $roomList]) {
    $theaterId = ins('INSERT INTO theaters (name, address, city, phone) VALUES (?, ?, ?, ?)', [$name, $address, $city, $phone]);
    foreach ($roomList as [$roomName, $format]) {
        $capacity = count($rows) * 10;
        $roomId = ins('INSERT INTO rooms (theater_id, name, capacity, `format`, `status`) VALUES (?, ?, ?, ?, ?)', [$theaterId, $roomName, $capacity, $format, 'ACTIVE']);
        $rooms[] = [
            'id' => $roomId,
            'theater_id' => $theaterId,
            'theater' => $name,
            'name' => $roomName,
            'format' => $format,
        ];
        foreach ($rows as $row) {
            $type = in_array($row, ['A', 'B', 'C', 'D'], true) ? 'standard'
                : ($row === 'H' ? 'couple' : 'vip');
            for ($n = 1; $n <= 10; $n++) {
                $pendingSeats[] = [$roomId, $row, $n, $type];
            }
        }
    }
}

bulkIns('seats', ['room_id', 'seat_row', 'seat_number', 'seat_type'], $pendingSeats, 200);
$seatStmt = db()->prepare('SELECT id, seat_row, seat_number FROM seats WHERE room_id = ?');
foreach ($rooms as $room) {
    $seatStmt->execute([$room['id']]);
    foreach ($seatStmt->fetchAll(PDO::FETCH_ASSOC) as $seat) {
        $seatIds[$room['id']][$seat['seat_row'] . $seat['seat_number']] = (int) $seat['id'];
    }
}

echo '✓ ' . count($theaters) . ' rạp, ' . count($rooms) . " phòng chiếu\n";

/* ---------------- Phim ---------------- */
$today = new DateTimeImmutable('today');
$movies = [
    ['Bóng Đêm Sài Gòn', 'Điều tra viên Vũ bị cuốn vào chuỗi án mạng không lời giải giữa lòng thành phố không ngủ. Khi mọi manh mối dẫn về quá khứ của chính anh, thời gian chỉ còn đúng 48 giờ trước khi người tiếp theo biến mất.', 'Khắc Trung', 'Vũ Bảo, Thanh Lam, Hoàng Quân, Diễm An', 118, 'now_showing', 'T16', -24, ['Hành động', 'Tâm lý', 'Hình sự']],
    ['Hành Trình Sao Hoả', 'Một phi hành đoàn Việt Nam nhận nhiệm vụ khảo sát hố băng trên Sao Hoả và phát hiện dấu vết của một sứ mệnh bị lãng quên.', 'Lê Hoàng Nam', 'Nguyễn Anh Tuấn, Lê Thảo Vy, Trần Minh Quân', 142, 'now_showing', 'P', -18, ['Khoa học viễn tưởng', 'Phiêu lưu']],
    ['Lời Thì Thầm Của Biển', 'Người phụ nữ trở về làng chài quê hương sau mười năm xa cách, đối diện với bí mật gia đình chôn giấu dưới những con sóng.', 'Nguyễn Thị Mai', 'Thanh Hằng, Quốc Trường, Bảo Ngọc', 126, 'now_showing', 'T13', -12, ['Chính kịch', 'Tình cảm']],
    ['Mùa Hè Rực Lửa', 'Nhóm bạn trẻ mở một quán cà phê ven biển trong mùa hè cuối cấp, nơi tình bạn và tình yêu cùng tan chảy dưới nắng.', 'Phạm Duy', 'Duy Khánh, Mai Chi, Hữu Tài', 104, 'now_showing', 'P', -32, ['Hài', 'Gia đình', 'Tình cảm']],
    ['Cánh Cửa Thời Gian', 'Một nhà khảo cổ tìm thấy cánh cửa cổ có thể đưa người bước qua những thời đại khác nhau, nhưng mỗi lần mở là một lần trả giá.', 'Đỗ Minh Tuấn', 'Trấn Thành, Ninh Dương Lan Ngọc', 131, 'now_showing', 'T16', -9, ['Phiêu lưu', 'Hành động']],
    ['Sói Trắng', 'Cựu đặc nhiệm trở về miền núi tuyết để tìm người em mất tích, kéo theo đường dây buôn lậu vũ khí xuyên biên giới.', 'Vũ Thanh Hà', 'Kiều Minh Tuấn, Nhã Phương', 115, 'now_showing', 'T18', -5, ['Hành động', 'Hình sự']],
    ['Người Giữ Ký Ức', 'Một người đàn ông có khả năng lưu giữ ký ức của người khác dần đánh mất chính mình khi nhận quá nhiều ký ức.', 'Vũ Thanh Hà', 'Thái Hòa, Hồng Ánh', 124, 'coming_soon', 'T16', 6, ['Tâm lý', 'Chính kịch']],
    ['Tiệm Cà Phê Cuối Phố', 'Hai người xa lạ cùng thuê chung một tiệm cà phê nhỏ và dần học cách chữa lành sau những mất mát.', 'Nguyễn Thị Mai', 'Kaity Nguyễn, Trần Nghĩa', 96, 'coming_soon', 'P', 10, ['Hài', 'Gia đình']],
    ['Ánh Sáng Cuối Đường Hầm', 'Người thầy giáo vùng cao đưa học trò vượt qua đường hầm tối để đến trường mới, giữa những tranh chấp đất đai.', 'Trần Quang Huy', 'Bảo Thanh, Xuân Nghị', 119, 'coming_soon', 'T13', 14, ['Chính kịch']],
    ['Đường Đua 300', 'Tay đua trẻ bước vào giải đua khắc nghiệt nhất Đông Nam Á, nơi chiến thắng được đo bằng mili giây và lòng trung thành.', 'Lê Hoàng Nam', 'Amee, Trần Tiến', 108, 'ended', 'T16', -60, ['Hành động']],
    ['Mưa Trên Phố Cổ', 'Chuyện tình của một họa sĩ và cô giáo dạy nhạc giữa những cơn mưa Hội An.', 'Phạm Duy', 'Hà Tăng, Vũ Ngọc Đãng', 102, 'coming_soon', 'P', 21, ['Tình cảm', 'Chính kịch']],
];

$movieIds = [];
$nowShowing = [];
foreach ($movies as [$title, $desc, $director, $actors, $duration, $status, $age, $releaseOffset, $genres]) {
    $movieId = ins(
        'INSERT INTO movies (title, description, director, actors, duration, language, status, age_rating, release_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [$title, $desc, $director, $actors, $duration, 'Tiếng Việt', $status, $age, $today->modify(($releaseOffset >= 0 ? '+' : '') . $releaseOffset . ' days')->format('Y-m-d')]
    );
    $movieIds[$title] = $movieId;
    if ($status === 'now_showing') {
        $nowShowing[] = ['id' => $movieId, 'title' => $title, 'duration' => $duration];
    }
    foreach ($genres as $genre) {
        ins('INSERT INTO movie_genre (movie_id, genre_id) VALUES (?, ?)', [$movieId, $genreIds[$genre]]);
    }
}

/* ---------------- Lịch chiếu ---------------- */
$slots = ['10:00', '13:30', '17:00', '20:30'];
$showtimeIds = [];
$pendingShowtimeSeats = [];
$movieIndex = 0;
for ($day = -2; $day <= 6; $day++) {
    $date = $today->modify(($day >= 0 ? '+' : '') . $day . ' days');
    foreach ($rooms as $room) {
        foreach ($slots as $slot) {
            $movie = $nowShowing[$movieIndex % count($nowShowing)];
            $movieIndex++;
            $start = new DateTimeImmutable($date->format('Y-m-d') . ' ' . $slot);
            $end = $start->modify('+' . $movie['duration'] . ' minutes');
            $showtimeId = ins(
                'INSERT INTO showtimes (movie_id, room_id, start_time, end_time, format, status) VALUES (?, ?, ?, ?, ?, ?)',
                [$movie['id'], $room['id'], $start->format('Y-m-d H:i:s'), $end->format('Y-m-d H:i:s'), $room['format'], $day < 0 ? 'completed' : 'scheduled']
            );
            $showtimeIds[] = ['id' => $showtimeId, 'room' => $room, 'movie' => $movie, 'start' => $start, 'format' => $room['format'], 'day' => $day];
            foreach ($seatIds[$room['id']] as $seatId) {
                $pendingShowtimeSeats[] = [$showtimeId, $seatId, 'available'];
            }
        }
    }
}

bulkIns('showtime_seats', ['showtime_id', 'seat_id', 'status'], $pendingShowtimeSeats, 300);

echo '✓ ' . count($showtimeIds) . " suất chiếu\n";

/* ---------------- Đánh giá ---------------- */
$users = [];
foreach (db()->query('SELECT id, name, email FROM users') as $u) {
    $users[$u['email']] = (int) $u['id'];
}
$reviewData = [
    ['minhanh@example.com', 'Bóng Đêm Sài Gòn', 5, 'Dựng cảnh Sài Gòn về đêm cực đẹp, tiết tấu chắc tay. Đoạn cao trào ở bến Bạch Đằng làm mình nín thở. Đáng tiền vé IMAX.', 'approved'],
    ['lan.nguyen@example.com', 'Bóng Đêm Sài Gòn', 4, 'Kịch bản tốt nhưng nửa đầu hơi chậm. Diễn xuất của nam chính thuyết phục, phần nhạc nền là điểm cộng lớn.', 'approved'],
    ['lan.nguyen@example.com', 'Hành Trình Sao Hoả', 4, 'Kỹ xảo ổn, nhịp phim nửa đầu hơi chậm. Ghế Platinum của Lotte rất thoải mái.', 'approved'],
    ['minhanh@example.com', 'Mùa Hè Rực Lửa', 4, 'Phim hài nhẹ nhàng, phù hợp cả gia đình. Bắp rang bơ ở BHD hơi nguội, còn lại ổn.', 'approved'],
    ['admin@cinebook.vn', 'Lời Thì Thầm Của Biển', 5, 'Hình ảnh đẹp, diễn xuất tinh tế. Một bộ phim rất đáng xem cùng gia đình.', 'approved'],
    ['hung.do@example.com', 'Sói Trắng', 3, 'Hành động nhiều nhưng cốt truyện khá đơn giản. Vẫn đáng xem nếu thích thể loại này.', 'approved'],
    ['lan.nguyen@example.com', 'Cánh Cửa Thời Gian', 4, 'Ý tưởng hay, phần kỹ xảo thời gian ấn tượng. Cái kết hơi vội.', 'approved'],
];
foreach ($reviewData as [$email, $title, $rating, $comment, $status]) {
    $userId = $users[$email] ?? null;
    if (!$userId || !isset($movieIds[$title])) {
        continue;
    }
    ins(
        'INSERT INTO reviews (user_id, movie_id, rating, comment, status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [$userId, $movieIds[$title], $rating, $comment, $status, (new DateTimeImmutable('-' . random_int(1, 12) . ' hours'))->format('Y-m-d H:i:s')]
    );
}

/* ---------------- Đơn vé mẫu ---------------- */
function seedBooking(int $userId, array $showtime, array $seatLabels, string $code, string $status, string $email, string $name): int
{
    $prices = ['standard' => 75000, 'vip' => 90000, 'couple' => 220000];
    $now = (new DateTimeImmutable('-5 minutes'))->format('Y-m-d H:i:s');
    $bookingId = ins(
        'INSERT INTO bookings (user_id, showtime_id, booking_code, total_amount, discount_amount, promo_code, status, contact_name, contact_email, contact_phone, created_at, paid_at)
         VALUES (?, ?, ?, ?, 0, NULL, ?, ?, ?, ?, ?, ?)',
        [
            $userId,
            $showtime['id'],
            $code,
            $prices['vip'] * count($seatLabels),
            $status,
            $name,
            $email,
            '0901234567',
            $now,
            $status === 'paid' ? $now : null,
        ]
    );

    foreach ($seatLabels as $label) {
        $customer = db()->prepare(
            "SELECT ss.id, s.seat_type FROM showtime_seats ss
             JOIN seats s ON s.id = ss.seat_id
             WHERE ss.showtime_id = ? AND s.seat_row = ? AND s.seat_number = ?"
        );
        $customer->execute([$showtime['id'], substr($label, 0, 1), (int) substr($label, 1)]);
        $seat = $customer->fetch(PDO::FETCH_ASSOC);
        if (!$seat) {
            continue;
        }
        db()->prepare('UPDATE showtime_seats SET status = ?, booking_id = ? WHERE id = ?')
            ->execute([$status === 'paid' ? 'booked' : 'available', $bookingId, $seat['id']]);
        ins(
            'INSERT INTO booking_details (booking_id, showtime_seat_id, seat_label, seat_type, ticket_price) VALUES (?, ?, ?, ?, ?)',
            [$bookingId, $seat['id'], $label, $seat['seat_type'], $prices[$seat['seat_type']] ?? 90000]
        );
    }

    if ($status === 'paid') {
        ins(
            "INSERT INTO payments (booking_id, transaction_code, amount, payment_method, payment_status, paid_at)
             VALUES (?, ?, ?, 'momo', 'success', ?)",
            [$bookingId, 'TXN-' . strtoupper(bin2hex(random_bytes(4))), $prices['vip'] * count($seatLabels), $now]
        );
    }

    return $bookingId;
}

$minhanhId = $users['minhanh@example.com'] ?? null;
if ($minhanhId) {
    $pastShowtime = null;
    $futureShowtime = null;
    foreach ($showtimeIds as $st) {
        if ($st['day'] === -2 && $pastShowtime === null) {
            $pastShowtime = $st;
        }
        if ($st['day'] === 1 && $futureShowtime === null) {
            $futureShowtime = $st;
        }
    }
    if ($pastShowtime) {
        seedBooking($minhanhId, $pastShowtime, ['E4', 'E5'], 'CB-2411-6120', 'paid', 'minhanh@example.com', 'Nguyễn Minh Anh');
    }
    if ($futureShowtime) {
        seedBooking($minhanhId, $futureShowtime, ['C5', 'C6'], 'CB-2411-8892', 'paid', 'minhanh@example.com', 'Nguyễn Minh Anh');
    }
}

/* ---------------- Thông báo ---------------- */
if ($minhanhId) {
    $notifications = [
        ['booking', 'Đặt vé thành công', 'Vé CB-2411-8892 đã được xác nhận. E-ticket đã gửi tới minhanh@example.com.', '/tickets/CB-2411-8892', null],
        ['promotion', 'Mã TUE30 đã được kích hoạt', 'Giảm 30% cho mọi suất chiếu trước 18:00 vào thứ Ba. Nhập mã ở bước thanh toán.', '/movies', null],
        ['reminder', 'Nhắc giờ chiếu', 'Suất chiếu sắp tới của bạn sẽ bắt đầu trong 2 giờ. Có mặt trước 15 phút để nhận vé.', '/my-tickets', null],
        ['system', 'Chào mừng bạn đến với CineBook', 'Tài khoản của bạn đã sẵn sàng. Khám phá phim đang chiếu và đặt vé ngay.', '/movies', (new DateTimeImmutable('-3 days'))->format('Y-m-d H:i:s')],
    ];
    foreach ($notifications as [$type, $title, $message, $link, $readAt]) {
        ins(
            'INSERT INTO notifications (user_id, type, title, message, link, read_at) VALUES (?, ?, ?, ?, ?, ?)',
            [$minhanhId, $type, $title, $message, $link, $readAt]
        );
    }
}

echo "✓ Dữ liệu mẫu đã nạp xong.\n";
