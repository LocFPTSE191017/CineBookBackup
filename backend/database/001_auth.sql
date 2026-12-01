/* =====================================================================
   CineBook – Migration 001: xác thực & phân quyền
   Chạy trên SQL Server 2019 (database CineBookDB)
   Cách chạy: php backend/bin/migrate.php
   ===================================================================== */

/* 1. Bổ sung cột phục vụ ghi nhớ đăng nhập + lần đăng nhập cuối */
IF COL_LENGTH('dbo.users', 'remember_token') IS NULL
    ALTER TABLE dbo.users ADD remember_token nvarchar(128) NULL;

IF COL_LENGTH('dbo.users', 'remember_token_expires_at') IS NULL
    ALTER TABLE dbo.users ADD remember_token_expires_at datetime2 NULL;

IF COL_LENGTH('dbo.users', 'last_login_at') IS NULL
    ALTER TABLE dbo.users ADD last_login_at datetime2 NULL;

/* 2. Bảng mã OTP đặt lại mật khẩu */
IF OBJECT_ID('dbo.password_resets', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.password_resets (
        id          int IDENTITY(1,1) NOT NULL CONSTRAINT PK_password_resets PRIMARY KEY,
        email       varchar(150)  NOT NULL,
        code_hash   varchar(255)  NOT NULL,
        attempts    int           NOT NULL CONSTRAINT DF_password_resets_attempts DEFAULT (0),
        expires_at  datetime2     NOT NULL,
        used_at     datetime2     NULL,
        created_at  datetime2     NOT NULL CONSTRAINT DF_password_resets_created DEFAULT (sysutcdatetime())
    );

    CREATE INDEX IX_password_resets_email ON dbo.password_resets (email);
END;

/* 3. Ghi chú: cột role/status đã có CHECK constraint sẵn trong schema gốc
   (role: USER/ADMIN, status: ACTIVE/INACTIVE) nên migration không tạo lại. */

/* 4. Index hỗ trợ tra cứu / lọc người dùng */
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_users_role_status')
    CREATE INDEX IX_users_role_status ON dbo.users ([role], [status]);
