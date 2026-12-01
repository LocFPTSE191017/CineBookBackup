/* =====================================================================
   CineBook – Migration 008: đánh giá không cần duyệt + cấm bình luận
   - users.comment_banned = 1: người dùng không được gửi đánh giá mới.
   - Đánh giá cũ đang "pending" chuyển hết sang "approved".
   Chạy trên SQL Server 2019 (database CineBookDB)
   Cách chạy: php backend/bin/migrate.php
   ===================================================================== */

IF COL_LENGTH('dbo.users', 'comment_banned') IS NULL
    ALTER TABLE dbo.users ADD comment_banned bit NOT NULL CONSTRAINT DF_users_comment_banned DEFAULT 0;

UPDATE dbo.reviews SET status = 'approved' WHERE status = 'pending';
GO
