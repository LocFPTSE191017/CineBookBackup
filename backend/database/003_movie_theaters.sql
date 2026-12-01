/* =====================================================================
   CineBook – Migration 003: giá vé riêng của phim + phim chiếu ở rạp nào
   Chạy trên SQL Server 2019 (database CineBookDB)
   Cách chạy: php backend/bin/migrate.php
   ===================================================================== */

/* 1. Giá vé riêng theo hạng ghế của từng phim (NULL = dùng bảng giá chung) */
IF COL_LENGTH('dbo.movies', 'price_standard') IS NULL
    ALTER TABLE dbo.movies ADD price_standard decimal(12,0) NULL;

IF COL_LENGTH('dbo.movies', 'price_vip') IS NULL
    ALTER TABLE dbo.movies ADD price_vip decimal(12,0) NULL;

IF COL_LENGTH('dbo.movies', 'price_couple') IS NULL
    ALTER TABLE dbo.movies ADD price_couple decimal(12,0) NULL;

/* 2. Phim <-> rạp (N-N): đánh dấu phim đang được chiếu ở rạp nào */
IF OBJECT_ID('dbo.movie_theaters', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.movie_theaters (
        movie_id   int NOT NULL,
        theater_id int NOT NULL,
        CONSTRAINT PK_movie_theaters PRIMARY KEY (movie_id, theater_id),
        CONSTRAINT FK_movie_theaters_movie FOREIGN KEY (movie_id) REFERENCES dbo.movies (id),
        CONSTRAINT FK_movie_theaters_theater FOREIGN KEY (theater_id) REFERENCES dbo.theaters (id)
    );
END;

/* 3. Khởi tạo gán phim – rạp từ lịch chiếu hiện có */
IF NOT EXISTS (SELECT 1 FROM dbo.movie_theaters)
BEGIN
    INSERT INTO dbo.movie_theaters (movie_id, theater_id)
    SELECT DISTINCT st.movie_id, r.theater_id
    FROM dbo.showtimes st
    JOIN dbo.rooms r ON r.id = st.room_id;
END;

/* 4. Đổi trạng thái "Tạm dừng" cũ sang "Bảo trì" cho thống nhất */
UPDATE dbo.theaters SET [status] = 'MAINTENANCE' WHERE [status] = 'PAUSED';
GO
