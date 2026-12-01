/* =====================================================================
   CineBook – Migration 005: vị trí ghế áp dụng cho quy tắc giá
   seat_labels: danh sách nhãn ghế dạng CSV (ví dụ "A1,A2,H3"),
                NULL = áp dụng cho mọi ghế.
   ===================================================================== */

IF COL_LENGTH('dbo.pricing_rules', 'seat_labels') IS NULL
    ALTER TABLE dbo.pricing_rules ADD seat_labels nvarchar(1000) NULL;
GO
