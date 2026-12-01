<?php

declare(strict_types=1);

namespace CineBook\Models;

use PDO;

final class Movie
{
    public const STATUSES = ['now_showing', 'coming_soon', 'ended'];

    public static function label(string $status): string
    {
        return match ($status) {
            'now_showing' => 'Đang chiếu',
            'coming_soon' => 'Sắp chiếu',
            'ended' => 'Ngừng chiếu',
            default => $status,
        };
    }

    /** @param array<string, mixed> $filters */
    public static function all(array $filters = []): array
    {
        $where = [];
        $params = [];

        $q = trim((string) ($filters['q'] ?? ''));
        if ($q !== '') {
            $where[] = '(m.title LIKE ? OR m.director LIKE ? OR m.actors LIKE ?)';
            $like = '%' . $q . '%';
            array_push($params, $like, $like, $like);
        }
        $status = trim((string) ($filters['status'] ?? ''));
        if ($status !== '' && in_array($status, self::STATUSES, true)) {
            $where[] = 'm.status = ?';
            $params[] = $status;
        }
        $genre = trim((string) ($filters['genre'] ?? ''));
        if ($genre !== '') {
            $where[] = 'EXISTS (SELECT 1 FROM movie_genre mg JOIN genres g ON g.id = mg.genre_id WHERE mg.movie_id = m.id AND g.name = ?)';
            $params[] = $genre;
        }
        $language = trim((string) ($filters['language'] ?? ''));
        if ($language !== '') {
            $where[] = 'm.language = ?';
            $params[] = $language;
        }
        $format = strtoupper(trim((string) ($filters['format'] ?? '')));
        if ($format !== '') {
            $where[] = 'EXISTS (SELECT 1 FROM showtimes st WHERE st.movie_id = m.id AND st.format = ?)';
            $params[] = $format;
        }

        $sql = "SELECT m.id, m.title, m.description, m.director, m.actors, m.duration, m.language, m.status,
                       m.age_rating, m.poster, m.trailer_url, m.release_date,
                       (SELECT AVG(CAST(r.rating AS decimal(4,2))) FROM reviews r WHERE r.movie_id = m.id AND r.status = 'approved') AS rating_avg,
                       (SELECT COUNT(*) FROM reviews r WHERE r.movie_id = m.id AND r.status = 'approved') AS rating_count
                FROM movies m";
        if ($where !== []) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sort = (string) ($filters['sort'] ?? '');
        $sql .= match ($sort) {
            'rating' => ' ORDER BY rating_avg DESC, rating_count DESC',
            'newest' => ' ORDER BY m.release_date DESC, m.id DESC',
            default => " ORDER BY CASE m.status WHEN 'now_showing' THEN 0 WHEN 'coming_soon' THEN 1 ELSE 2 END, m.release_date DESC, m.id",
        };

        $stmt = db()->prepare($sql);
        $stmt->execute($params);
        $movies = self::attachGenres($stmt->fetchAll(PDO::FETCH_ASSOC));
        return array_map([self::class, 'present'], $movies);
    }

    public static function find(int $id): ?array
    {
        $stmt = db()->prepare("SELECT m.*,
                (SELECT AVG(CAST(r.rating AS decimal(4,2))) FROM reviews r WHERE r.movie_id = m.id AND r.status = 'approved') AS rating_avg,
                (SELECT COUNT(*) FROM reviews r WHERE r.movie_id = m.id AND r.status = 'approved') AS rating_count
            FROM movies m WHERE m.id = ?");
        $stmt->execute([$id]);
        $movie = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$movie) {
            return null;
        }
        $movie = self::attachGenres([$movie])[0];
        return self::present($movie);
    }

    /** @return array<int, int> */
    public static function theaterIds(int $movieId): array
    {
        $stmt = db()->prepare('SELECT theater_id FROM movie_theaters WHERE movie_id = ? ORDER BY theater_id');
        $stmt->execute([$movieId]);
        return array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN));
    }

    /** @param array<int, mixed> $theaterIds */
    public static function syncTheaters(int $movieId, array $theaterIds): void
    {
        db()->prepare('DELETE FROM movie_theaters WHERE movie_id = ?')->execute([$movieId]);
        $stmt = db()->prepare('INSERT INTO movie_theaters (movie_id, theater_id) VALUES (?, ?)');
        foreach (array_unique(array_map('intval', $theaterIds)) as $theaterId) {
            if ($theaterId > 0) {
                $stmt->execute([$movieId, $theaterId]);
            }
        }
    }

    public static function genresFor(int $movieId): array
    {
        $stmt = db()->prepare('SELECT g.id, g.name FROM movie_genre mg JOIN genres g ON g.id = mg.genre_id WHERE mg.movie_id = ? ORDER BY g.name');
        $stmt->execute([$movieId]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /** @param array<int, array<string, mixed>> $movies */
    private static function attachGenres(array $movies): array
    {
        if ($movies === []) {
            return [];
        }
        $ids = array_map(static fn (array $m): int => (int) $m['id'], $movies);
        $in = implode(',', array_fill(0, count($ids), '?'));
        $stmt = db()->prepare("SELECT mg.movie_id, g.name FROM movie_genre mg JOIN genres g ON g.id = mg.genre_id WHERE mg.movie_id IN ($in)");
        $stmt->execute($ids);
        $grouped = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $grouped[(int) $row['movie_id']][] = $row['name'];
        }
        foreach ($movies as &$movie) {
            $movie['genre_names'] = $grouped[(int) $movie['id']] ?? [];
        }
        unset($movie);
        return $movies;
    }

    private static function present(array $movie): array
    {
        $movie['id'] = (int) $movie['id'];
        $movie['duration'] = (int) $movie['duration'];
        $movie['rating_avg'] = $movie['rating_avg'] !== null ? round((float) $movie['rating_avg'], 1) : null;
        $movie['rating_count'] = (int) ($movie['rating_count'] ?? 0);
        $movie['genre_names'] = $movie['genre_names'] ?? [];
        foreach (['price_standard', 'price_vip', 'price_couple'] as $key) {
            if (array_key_exists($key, $movie)) {
                $movie[$key] = $movie[$key] !== null ? (int) round((float) $movie[$key]) : null;
            }
        }
        $movie['status_label'] = self::label((string) $movie['status']);
        return $movie;
    }

    public static function genres(): array
    {
        return db()->query('SELECT id, name FROM genres ORDER BY name')->fetchAll(PDO::FETCH_ASSOC);
    }

    /** @param array<string, mixed> $data */
    public static function create(array $data): int
    {
        $stmt = db()->prepare(
            'INSERT INTO movies (title, description, director, actors, duration, language, status, age_rating, poster, trailer_url, release_date,
                                price_standard, price_vip, price_couple)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $data['title'],
            $data['description'] ?? null,
            $data['director'] ?? null,
            $data['actors'] ?? null,
            (int) $data['duration'],
            $data['language'] ?? 'Tiếng Việt',
            $data['status'] ?? 'coming_soon',
            $data['age_rating'] ?? 'P',
            $data['poster'] ?? null,
            $data['trailer_url'] ?? null,
            $data['release_date'] ?: null,
            $data['price_standard'] ?? null,
            $data['price_vip'] ?? null,
            $data['price_couple'] ?? null,
        ]);
        $id = (int) db()->lastInsertId();
        self::syncGenres($id, $data['genres'] ?? []);
        self::syncTheaters($id, $data['theaters'] ?? []);
        return $id;
    }

    /** @param array<string, mixed> $data */
    public static function update(int $id, array $data): void
    {
        $stmt = db()->prepare(
            'UPDATE movies SET title = ?, description = ?, director = ?, actors = ?, duration = ?, language = ?,
                    status = ?, age_rating = ?, poster = ?, trailer_url = ?, release_date = ?,
                    price_standard = ?, price_vip = ?, price_couple = ? WHERE id = ?'
        );
        $stmt->execute([
            $data['title'],
            $data['description'] ?? null,
            $data['director'] ?? null,
            $data['actors'] ?? null,
            (int) $data['duration'],
            $data['language'] ?? 'Tiếng Việt',
            $data['status'] ?? 'coming_soon',
            $data['age_rating'] ?? 'P',
            $data['poster'] ?? null,
            $data['trailer_url'] ?? null,
            $data['release_date'] ?: null,
            $data['price_standard'] ?? null,
            $data['price_vip'] ?? null,
            $data['price_couple'] ?? null,
            $id,
        ]);
        self::syncGenres($id, $data['genres'] ?? []);
        self::syncTheaters($id, $data['theaters'] ?? []);
    }

    /** @param array<int, mixed> $genreIds */
    public static function syncGenres(int $movieId, array $genreIds): void
    {
        db()->prepare('DELETE FROM movie_genre WHERE movie_id = ?')->execute([$movieId]);
        $stmt = db()->prepare('INSERT INTO movie_genre (movie_id, genre_id) VALUES (?, ?)');
        foreach (array_unique(array_map('intval', $genreIds)) as $genreId) {
            if ($genreId > 0) {
                $stmt->execute([$movieId, $genreId]);
            }
        }
    }

    public static function delete(int $id): void
    {
        $stmt = db()->prepare('SELECT COUNT(*) FROM showtimes WHERE movie_id = ?');
        $stmt->execute([$id]);
        if ((int) $stmt->fetchColumn() > 0) {
            db()->prepare("UPDATE movies SET status = 'ended' WHERE id = ?")->execute([$id]);
            return;
        }
        db()->prepare('DELETE FROM movie_genre WHERE movie_id = ?')->execute([$id]);
        db()->prepare('DELETE FROM reviews WHERE movie_id = ?')->execute([$id]);
        db()->prepare('DELETE FROM movies WHERE id = ?')->execute([$id]);
    }
}
