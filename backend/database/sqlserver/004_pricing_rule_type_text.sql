-- Cho phép admin tự nhập tên quy tắc giá (tiếng Việt) thay vì chọn từ danh sách.
IF COL_LENGTH('dbo.pricing_rules', 'rule_type') IS NOT NULL
BEGIN
    ALTER TABLE dbo.pricing_rules ALTER COLUMN rule_type nvarchar(60) NOT NULL;
END
