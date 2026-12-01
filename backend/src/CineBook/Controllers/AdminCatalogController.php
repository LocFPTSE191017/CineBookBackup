<?php

declare(strict_types=1);

namespace CineBook\Controllers;

use CineBook\Models\Movie;
use CineBook\Models\Pricing;
use CineBook\Models\Showtime;
use CineBook\Models\Theater;
use CineBook\Support\Response;
use CineBook\Support\Validator;
use RuntimeException;

final class AdminCatalogController
{
    public function movies(): void
    {
        $movies = Movie::all([
            'q' => $_GET['q'] ?? '',
            'status' => $_GET['status'] ?? '',
            'genre' => $_GET['genre'] ?? '',
        ]);
        Response::ok([
            'movies' => $movies,
            'genres' => Movie::genres(),
            'stats' => [
                'total' => count($movies),
                'now_showing' => count(array_filter($movies, static fn (array $m): bool => $m['status'] === 'now_showing')),
                'coming_soon' => count(array_filter($movies, static fn (array $m): bool => $m['status'] === 'coming_soon')),
            ],
        ]);
    }

    public function movie(array $params): void
    {
        $movie = Movie::find((int) ($params['id'] ?? 0));
        if (!$movie) {
            Response::error('Không tìm thấy phim.', 404);
            return;
        }
        $movie['genre_ids'] = array_map(static fn (array $g): int => (int) $g['id'], Movie::genresFor((int) $movie['id']));
        $movie['theater_ids'] = Movie::theaterIds((int) $movie['id']);
        Response::ok(['movie' => $movie, 'genres' => Movie::genres(), 'theaters' => Theater::all()]);
    }

    public function movieStore(): void
    {
        $input = Response::body();
        $v = $this->validateMovie($input);
        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại thông tin phim.', 422, $v->errors());
            return;
        }
        $id = Movie::create($this->moviePayload($input));
        Response::json(['ok' => true, 'message' => 'Đã thêm phim.', 'data' => ['movie' => Movie::find($id)]], 201);
    }

    public function movieUpdate(array $params): void
    {
        $id = (int) ($params['id'] ?? 0);
        if (!Movie::find($id)) {
            Response::error('Không tìm thấy phim.', 404);
            return;
        }
        $input = Response::body();
        $v = $this->validateMovie($input);
        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại thông tin phim.', 422, $v->errors());
            return;
        }
        Movie::update($id, $this->moviePayload($input));
        Response::ok(['movie' => Movie::find($id)]);
    }

    public function movieDelete(array $params): void
    {
        Movie::delete((int) ($params['id'] ?? 0));
        Response::ok(['message' => 'Đã xoá phim.']);
    }

    private function validateMovie(array $input): Validator
    {
        $v = (new Validator($input))->required('title', 'tên phim')->required('duration', 'thời lượng');
        $duration = (int) ($input['duration'] ?? 0);
        if ($duration < 1 || $duration > 400) {
            $v->add('duration', 'Thời lượng phải từ 1 đến 400 phút.');
        }
        if (!in_array($input['status'] ?? '', Movie::STATUSES, true)) {
            $v->add('status', 'Trạng thái phim không hợp lệ.');
        }
        $price = $input['price_standard'] ?? null;
        if ($price !== null && $price !== '') {
            if (is_string($price)) {
                $price = preg_replace('/[^\d]/', '', $price);
            }
            if (!is_numeric($price) || (float) $price < 0) {
                $v->add('price_standard', 'Giá vé phải là số không âm.');
            } elseif ((float) $price < 1000) {
                $v->add('price_standard', 'Giá vé tối thiểu 1.000 ₫.');
            }
        }
        return $v;
    }

    private function moviePayload(array $input): array
    {
        return [
            'title' => trim((string) $input['title']),
            'description' => trim((string) ($input['description'] ?? '')),
            'director' => trim((string) ($input['director'] ?? '')),
            'actors' => trim((string) ($input['actors'] ?? '')),
            'duration' => (int) $input['duration'],
            'language' => trim((string) ($input['language'] ?? 'Tiếng Việt')),
            'status' => (string) $input['status'],
            'age_rating' => trim((string) ($input['age_rating'] ?? 'P')),
            'poster' => trim((string) ($input['poster'] ?? '')) ?: null,
            'trailer_url' => trim((string) ($input['trailer_url'] ?? '')) ?: null,
            'release_date' => trim((string) ($input['release_date'] ?? '')),
            'genres' => is_array($input['genres'] ?? null) ? $input['genres'] : [],
            'theaters' => is_array($input['theaters'] ?? null) ? $input['theaters'] : [],
            'price_standard' => $this->nullablePrice($input['price_standard'] ?? null),
        ];
    }

    private function nullablePrice(mixed $value): ?float
    {
        if ($value === null || $value === '') {
            return null;
        }
        // Cho phép admin gửi chuỗi định dạng VNĐ, ví dụ "75.000".
        if (is_string($value)) {
            $value = preg_replace('/[^\d]/', '', $value);
            if ($value === '') {
                return null;
            }
        }
        return (float) $value;
    }

    public function theaters(): void
    {
        $theaters = Theater::all();
        foreach ($theaters as &$theater) {
            $theater['rooms'] = Theater::rooms((int) $theater['id']);
        }
        Response::ok([
            'theaters' => $theaters,
            'stats' => [
                'theaters' => count($theaters),
                'rooms' => array_sum(array_map(static fn (array $t): int => $t['room_count'], $theaters)),
                'seats' => array_sum(array_map(static fn (array $t): int => $t['seat_count'], $theaters)),
            ],
        ]);
    }

    public function theaterStore(): void
    {
        $input = Response::body();
        $v = (new Validator($input))->required('name', 'tên rạp')->required('address', 'địa chỉ')->required('city', 'thành phố');
        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại thông tin rạp.', 422, $v->errors());
            return;
        }
        $id = Theater::create($input);
        Response::json(['ok' => true, 'message' => 'Đã thêm rạp.', 'data' => ['theater' => Theater::find($id)]], 201);
    }

    public function theaterUpdate(array $params): void
    {
        $id = (int) ($params['id'] ?? 0);
        if (!Theater::find($id)) {
            Response::error('Không tìm thấy rạp.', 404);
            return;
        }
        $input = Response::body();
        $v = (new Validator($input))->required('name', 'tên rạp')->required('address', 'địa chỉ')->required('city', 'thành phố');
        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại thông tin rạp.', 422, $v->errors());
            return;
        }
        Theater::update($id, $input);
        Response::ok(['theater' => Theater::find($id)]);
    }

    public function theaterDelete(array $params): void
    {
        try {
            Theater::delete((int) ($params['id'] ?? 0));
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 422);
            return;
        }
        Response::ok(['message' => 'Đã xoá rạp.']);
    }

    public function theaterStatus(array $params): void
    {
        $input = Response::body();
        try {
            Theater::setStatus((int) ($params['id'] ?? 0), (string) ($input['status'] ?? ''));
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 422);
            return;
        }
        Response::ok(['theater' => Theater::find((int) $params['id'])]);
    }

    public function roomStatus(array $params): void
    {
        $input = Response::body();
        $roomId = (int) ($params['id'] ?? 0);
        try {
            Theater::setRoomStatus($roomId, (string) ($input['status'] ?? ''));
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 422);
            return;
        }
        Response::ok(['room' => Theater::room($roomId)]);
    }

    public function roomShowtimes(array $params): void
    {
        $roomId = (int) ($params['id'] ?? 0);
        $room = Theater::room($roomId);
        if (!$room) {
            Response::error('Không tìm thấy phòng chiếu.', 404);
            return;
        }
        Response::ok([
            'room' => $room,
            'showtimes' => Showtime::forRoom($roomId, (string) ($_GET['date'] ?? date('Y-m-d')), 7),
        ]);
    }

    public function roomStore(array $params): void
    {
        $theaterId = (int) ($params['id'] ?? 0);
        if (!Theater::find($theaterId)) {
            Response::error('Không tìm thấy rạp.', 404);
            return;
        }
        $input = Response::body();
        $v = (new Validator($input))->required('name', 'tên phòng');
        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại thông tin phòng.', 422, $v->errors());
            return;
        }
        try {
            $roomId = Theater::createRoom($theaterId, $input);
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 422);
            return;
        }
        Response::json(['ok' => true, 'message' => 'Đã thêm phòng chiếu.', 'data' => ['room_id' => $roomId]], 201);
    }

    public function roomUpdate(array $params): void
    {
        $input = Response::body();
        $v = (new Validator($input))->required('name', 'tên phòng');
        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại thông tin phòng.', 422, $v->errors());
            return;
        }
        try {
            Theater::updateRoom((int) ($params['id'] ?? 0), $input);
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 422);
            return;
        }
        Response::ok(['message' => 'Đã cập nhật phòng chiếu.']);
    }

    public function roomDelete(array $params): void
    {
        try {
            Theater::deleteRoom((int) ($params['id'] ?? 0));
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 422);
            return;
        }
        Response::ok(['message' => 'Đã xoá phòng chiếu.']);
    }

    public function showtimes(): void
    {
        $date = trim((string) ($_GET['date'] ?? date('Y-m-d')));
        $list = Showtime::adminList($date, ['status' => $_GET['status'] ?? '']);
        Response::ok([
            'date' => $date,
            'showtimes' => $list,
            'movies' => array_map(static fn (array $m): array => [
                'id' => $m['id'],
                'title' => $m['title'],
                'duration' => $m['duration'],
            ], Movie::all()),
            'theaters' => Theater::all(),
            'formats' => ['2D', '3D', 'IMAX'],
        ]);
    }

    public function showtimeStore(): void
    {
        $input = Response::body();
        $v = (new Validator($input))->required('movie_id', 'phim')->required('room_id', 'phòng chiếu')->required('start_time', 'giờ bắt đầu');
        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại suất chiếu.', 422, $v->errors());
            return;
        }
        try {
            $id = Showtime::create($input);
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 422, ['start_time' => $e->getMessage()]);
            return;
        }
        Response::json(['ok' => true, 'message' => 'Đã thêm suất chiếu.', 'data' => ['showtime' => Showtime::find($id)]], 201);
    }

    public function showtimeUpdate(array $params): void
    {
        try {
            Showtime::update((int) ($params['id'] ?? 0), Response::body());
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 422);
            return;
        }
        Response::ok(['showtime' => Showtime::find((int) $params['id'])]);
    }

    public function showtimeStatus(array $params): void
    {
        $input = Response::body();
        try {
            Showtime::setStatus((int) ($params['id'] ?? 0), (string) ($input['status'] ?? ''));
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 422);
            return;
        }
        Response::ok(['showtime' => Showtime::find((int) $params['id'])]);
    }

    public function showtimeDelete(array $params): void
    {
        try {
            Showtime::delete((int) ($params['id'] ?? 0));
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 422);
            return;
        }
        Response::ok(['message' => 'Đã xoá suất chiếu.']);
    }

    public function pricing(): void
    {
        $theaters = Theater::all();
        $theaterNames = [];
        $roomNames = [];
        foreach ($theaters as &$theater) {
            $theater['rooms'] = Theater::rooms((int) $theater['id']);
            $theaterNames[(int) $theater['id']] = (string) $theater['name'];
            foreach ($theater['rooms'] as $room) {
                $roomNames[(int) $room['id']] = (string) $room['name'];
            }
        }
        unset($theater);

        $rules = Pricing::rules();
        foreach ($rules as &$rule) {
            $rule['id'] = (int) $rule['id'];
            $rule['amount'] = (float) $rule['amount'];
            $rule['is_active'] = (bool) $rule['is_active'];
            $rule['theater_id'] = $rule['theater_id'] !== null ? (int) $rule['theater_id'] : null;
            $rule['room_id'] = $rule['room_id'] !== null ? (int) $rule['room_id'] : null;
            $rule['theater_name'] = $rule['theater_id'] !== null ? ($theaterNames[$rule['theater_id']] ?? null) : null;
            $rule['room_name'] = $rule['room_id'] !== null ? ($roomNames[$rule['room_id']] ?? null) : null;
            $rule['seat_label'] = $rule['seat_type'] ? Pricing::seatLabel((string) $rule['seat_type']) : null;
            $rule['seats'] = Pricing::seatLabelList($rule['seat_labels'] ?? null);
        }
        unset($rule);

        $promotions = db()->query('SELECT * FROM promotions ORDER BY code')->fetchAll(\PDO::FETCH_ASSOC);
        foreach ($promotions as &$promo) {
            $promo['id'] = (int) $promo['id'];
            $promo['amount'] = (float) $promo['amount'];
            $promo['min_amount'] = (float) $promo['min_amount'];
            $promo['is_active'] = (bool) $promo['is_active'];
            $promo['theater_id'] = $promo['theater_id'] !== null ? (int) $promo['theater_id'] : null;
            $promo['room_id'] = $promo['room_id'] !== null ? (int) $promo['room_id'] : null;
            $promo['theater_name'] = $promo['theater_id'] !== null ? ($theaterNames[$promo['theater_id']] ?? null) : null;
            $promo['room_name'] = $promo['room_id'] !== null ? ($roomNames[$promo['room_id']] ?? null) : null;
        }
        unset($promo);

        Response::ok([
            'rules' => $rules,
            'seat_types' => array_map(
                static fn (string $type): array => ['value' => $type, 'label' => Pricing::seatLabel($type)],
                array_keys(Pricing::SEAT_LABELS)
            ),
            'seat_layout' => Pricing::seatLayout(),
            'promotions' => $promotions,
            'theaters' => $theaters,
        ]);
    }

    public function pricingStore(): void
    {
        $input = Response::body();
        $ruleType = trim((string) ($input['rule_type'] ?? ''));
        $v = (new Validator(['rule_type' => $ruleType, 'amount' => $input['amount'] ?? null]))
            ->required('rule_type', 'loại quy tắc')
            ->required('amount', 'giá trị');
        if ($ruleType !== '' && mb_strlen($ruleType) > 60) {
            $v->add('rule_type', 'Loại quy tắc tối đa 60 ký tự.');
        }
        if (!is_numeric($input['amount'] ?? null) || (float) $input['amount'] < 0) {
            $v->add('amount', 'Giá trị phải là số không âm.');
        }
        $seatLabels = $this->seatLabels($input['seat_labels'] ?? [], $v);
        [$theaterId, $roomId] = $this->scope($input['theater_id'] ?? null, $input['room_id'] ?? null, $v);
        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại quy tắc giá.', 422, $v->errors());
            return;
        }
        db()->prepare(
            'INSERT INTO pricing_rules (rule_type, seat_type, adjustment_type, amount, start_time, end_time, format, seat_labels, theater_id, room_id, is_active)
             VALUES (?, NULL, ?, ?, NULL, NULL, ?, ?, ?, ?, 1)'
        )->execute([
            $ruleType,
            'fixed',
            (float) $input['amount'],
            ($input['format'] ?? '') ?: null,
            $seatLabels === [] ? null : implode(',', $seatLabels),
            $theaterId,
            $roomId,
        ]);
        Response::json(['ok' => true, 'message' => 'Đã thêm quy tắc giá.'], 201);
    }

    public function pricingUpdate(array $params): void
    {
        $input = Response::body();
        $id = (int) ($params['id'] ?? 0);
        $fields = [];
        $values = [];
        foreach (['amount', 'adjustment_type', 'start_time', 'end_time', 'seat_type', 'format', 'rule_type'] as $field) {
            if (array_key_exists($field, $input)) {
                $fields[] = "$field = ?";
                $values[] = $input[$field] === '' ? null : $input[$field];
            }
        }
        if (array_key_exists('seat_labels', $input)) {
            $seatValidator = new Validator([]);
            $labels = $this->seatLabels($input['seat_labels'], $seatValidator);
            if ($seatValidator->fails()) {
                Response::error('Vị trí ghế không hợp lệ.', 422, $seatValidator->errors());
                return;
            }
            $fields[] = 'seat_labels = ?';
            $values[] = $labels === [] ? null : implode(',', $labels);
        }
        if (array_key_exists('is_active', $input)) {
            $fields[] = 'is_active = ?';
            $values[] = $input['is_active'] ? 1 : 0;
        }
        if (array_key_exists('theater_id', $input) || array_key_exists('room_id', $input)) {
            $stmt = db()->prepare('SELECT theater_id, room_id FROM pricing_rules WHERE id = ?');
            $stmt->execute([$id]);
            $current = $stmt->fetch(\PDO::FETCH_ASSOC) ?: [];
            $theaterInput = array_key_exists('theater_id', $input) ? $input['theater_id'] : ($current['theater_id'] ?? null);
            $roomInput = array_key_exists('room_id', $input) ? $input['room_id'] : ($current['room_id'] ?? null);
            $scopeValidator = new Validator([]);
            [$theaterId, $roomId] = $this->scope($theaterInput, $roomInput, $scopeValidator);
            if ($scopeValidator->fails()) {
                Response::error('Phạm vi áp dụng không hợp lệ.', 422, $scopeValidator->errors());
                return;
            }
            $fields[] = 'theater_id = ?';
            $fields[] = 'room_id = ?';
            $values[] = $theaterId;
            $values[] = $roomId;
        }
        if ($fields === []) {
            Response::error('Không có thay đổi nào.', 422);
            return;
        }
        $values[] = $id;
        db()->prepare('UPDATE pricing_rules SET ' . implode(', ', $fields) . ' WHERE id = ?')->execute($values);
        Response::ok(['message' => 'Đã cập nhật bảng giá.']);
    }

    public function pricingDelete(array $params): void
    {
        db()->prepare('DELETE FROM pricing_rules WHERE id = ?')->execute([(int) ($params['id'] ?? 0)]);
        Response::ok(['message' => 'Đã xoá quy tắc giá.']);
    }

    /** Danh sách rạp/phòng kèm sơ đồ ghế của phòng được chọn (GET ?room_id=). */
    public function seats(): void
    {
        $theaters = Theater::all();
        foreach ($theaters as &$theater) {
            $theater['rooms'] = Theater::rooms((int) $theater['id']);
        }
        unset($theater);

        $roomId = (int) ($_GET['room_id'] ?? 0);
        $room = $roomId > 0 ? Theater::room($roomId) : null;
        if (!$room) {
            foreach ($theaters as $theater) {
                if (!empty($theater['rooms'])) {
                    $roomId = (int) $theater['rooms'][0]['id'];
                    $room = Theater::room($roomId);
                    break;
                }
            }
        }

        if (!$room) {
            Response::ok([
                'theaters' => $theaters,
                'theater_id' => null,
                'room_id' => null,
                'room' => null,
                'seat_layout' => [],
                'stats' => ['total' => 0, 'active' => 0, 'off' => 0],
            ]);
            return;
        }

        $layout = Pricing::seatLayout((int) $room['id']);
        Response::ok([
            'theaters' => $theaters,
            'theater_id' => (int) $room['theater_id'],
            'room_id' => (int) $room['id'],
            'room' => $room,
            'seat_layout' => $layout,
            'stats' => $this->seatStats($layout),
        ]);
    }

    /** Bật/tắt hoạt động của cả hàng ghế (row) hoặc một ghế cụ thể (label) trong một phòng. */
    public function seatToggle(): void
    {
        $input = Response::body();
        $active = !empty($input['is_active']) ? 1 : 0;
        $row = strtoupper(trim((string) ($input['row'] ?? '')));
        $label = strtoupper(trim((string) ($input['label'] ?? '')));
        $roomId = (int) ($input['room_id'] ?? 0);

        $room = $roomId > 0 ? Theater::room($roomId) : null;
        if (!$room) {
            Response::error('Vui lòng chọn phòng chiếu cần áp dụng.', 422, ['room_id' => 'Phòng chiếu không hợp lệ.']);
            return;
        }

        if ($row !== '') {
            if (!preg_match('/^[A-Z]$/', $row)) {
                Response::error('Hàng ghế không hợp lệ.', 422, ['row' => 'Hàng ghế không hợp lệ.']);
                return;
            }
            db()->prepare('UPDATE seats SET is_active = ? WHERE room_id = ? AND seat_row = ?')->execute([$active, $roomId, $row]);
            $message = ($active ? 'Đã bật' : 'Đã tắt') . ' hoạt động hàng ghế ' . $row . ' của phòng ' . $room['name'] . '.';
        } elseif ($label !== '' && preg_match('/^([A-Z])(\d{1,2})$/', $label, $m)) {
            db()->prepare('UPDATE seats SET is_active = ? WHERE room_id = ? AND seat_row = ? AND seat_number = ?')
                ->execute([$active, $roomId, $m[1], (int) $m[2]]);
            $message = ($active ? 'Đã bật' : 'Đã tắt') . ' hoạt động ghế ' . $label . ' của phòng ' . $room['name'] . '.';
        } else {
            Response::error('Vui lòng chọn hàng ghế hoặc ghế cần thay đổi.', 422);
            return;
        }

        $layout = Pricing::seatLayout($roomId);
        Response::ok(['message' => $message, 'room_id' => $roomId, 'seat_layout' => $layout, 'stats' => $this->seatStats($layout)]);
    }

    /** @param array<int, array<string, mixed>> $layout */
    private function seatStats(array $layout): array
    {
        $total = 0;
        $active = 0;
        foreach ($layout as $row) {
            foreach ($row['seats'] as $seat) {
                $total++;
                if ($seat['is_active']) {
                    $active++;
                }
            }
        }
        return ['total' => $total, 'active' => $active, 'off' => $total - $active];
    }

    /** Chuẩn hoá phạm vi rạp/phòng (null = tất cả). Phòng luôn kéo theo rạp của nó. @return array{0: int|null, 1: int|null} */
    private function scope(mixed $theaterInput, mixed $roomInput, Validator $v): array
    {
        $theaterId = (int) ($theaterInput ?? 0);
        $roomId = (int) ($roomInput ?? 0);
        $theaterId = $theaterId > 0 ? $theaterId : null;
        $roomId = $roomId > 0 ? $roomId : null;

        if ($roomId !== null) {
            $stmt = db()->prepare('SELECT theater_id FROM rooms WHERE id = ?');
            $stmt->execute([$roomId]);
            $roomTheater = $stmt->fetchColumn();
            if ($roomTheater === false) {
                $v->add('room_id', 'Phòng chiếu không hợp lệ.');
                return [null, null];
            }
            if ($theaterId !== null && $theaterId !== (int) $roomTheater) {
                $v->add('room_id', 'Phòng chiếu không thuộc rạp đã chọn.');
                return [null, null];
            }
            $theaterId = (int) $roomTheater;
        }

        if ($theaterId !== null) {
            $stmt = db()->prepare('SELECT COUNT(*) FROM theaters WHERE id = ?');
            $stmt->execute([$theaterId]);
            if ((int) $stmt->fetchColumn() === 0) {
                $v->add('theater_id', 'Rạp không hợp lệ.');
                return [null, null];
            }
        }

        return [$theaterId, $roomId];
    }

    /** Chuẩn hoá danh sách nhãn ghế admin tích chọn. @return array<int, string> */
    private function seatLabels(mixed $input, Validator $v): array
    {
        if ($input === null || $input === '') {
            return [];
        }
        if (!is_array($input)) {
            $v->add('seat_labels', 'Vị trí ghế không hợp lệ.');
            return [];
        }
        $labels = [];
        foreach ($input as $label) {
            $label = strtoupper(trim((string) $label));
            if ($label === '') {
                continue;
            }
            if (!preg_match('/^[A-Z]\d{1,2}$/', $label)) {
                $v->add('seat_labels', 'Vị trí ghế không hợp lệ: ' . $label . '.');
                return [];
            }
            $labels[$label] = $label;
        }
        $labels = array_values($labels);
        sort($labels, SORT_NATURAL);
        return $labels;
    }

    public function promotionStore(): void
    {
        $input = Response::body();
        $code = strtoupper(trim((string) ($input['code'] ?? '')));
        $discountType = in_array($input['discount_type'] ?? '', ['percent', 'fixed'], true)
            ? (string) $input['discount_type']
            : 'percent';
        $v = new Validator(['code' => $code, 'amount' => $input['amount'] ?? null]);
        $v->required('code', 'mã khuyến mãi')->required('amount', 'giá trị giảm');
        if ($code !== '' && !preg_match('/^[A-Z0-9_-]{3,30}$/', $code)) {
            $v->add('code', 'Mã chỉ gồm chữ, số, gạch ngang/gạch dưới, từ 3 đến 30 ký tự.');
        }
        $amount = (float) ($input['amount'] ?? 0);
        if (!is_numeric($input['amount'] ?? null) || $amount <= 0) {
            $v->add('amount', 'Giá trị giảm phải lớn hơn 0.');
        } elseif ($discountType === 'percent' && $amount > 100) {
            $v->add('amount', 'Phần trăm giảm tối đa 100%.');
        }
        $minAmount = $input['min_amount'] ?? 0;
        if (!is_numeric($minAmount) || (float) $minAmount < 0) {
            $v->add('min_amount', 'Đơn tối thiểu phải là số không âm.');
        }
        $image = $this->promotionImage($input['image'] ?? null, $v);
        [$theaterId, $roomId] = $this->scope($input['theater_id'] ?? null, $input['room_id'] ?? null, $v);
        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại mã khuyến mãi.', 422, $v->errors());
            return;
        }
        $stmt = db()->prepare('SELECT COUNT(*) FROM promotions WHERE UPPER(code) = ?');
        $stmt->execute([$code]);
        if ((int) $stmt->fetchColumn() > 0) {
            Response::error('Mã khuyến mãi đã tồn tại.', 422, ['code' => 'Mã khuyến mãi đã tồn tại.']);
            return;
        }
        db()->prepare(
            'INSERT INTO promotions (code, description, discount_type, amount, min_amount, image, theater_id, room_id, is_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)'
        )->execute([
            $code,
            trim((string) ($input['description'] ?? '')) ?: null,
            $discountType,
            $amount,
            (float) $minAmount,
            $image,
            $theaterId,
            $roomId,
        ]);
        Response::json(['ok' => true, 'message' => 'Đã thêm mã khuyến mãi.'], 201);
    }

    public function promotionUpdate(array $params): void
    {
        $id = (int) ($params['id'] ?? 0);
        $stmt = db()->prepare('SELECT * FROM promotions WHERE id = ?');
        $stmt->execute([$id]);
        $current = $stmt->fetch(\PDO::FETCH_ASSOC);
        if (!$current) {
            Response::error('Không tìm thấy mã khuyến mãi.', 404);
            return;
        }

        $input = Response::body();
        $code = strtoupper(trim((string) ($input['code'] ?? $current['code'])));
        $discountType = in_array($input['discount_type'] ?? $current['discount_type'], ['percent', 'fixed'], true)
            ? (string) ($input['discount_type'] ?? $current['discount_type'])
            : 'percent';
        $v = new Validator(['code' => $code, 'amount' => $input['amount'] ?? $current['amount']]);
        $v->required('code', 'mã khuyến mãi')->required('amount', 'giá trị giảm');
        if ($code !== '' && !preg_match('/^[A-Z0-9_-]{3,30}$/', $code)) {
            $v->add('code', 'Mã chỉ gồm chữ, số, gạch ngang/gạch dưới, từ 3 đến 30 ký tự.');
        }
        $amount = (float) ($input['amount'] ?? $current['amount']);
        if (!is_numeric($input['amount'] ?? $current['amount']) || $amount <= 0) {
            $v->add('amount', 'Giá trị giảm phải lớn hơn 0.');
        } elseif ($discountType === 'percent' && $amount > 100) {
            $v->add('amount', 'Phần trăm giảm tối đa 100%.');
        }
        $minAmount = $input['min_amount'] ?? $current['min_amount'];
        if (!is_numeric($minAmount) || (float) $minAmount < 0) {
            $v->add('min_amount', 'Đơn tối thiểu phải là số không âm.');
        }
        $image = array_key_exists('image', $input) ? $this->promotionImage($input['image'], $v) : ($current['image'] ?? null);
        $updateScope = array_key_exists('theater_id', $input) || array_key_exists('room_id', $input);
        $theaterId = $current['theater_id'] !== null ? (int) $current['theater_id'] : null;
        $roomId = $current['room_id'] !== null ? (int) $current['room_id'] : null;
        if ($updateScope) {
            $theaterInput = array_key_exists('theater_id', $input) ? $input['theater_id'] : $current['theater_id'];
            $roomInput = array_key_exists('room_id', $input) ? $input['room_id'] : $current['room_id'];
            [$theaterId, $roomId] = $this->scope($theaterInput, $roomInput, $v);
        }
        if ($v->fails()) {
            Response::error('Vui lòng kiểm tra lại mã khuyến mãi.', 422, $v->errors());
            return;
        }
        $stmt = db()->prepare('SELECT COUNT(*) FROM promotions WHERE UPPER(code) = ? AND id <> ?');
        $stmt->execute([$code, $id]);
        if ((int) $stmt->fetchColumn() > 0) {
            Response::error('Mã khuyến mãi đã tồn tại.', 422, ['code' => 'Mã khuyến mãi đã tồn tại.']);
            return;
        }
        $fields = ['code = ?', 'discount_type = ?', 'amount = ?', 'min_amount = ?', 'image = ?'];
        $values = [$code, $discountType, $amount, (float) $minAmount, $image];
        if ($updateScope) {
            $fields[] = 'theater_id = ?';
            $fields[] = 'room_id = ?';
            $values[] = $theaterId;
            $values[] = $roomId;
        }
        if (array_key_exists('description', $input)) {
            $fields[] = 'description = ?';
            $values[] = trim((string) $input['description']) ?: null;
        }
        if (array_key_exists('is_active', $input)) {
            $fields[] = 'is_active = ?';
            $values[] = $input['is_active'] ? 1 : 0;
        }
        $values[] = $id;
        db()->prepare('UPDATE promotions SET ' . implode(', ', $fields) . ' WHERE id = ?')->execute($values);
        Response::ok(['message' => 'Đã cập nhật mã khuyến mãi.']);
    }

    public function promotionDelete(array $params): void
    {
        db()->prepare('DELETE FROM promotions WHERE id = ?')->execute([(int) ($params['id'] ?? 0)]);
        Response::ok(['message' => 'Đã xoá mã khuyến mãi.']);
    }

    /** Ảnh khuyến mãi do admin tải lên, lưu dạng data URL (tối đa ~2 MB). */
    private function promotionImage(mixed $input, Validator $v): ?string
    {
        if ($input === null || $input === '') {
            return null;
        }
        if (!is_string($input) || !preg_match('#^data:image/(png|jpe?g|webp|gif);base64,#i', $input)) {
            $v->add('image', 'Ảnh khuyến mãi không hợp lệ.');
            return null;
        }
        if (strlen($input) > 3000000) {
            $v->add('image', 'Ảnh khuyến mãi tối đa 2 MB.');
            return null;
        }
        return $input;
    }
}
