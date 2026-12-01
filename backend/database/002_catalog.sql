/* =====================================================================
   CineBook – Migration 002: phim, rạp, suất chiếu, đặt vé, đánh giá
   Chạy trên SQL Server 2019 (database CineBookDB)
   Cách chạy: php backend/bin/migrate.php
   ===================================================================== */

/* 1. Bổ sung phân loại độ tuổi cho phim */
IF COL_LENGTH('dbo.movies', 'age_rating') IS NULL
    ALTER TABLE dbo.movies ADD age_rating varchar(10) NULL;

/* 1b. Trạng thái rạp/phòng + định dạng phòng */
IF COL_LENGTH('dbo.theaters', 'status') IS NULL
    ALTER TABLE dbo.theaters ADD status varchar(20) NOT NULL CONSTRAINT DF_theaters_status DEFAULT ('ACTIVE');

IF COL_LENGTH('dbo.rooms', 'format') IS NULL
    ALTER TABLE dbo.rooms ADD format varchar(20) NULL;

IF COL_LENGTH('dbo.rooms', 'status') IS NULL
    ALTER TABLE dbo.rooms ADD status varchar(20) NOT NULL CONSTRAINT DF_rooms_status DEFAULT ('ACTIVE');

/* 2. Phim <-> thể loại (N-N) */
IF OBJECT_ID('dbo.movie_genre', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.movie_genre (
        movie_id int NOT NULL,
        genre_id int NOT NULL,
        CONSTRAINT PK_movie_genre PRIMARY KEY (movie_id, genre_id),
        CONSTRAINT FK_movie_genre_movie FOREIGN KEY (movie_id) REFERENCES dbo.movies (id),
        CONSTRAINT FK_movie_genre_genre FOREIGN KEY (genre_id) REFERENCES dbo.genres (id)
    );
END;

/* 3. Bảng giá vé */
IF OBJECT_ID('dbo.pricing_rules', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.pricing_rules (
        id              int IDENTITY(1,1) NOT NULL CONSTRAINT PK_pricing_rules PRIMARY KEY,
        rule_type       varchar(20)  NOT NULL,             -- base | weekend | peak | format
        seat_type       varchar(20)  NULL,                 -- NULL = mọi hạng ghế
        adjustment_type varchar(10)  NOT NULL,             -- fixed | percent
        amount          decimal(10,2) NOT NULL,
        start_time      time(0)      NULL,                 -- khung giờ áp dụng (peak)
        end_time        time(0)      NULL,
        format          varchar(20)  NULL,                 -- 2D | 3D | IMAX (rule format)
        is_active       bit          NOT NULL CONSTRAINT DF_pricing_active DEFAULT (1),
        CONSTRAINT CK_pricing_amount CHECK (amount >= 0)
    );
END;

/* 4. Mã khuyến mãi */
IF OBJECT_ID('dbo.promotions', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.promotions (
        id            int IDENTITY(1,1) NOT NULL CONSTRAINT PK_promotions PRIMARY KEY,
        code          varchar(30)   NOT NULL CONSTRAINT UQ_promotions_code UNIQUE,
        description   nvarchar(255) NULL,
        discount_type varchar(10)   NOT NULL CONSTRAINT DF_promo_type DEFAULT ('percent'),
        amount        decimal(10,2) NOT NULL,
        max_discount  decimal(10,2) NULL,
        min_amount    decimal(12,2) NOT NULL CONSTRAINT DF_promo_min DEFAULT (0),
        before_time   time(0)       NULL,
        starts_at     datetime2     NULL,
        ends_at       datetime2     NULL,
        is_active     bit           NOT NULL CONSTRAINT DF_promo_active DEFAULT (1)
    );
END;

/* 5. Suất chiếu */
IF OBJECT_ID('dbo.showtimes', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.showtimes (
        id         int IDENTITY(1,1) NOT NULL CONSTRAINT PK_showtimes PRIMARY KEY,
        movie_id   int           NOT NULL,
        room_id    int           NOT NULL,
        start_time datetime2     NOT NULL,
        end_time   datetime2     NOT NULL,
        format     varchar(20)   NOT NULL CONSTRAINT DF_showtimes_format DEFAULT ('2D'),
        status     varchar(20)   NOT NULL CONSTRAINT DF_showtimes_status DEFAULT ('scheduled'),
        created_at datetime2     NOT NULL CONSTRAINT DF_showtimes_created DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT FK_showtimes_movie FOREIGN KEY (movie_id) REFERENCES dbo.movies (id),
        CONSTRAINT FK_showtimes_room FOREIGN KEY (room_id) REFERENCES dbo.rooms (id),
        CONSTRAINT CK_showtimes_time CHECK (end_time > start_time)
    );
    CREATE INDEX IX_showtimes_movie_start ON dbo.showtimes (movie_id, start_time);
    CREATE INDEX IX_showtimes_room_start ON dbo.showtimes (room_id, start_time);
END;

/* 6. Đơn đặt vé */
IF OBJECT_ID('dbo.bookings', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.bookings (
        id              int IDENTITY(1,1) NOT NULL CONSTRAINT PK_bookings PRIMARY KEY,
        user_id         int           NOT NULL,
        showtime_id     int           NOT NULL,
        booking_code    varchar(20)   NOT NULL CONSTRAINT UQ_bookings_code UNIQUE,
        total_amount    decimal(12,2) NOT NULL CONSTRAINT DF_bookings_total DEFAULT (0),
        discount_amount decimal(12,2) NOT NULL CONSTRAINT DF_bookings_discount DEFAULT (0),
        promo_code      varchar(30)   NULL,
        status          varchar(20)   NOT NULL CONSTRAINT DF_bookings_status DEFAULT ('pending'),
        contact_name    nvarchar(100) NULL,
        contact_email   varchar(150)  NULL,
        contact_phone   varchar(20)   NULL,
        created_at      datetime2     NOT NULL CONSTRAINT DF_bookings_created DEFAULT (SYSUTCDATETIME()),
        paid_at         datetime2     NULL,
        CONSTRAINT FK_bookings_user FOREIGN KEY (user_id) REFERENCES dbo.users (id),
        CONSTRAINT FK_bookings_showtime FOREIGN KEY (showtime_id) REFERENCES dbo.showtimes (id),
        CONSTRAINT CK_bookings_total CHECK (total_amount >= 0)
    );
    CREATE INDEX IX_bookings_user ON dbo.bookings (user_id, created_at);
END;

/* 7. Trạng thái ghế theo suất chiếu */
IF OBJECT_ID('dbo.showtime_seats', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.showtime_seats (
        id             int IDENTITY(1,1) NOT NULL CONSTRAINT PK_showtime_seats PRIMARY KEY,
        showtime_id    int          NOT NULL,
        seat_id        int          NOT NULL,
        status         varchar(20)  NOT NULL CONSTRAINT DF_sts_status DEFAULT ('available'),
        held_by_user_id int         NULL,
        hold_expires_at datetime2   NULL,
        booking_id     int          NULL,
        CONSTRAINT FK_sts_showtime FOREIGN KEY (showtime_id) REFERENCES dbo.showtimes (id),
        CONSTRAINT FK_sts_seat FOREIGN KEY (seat_id) REFERENCES dbo.seats (id),
        CONSTRAINT FK_sts_user FOREIGN KEY (held_by_user_id) REFERENCES dbo.users (id),
        CONSTRAINT FK_sts_booking FOREIGN KEY (booking_id) REFERENCES dbo.bookings (id)
    );
    CREATE UNIQUE INDEX UQ_showtime_seats ON dbo.showtime_seats (showtime_id, seat_id);
    CREATE INDEX IX_sts_status ON dbo.showtime_seats (showtime_id, status);
END;

/* 8. Chi tiết ghế của đơn */
IF OBJECT_ID('dbo.booking_details', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.booking_details (
        id               int IDENTITY(1,1) NOT NULL CONSTRAINT PK_booking_details PRIMARY KEY,
        booking_id       int           NOT NULL,
        showtime_seat_id int           NOT NULL,
        seat_label       varchar(10)   NOT NULL,
        seat_type        varchar(20)   NOT NULL,
        ticket_price     decimal(10,2) NOT NULL,
        CONSTRAINT FK_bd_booking FOREIGN KEY (booking_id) REFERENCES dbo.bookings (id),
        CONSTRAINT FK_bd_seat FOREIGN KEY (showtime_seat_id) REFERENCES dbo.showtime_seats (id),
        CONSTRAINT CK_bd_price CHECK (ticket_price >= 0)
    );
END;

/* 9. Thanh toán */
IF OBJECT_ID('dbo.payments', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.payments (
        id               int IDENTITY(1,1) NOT NULL CONSTRAINT PK_payments PRIMARY KEY,
        booking_id       int           NOT NULL,
        transaction_code varchar(50)   NOT NULL CONSTRAINT UQ_payments_code UNIQUE,
        amount           decimal(12,2) NOT NULL,
        payment_method   varchar(50)   NOT NULL,
        payment_status   varchar(20)   NOT NULL CONSTRAINT DF_payments_status DEFAULT ('pending'),
        paid_at          datetime2     NULL,
        created_at       datetime2     NOT NULL CONSTRAINT DF_payments_created DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT FK_payments_booking FOREIGN KEY (booking_id) REFERENCES dbo.bookings (id)
    );
END;

/* 10. Đánh giá phim */
IF OBJECT_ID('dbo.reviews', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.reviews (
        id         int IDENTITY(1,1) NOT NULL CONSTRAINT PK_reviews PRIMARY KEY,
        user_id    int           NOT NULL,
        movie_id   int           NOT NULL,
        rating     tinyint       NOT NULL,
        comment    nvarchar(2000) NULL,
        status     varchar(20)   NOT NULL CONSTRAINT DF_reviews_status DEFAULT ('pending'),
        created_at datetime2     NOT NULL CONSTRAINT DF_reviews_created DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT FK_reviews_user FOREIGN KEY (user_id) REFERENCES dbo.users (id),
        CONSTRAINT FK_reviews_movie FOREIGN KEY (movie_id) REFERENCES dbo.movies (id),
        CONSTRAINT CK_reviews_rating CHECK (rating BETWEEN 1 AND 5)
    );
    CREATE UNIQUE INDEX UQ_reviews_user_movie ON dbo.reviews (user_id, movie_id);
    CREATE INDEX IX_reviews_movie_status ON dbo.reviews (movie_id, status);
END;

/* 11. Thông báo trong ứng dụng */
IF OBJECT_ID('dbo.notifications', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.notifications (
        id         int IDENTITY(1,1) NOT NULL CONSTRAINT PK_notifications PRIMARY KEY,
        user_id    int           NOT NULL,
        type       varchar(50)   NOT NULL,
        title      nvarchar(150) NOT NULL,
        message    nvarchar(1000) NOT NULL,
        link       varchar(255)  NULL,
        read_at    datetime2     NULL,
        created_at datetime2     NOT NULL CONSTRAINT DF_notifications_created DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT FK_notifications_user FOREIGN KEY (user_id) REFERENCES dbo.users (id)
    );
    CREATE INDEX IX_notifications_user ON dbo.notifications (user_id, read_at);
END;
GO
