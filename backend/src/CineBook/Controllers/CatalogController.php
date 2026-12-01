<?php

declare(strict_types=1);

namespace CineBook\Controllers;

use CineBook\Core\Auth;
use CineBook\Models\Movie;
use CineBook\Models\Pricing;
use CineBook\Models\Promotion;
use CineBook\Models\Review;
use CineBook\Models\Showtime;
use CineBook\Models\Theater;
use CineBook\Models\User;
use CineBook\Support\Response;

final class CatalogController
{
    public function home(): void
    {
        $now = Movie::all(['status' => 'now_showing']);
        $soon = Movie::all(['status' => 'coming_soon']);
        $imax = Movie::all(['status' => 'now_showing', 'format' => 'IMAX']);
        $theaters = Theater::all();

        Response::ok([
            'hero' => $now[0] ?? null,
            'now_showing' => array_slice($now, 0, 8),
            'coming_soon' => array_slice($soon, 0, 8),
            'imax' => array_slice($imax, 0, 8),
            'theaters' => array_slice($theaters, 0, 3),
            'promotions' => Promotion::active(),
        ]);
    }

    public function movies(): void
    {
        $filters = [
            'q' => $_GET['q'] ?? '',
            'status' => $_GET['status'] ?? '',
            'genre' => $_GET['genre'] ?? '',
            'language' => $_GET['language'] ?? '',
            'format' => $_GET['format'] ?? '',
            'sort' => $_GET['sort'] ?? '',
        ];
        $movies = Movie::all($filters);

        Response::ok([
            'movies' => $movies,
            'genres' => Movie::genres(),
            'languages' => array_values(array_unique(array_filter(array_map(
                static fn (array $m): string => (string) $m['language'],
                Movie::all()
            )))),
            'total' => count($movies),
        ]);
    }

    public function movie(array $params): void
    {
        $id = (int) ($params['id'] ?? 0);
        $movie = Movie::find($id);
        if (!$movie) {
            Response::error('Không tìm thấy phim.', 404);
            return;
        }

        $dates = Showtime::datesFor($id);
        $date = trim((string) ($_GET['date'] ?? ''));
        if ($date === '' || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            $date = $dates[0] ?? date('Y-m-d');
        }
        $city = trim((string) ($_GET['city'] ?? ''));

        $user = Auth::user();
        $movie['showtimes'] = Showtime::forMovie($id, $date, $city);
        $movie['selected_date'] = $date;
        $movie['dates'] = $dates;
        $movie['cities'] = array_values(array_unique(array_map(
            static fn (array $t): string => (string) $t['city'],
            Theater::all()
        )));
        $movie['reviews'] = Review::forMovie($id, (string) ($_GET['sort'] ?? 'newest'));
        $movie['review_summary'] = Review::summary($id);
        $movie['my_review'] = $user ? Review::mine((int) $user['id'], $id) : null;
        $movie['comment_banned'] = $user ? User::isCommentBanned((int) $user['id']) : false;
        $movie['can_review'] = $user
            ? Review::hasWatched((int) $user['id'], $id) && !$movie['comment_banned']
            : false;

        Response::ok(['movie' => $movie]);
    }

    public function showtime(array $params): void
    {
        $id = (int) ($params['id'] ?? 0);
        $user = Auth::user();
        $showtime = Showtime::find($id, $user ? (int) $user['id'] : null);
        if (!$showtime) {
            Response::error('Không tìm thấy suất chiếu.', 404);
            return;
        }
        if ($showtime['status'] === 'cancelled') {
            Response::error('Suất chiếu đã bị huỷ.', 410);
            return;
        }

        $prices = [];
        $start = new \DateTimeImmutable((string) $showtime['start_time']);
        foreach (array_keys(Pricing::SEAT_LABELS) as $type) {
            $prices[$type] = [
                'label' => Pricing::seatLabel($type),
                'price' => Pricing::priceFor($type, (string) $showtime['format'], $start, (int) $showtime['movie_id'], null, (int) $showtime['room_id']),
            ];
        }
        $showtime['prices'] = $prices;
        foreach ($showtime['seats'] as &$seatRow) {
            foreach ($seatRow['seats'] as &$seat) {
                $seat['price'] = Pricing::priceFor(
                    (string) $seat['type'],
                    (string) $showtime['format'],
                    $start,
                    (int) $showtime['movie_id'],
                    (string) $seat['label'],
                    (int) $showtime['room_id']
                );
            }
            unset($seat);
        }
        unset($seatRow);
        $showtime['hold_minutes'] = 10;
        $showtime['max_seats'] = 8;

        Response::ok(['showtime' => $showtime]);
    }

    public function showtimes(): void
    {
        $movieId = (int) ($_GET['movie_id'] ?? 0);
        $date = trim((string) ($_GET['date'] ?? date('Y-m-d')));
        $city = trim((string) ($_GET['city'] ?? ''));
        if ($movieId <= 0) {
            Response::error('Thiếu mã phim.', 422);
            return;
        }
        Response::ok([
            'date' => $date,
            'theaters' => Showtime::forMovie($movieId, $date, $city),
        ]);
    }

    public function theaters(): void
    {
        Response::ok(['theaters' => Theater::all(trim((string) ($_GET['city'] ?? '')))]);
    }

    public function genres(): void
    {
        Response::ok(['genres' => Movie::genres(), 'promotions' => Promotion::active()]);
    }
}
