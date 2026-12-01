/* =====================================================================
   CineBook – Migration 007: phạm vi rạp/phòng cho quy tắc giá và khuyến mãi
   theater_id/room_id NULL = áp dụng cho tất cả rạp / tất cả phòng.
   Chạy trên SQL Server 2019 (database CineBookDB)
   Cách chạy: php backend/bin/migrate.php
   ===================================================================== */

IF COL_LENGTH('dbo.pricing_rules', 'theater_id') IS NULL
    ALTER TABLE dbo.pricing_rules ADD theater_id int NULL;

IF COL_LENGTH('dbo.pricing_rules', 'room_id') IS NULL
    ALTER TABLE dbo.pricing_rules ADD room_id int NULL;

IF COL_LENGTH('dbo.promotions', 'theater_id') IS NULL
    ALTER TABLE dbo.promotions ADD theater_id int NULL;

IF COL_LENGTH('dbo.promotions', 'room_id') IS NULL
    ALTER TABLE dbo.promotions ADD room_id int NULL;
GO
