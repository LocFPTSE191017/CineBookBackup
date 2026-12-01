/* =====================================================================
   CineBook – Schema MySQL 8 (Railway / MySQL 8.0+)
   Chạy: php backend/bin/migrate.php
   Toàn bộ câu lệnh đều IF NOT EXISTS nên chạy lại nhiều lần vẫn an toàn.
   ===================================================================== */

/* 1. Người dùng ------------------------------------------------------- */
CREATE TABLE IF NOT EXISTS users (
    id                        INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name                      VARCHAR(100) NOT NULL,
    email                     VARCHAR(150) NOT NULL,
    phone                     VARCHAR(20)  NULL,
    `password`                VARCHAR(255) NOT NULL,
    `role`                    VARCHAR(20)  NOT NULL DEFAULT 'USER',
    `status`                  VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    remember_token            VARCHAR(128) NULL,
    remember_token_expires_at DATETIME     NULL,
    last_login_at             DATETIME     NULL,
    comment_banned            TINYINT(1)   NOT NULL DEFAULT 0,
    created_at                DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at                DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email),
    KEY ix_users_role_status (`role`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

/* 2. Thể loại -------------------------------------------------------- */
CREATE TABLE IF NOT EXISTS genres (
    id   INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(60) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_genres_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

/* 3. Phim ------------------------------------------------------------ */
CREATE TABLE IF NOT EXISTS movies (
    id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
    title          VARCHAR(200) NOT NULL,
    description    TEXT         NULL,
    director       VARCHAR(150) NULL,
    actors         VARCHAR(500) NULL,
    duration       INT          NOT NULL,
    language       VARCHAR(50)  NOT NULL DEFAULT 'Tiếng Việt',
    `status`       VARCHAR(20)  NOT NULL DEFAULT 'coming_soon',
    age_rating     VARCHAR(10)  NULL,
    poster         MEDIUMTEXT   NULL,
    trailer_url    TEXT         NULL,
    release_date   DATE         NULL,
    price_standard DECIMAL(12,0) NULL,
    price_vip      DECIMAL(12,0) NULL,
    price_couple   DECIMAL(12,0) NULL,
    created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY ix_movies_status (`status`),
    KEY ix_movies_release (release_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS movie_genre (
    movie_id INT UNSIGNED NOT NULL,
    genre_id INT UNSIGNED NOT NULL,
    PRIMARY KEY (movie_id, genre_id),
    KEY ix_movie_genre_genre (genre_id),
    CONSTRAINT fk_movie_genre_movie FOREIGN KEY (movie_id) REFERENCES movies (id) ON DELETE CASCADE,
    CONSTRAINT fk_movie_genre_genre FOREIGN KEY (genre_id) REFERENCES genres (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

/* 4. Rạp / phòng / ghế ---------------------------------------------- */
CREATE TABLE IF NOT EXISTS theaters (
    id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name       VARCHAR(150) NOT NULL,
    address    VARCHAR(255) NOT NULL,
    city       VARCHAR(100) NOT NULL,
    phone      VARCHAR(20)  NULL,
    `status`   VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY ix_theaters_city (city)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rooms (
    id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
    theater_id INT UNSIGNED NOT NULL,
    name       VARCHAR(100) NOT NULL,
    capacity   INT          NOT NULL DEFAULT 0,
    `format`   VARCHAR(20)  NULL,
    `status`   VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    PRIMARY KEY (id),
    UNIQUE KEY uq_rooms_theater_name (theater_id, name),
    CONSTRAINT fk_rooms_theater FOREIGN KEY (theater_id) REFERENCES theaters (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS seats (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    room_id     INT UNSIGNED NOT NULL,
    seat_row    VARCHAR(2)   NOT NULL,
    seat_number INT          NOT NULL,
    seat_type   VARCHAR(20)  NOT NULL DEFAULT 'standard',
    is_active   TINYINT(1)   NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_seats_room_position (room_id, seat_row, seat_number),
    CONSTRAINT fk_seats_room FOREIGN KEY (room_id) REFERENCES rooms (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS movie_theaters (
    movie_id   INT UNSIGNED NOT NULL,
    theater_id INT UNSIGNED NOT NULL,
    PRIMARY KEY (movie_id, theater_id),
    KEY ix_movie_theaters_theater (theater_id),
    CONSTRAINT fk_movie_theaters_movie FOREIGN KEY (movie_id) REFERENCES movies (id) ON DELETE CASCADE,
    CONSTRAINT fk_movie_theaters_theater FOREIGN KEY (theater_id) REFERENCES theaters (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

/* 5. Suất chiếu ------------------------------------------------------- */
CREATE TABLE IF NOT EXISTS showtimes (
    id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
    movie_id   INT UNSIGNED NOT NULL,
    room_id    INT UNSIGNED NOT NULL,
    start_time DATETIME     NOT NULL,
    end_time   DATETIME     NOT NULL,
    `format`   VARCHAR(20)  NOT NULL DEFAULT '2D',
    `status`   VARCHAR(20)  NOT NULL DEFAULT 'scheduled',
    created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY ix_showtimes_movie_start (movie_id, start_time),
    KEY ix_showtimes_room_start (room_id, start_time),
    CONSTRAINT fk_showtimes_movie FOREIGN KEY (movie_id) REFERENCES movies (id),
    CONSTRAINT fk_showtimes_room FOREIGN KEY (room_id) REFERENCES rooms (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

/* 6. Đơn đặt vé ------------------------------------------------------- */
CREATE TABLE IF NOT EXISTS bookings (
    id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id         INT UNSIGNED NOT NULL,
    showtime_id     INT UNSIGNED NOT NULL,
    booking_code    VARCHAR(20)  NOT NULL,
    total_amount    DECIMAL(12,2) NOT NULL DEFAULT 0,
    discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    promo_code      VARCHAR(30)  NULL,
    `status`        VARCHAR(20)  NOT NULL DEFAULT 'pending',
    contact_name    VARCHAR(100) NULL,
    contact_email   VARCHAR(150) NULL,
    contact_phone   VARCHAR(20)  NULL,
    created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    paid_at         DATETIME     NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_bookings_code (booking_code),
    KEY ix_bookings_user (user_id, created_at),
    KEY ix_bookings_showtime (showtime_id),
    KEY ix_bookings_paid (paid_at),
    CONSTRAINT fk_bookings_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_bookings_showtime FOREIGN KEY (showtime_id) REFERENCES showtimes (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

/* 7. Trạng thái ghế theo suất chiếu ---------------------------------- */
CREATE TABLE IF NOT EXISTS showtime_seats (
    id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
    showtime_id     INT UNSIGNED NOT NULL,
    seat_id         INT UNSIGNED NOT NULL,
    `status`        VARCHAR(20)  NOT NULL DEFAULT 'available',
    held_by_user_id INT UNSIGNED NULL,
    hold_expires_at DATETIME     NULL,
    booking_id      INT UNSIGNED NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_showtime_seats (showtime_id, seat_id),
    KEY ix_sts_status (showtime_id, `status`),
    KEY ix_sts_booking (booking_id),
    CONSTRAINT fk_sts_showtime FOREIGN KEY (showtime_id) REFERENCES showtimes (id) ON DELETE CASCADE,
    CONSTRAINT fk_sts_seat FOREIGN KEY (seat_id) REFERENCES seats (id) ON DELETE CASCADE,
    CONSTRAINT fk_sts_user FOREIGN KEY (held_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_sts_booking FOREIGN KEY (booking_id) REFERENCES bookings (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

/* 8. Chi tiết ghế của đơn -------------------------------------------- */
CREATE TABLE IF NOT EXISTS booking_details (
    id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
    booking_id       INT UNSIGNED NOT NULL,
    showtime_seat_id INT UNSIGNED NOT NULL,
    seat_label       VARCHAR(10)   NOT NULL,
    seat_type        VARCHAR(20)   NOT NULL,
    ticket_price     DECIMAL(10,2) NOT NULL,
    PRIMARY KEY (id),
    KEY ix_bd_booking (booking_id),
    CONSTRAINT fk_bd_booking FOREIGN KEY (booking_id) REFERENCES bookings (id) ON DELETE CASCADE,
    CONSTRAINT fk_bd_seat FOREIGN KEY (showtime_seat_id) REFERENCES showtime_seats (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

/* 9. Thanh toán ------------------------------------------------------- */
CREATE TABLE IF NOT EXISTS payments (
    id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
    booking_id       INT UNSIGNED NOT NULL,
    transaction_code VARCHAR(50)   NOT NULL,
    amount           DECIMAL(12,2) NOT NULL,
    payment_method   VARCHAR(50)   NOT NULL,
    payment_status   VARCHAR(20)   NOT NULL DEFAULT 'pending',
    paid_at          DATETIME      NULL,
    created_at       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_payments_code (transaction_code),
    KEY ix_payments_booking (booking_id),
    CONSTRAINT fk_payments_booking FOREIGN KEY (booking_id) REFERENCES bookings (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

/* 10. Đánh giá phim --------------------------------------------------- */
CREATE TABLE IF NOT EXISTS reviews (
    id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id    INT UNSIGNED NOT NULL,
    movie_id   INT UNSIGNED NOT NULL,
    rating     TINYINT UNSIGNED NOT NULL,
    comment    VARCHAR(2000) NULL,
    `status`   VARCHAR(20)  NOT NULL DEFAULT 'approved',
    created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_reviews_user_movie (user_id, movie_id),
    KEY ix_reviews_movie_status (movie_id, `status`),
    CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_reviews_movie FOREIGN KEY (movie_id) REFERENCES movies (id) ON DELETE CASCADE,
    CONSTRAINT ck_reviews_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

/* 11. Thông báo ------------------------------------------------------- */
CREATE TABLE IF NOT EXISTS notifications (
    id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id    INT UNSIGNED NOT NULL,
    type       VARCHAR(50)   NOT NULL,
    title      VARCHAR(150)  NOT NULL,
    message    VARCHAR(1000) NOT NULL,
    link       VARCHAR(255)  NULL,
    read_at    DATETIME      NULL,
    created_at DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY ix_notifications_user (user_id, read_at),
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

/* 12. Bảng giá vé ----------------------------------------------------- */
CREATE TABLE IF NOT EXISTS pricing_rules (
    id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
    rule_type       VARCHAR(60)   NOT NULL,
    seat_type       VARCHAR(20)   NULL,
    adjustment_type VARCHAR(10)   NOT NULL DEFAULT 'fixed',
    amount          DECIMAL(10,2) NOT NULL,
    start_time      TIME          NULL,
    end_time        TIME          NULL,
    `format`        VARCHAR(20)   NULL,
    seat_labels     VARCHAR(1000) NULL,
    theater_id      INT UNSIGNED  NULL,
    room_id         INT UNSIGNED  NULL,
    is_active       TINYINT(1)    NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    KEY ix_pricing_scope (theater_id, room_id),
    CONSTRAINT ck_pricing_amount CHECK (amount >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

/* 13. Khuyến mãi ------------------------------------------------------ */
CREATE TABLE IF NOT EXISTS promotions (
    id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
    code          VARCHAR(30)   NOT NULL,
    description   VARCHAR(255)  NULL,
    discount_type VARCHAR(10)   NOT NULL DEFAULT 'percent',
    amount        DECIMAL(10,2) NOT NULL,
    max_discount  DECIMAL(10,2) NULL,
    min_amount    DECIMAL(12,2) NOT NULL DEFAULT 0,
    before_time   TIME          NULL,
    starts_at     DATETIME      NULL,
    ends_at       DATETIME      NULL,
    image         MEDIUMTEXT    NULL,
    theater_id    INT UNSIGNED  NULL,
    room_id       INT UNSIGNED  NULL,
    is_active     TINYINT(1)    NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_promotions_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

/* 14. Mã OTP đặt lại mật khẩu ---------------------------------------- */
CREATE TABLE IF NOT EXISTS password_resets (
    id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
    email      VARCHAR(150) NOT NULL,
    code_hash  VARCHAR(255) NOT NULL,
    attempts   INT          NOT NULL DEFAULT 0,
    expires_at DATETIME     NOT NULL,
    used_at    DATETIME     NULL,
    created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY ix_password_resets_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
