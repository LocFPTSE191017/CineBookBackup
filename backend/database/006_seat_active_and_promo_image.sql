/* =====================================================================
   CineBook – Migration 006: trạng thái hoạt động của ghế + ảnh khuyến mãi
   Chạy trên SQL Server 2019 (database CineBookDB)
   Cách chạy: php backend/bin/migrate.php
   ===================================================================== */

/* 1. Admin có thể tắt/bật từng ghế hoặc cả hàng ghế cho khách đặt vé */
IF COL_LENGTH('dbo.seats', 'is_active') IS NULL
    ALTER TABLE dbo.seats ADD is_active bit NOT NULL CONSTRAINT DF_seats_active DEFAULT (1);

/* 2. Ảnh minh hoạ cho mã khuyến mãi (lưu data URL do admin tải lên) */
IF COL_LENGTH('dbo.promotions', 'image') IS NULL
    ALTER TABLE dbo.promotions ADD image nvarchar(max) NULL;
