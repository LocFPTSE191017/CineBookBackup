#!/usr/bin/env bash
# Kiểm thử nhanh API xác thực + phân quyền.
# Yêu cầu: php -S 127.0.0.1:8000 -t backend/public backend/public/index.php
set -uo pipefail

BASE="${BASE:-http://127.0.0.1:8000}"
JAR_USER=$(mktemp)
JAR_ADMIN=$(mktemp)
JAR_REG=$(mktemp)

pass=0; fail=0
check() { # check <label> <expected> <actual>
  if [ "$2" = "$3" ]; then echo "  ✓ $1 ($3)"; pass=$((pass+1));
  else echo "  ✗ $1 — mong đợi $2, nhận $3"; fail=$((fail+1)); fi
}
csrf() { curl -s -b "$1" -c "$1" "$BASE/api/auth/me" | python -c 'import sys,json;print(json.load(sys.stdin)["data"]["csrf_token"])'; }
status() { curl -s -o /dev/null -w '%{http_code}' "$@"; }

echo "== 1. Đăng nhập sai mật khẩu =="
J=$(mktemp); T=$(csrf "$J")
code=$(status -b "$J" -c "$J" -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' -H "X-CSRF-Token: $T" -d '{"contact":"minhanh@example.com","password":"sai-mat-khau"}')
check "trả 401" 401 "$code"

echo "== 2. Đăng nhập khách hàng =="
code=$(status -b "$JAR_USER" -c "$JAR_USER" -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' -H "X-CSRF-Token: $(csrf "$JAR_USER")" -d '{"contact":"minhanh@example.com","password":"cinebook2026"}')
check "trả 200" 200 "$code"

echo "== 3. Khách truy cập API admin =="
code=$(status -b "$JAR_USER" "$BASE/api/admin/users")
check "bị chặn 403" 403 "$code"

echo "== 4. Đăng nhập admin =="
code=$(status -b "$JAR_ADMIN" -c "$JAR_ADMIN" -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' -H "X-CSRF-Token: $(csrf "$JAR_ADMIN")" -d '{"contact":"admin@cinebook.vn","password":"admin2026"}')
check "trả 200" 200 "$code"
count=$(curl -s -b "$JAR_ADMIN" "$BASE/api/admin/users" | python -c 'import sys,json;print(len(json.load(sys.stdin)["data"]["users"]))')
check "admin xem được danh sách" yes "$([ "$count" -ge 4 ] && echo yes || echo no)"

echo "== 5. Admin tự hạ quyền chính mình =="
T=$(csrf "$JAR_ADMIN")
code=$(status -b "$JAR_ADMIN" -X PATCH "$BASE/api/admin/users/1" -H 'Content-Type: application/json' -H "X-CSRF-Token: $T" -d '{"role":"USER"}')
check "bị từ chối 422" 422 "$code"

echo "== 6. Admin đổi quyền người dùng 3 =="
code=$(status -b "$JAR_ADMIN" -X PATCH "$BASE/api/admin/users/3" -H 'Content-Type: application/json' -H "X-CSRF-Token: $T" -d '{"role":"ADMIN"}')
check "trả 200" 200 "$code"
role=$(curl -s -b "$JAR_ADMIN" "$BASE/api/admin/users" | python -c 'import sys,json;u=[x for x in json.load(sys.stdin)["data"]["users"] if x["id"]==3][0];print(u["role"])')
check "vai trò đã đổi" ADMIN "$role"
curl -s -o /dev/null -b "$JAR_ADMIN" -X PATCH "$BASE/api/admin/users/3" -H 'Content-Type: application/json' -H "X-CSRF-Token: $T" -d '{"role":"USER"}'

echo "== 7. Thiếu CSRF token =="
code=$(status -b "$JAR_ADMIN" -X PATCH "$BASE/api/admin/users/3" -H 'Content-Type: application/json' -d '{"role":"ADMIN"}')
check "bị chặn 419" 419 "$code"

echo "== 8. Đăng ký tài khoản mới =="
EMAIL="test$(date +%s)@example.com"
T=$(csrf "$JAR_REG")
code=$(status -b "$JAR_REG" -c "$JAR_REG" -X POST "$BASE/api/auth/register" -H 'Content-Type: application/json' -H "X-CSRF-Token: $T" -d "{\"name\":\"Người Kiểm Thử\",\"email\":\"$EMAIL\",\"phone\":\"0905551234\",\"password\":\"test12345\",\"password_confirmation\":\"test12345\"}")
check "trả 201" 201 "$code"
me=$(curl -s -b "$JAR_REG" "$BASE/api/auth/me" | python -c 'import sys,json;d=json.load(sys.stdin)["data"];print(d["user"]["role"]+"/"+d["user"]["email"])')
check "đăng ký xong tự đăng nhập, role USER" "USER/$EMAIL" "$me"

echo "== 9. Quên mật khẩu + đặt lại =="
T=$(csrf "$JAR_REG")
OTP=$(curl -s -b "$JAR_REG" -X POST "$BASE/api/auth/forgot-password" -H 'Content-Type: application/json' -H "X-CSRF-Token: $T" -d "{\"contact\":\"$EMAIL\"}" | python -c 'import sys,json;print(json.load(sys.stdin)["data"].get("demo_code",""))')
check "nhận mã OTP 6 số" 6 "${#OTP}"
code=$(status -b "$JAR_REG" -X POST "$BASE/api/auth/reset-password" -H 'Content-Type: application/json' -H "X-CSRF-Token: $T" -d "{\"contact\":\"$EMAIL\",\"code\":\"$OTP\",\"password\":\"newpass123\",\"password_confirmation\":\"newpass123\"}")
check "đặt lại mật khẩu 200" 200 "$code"
code=$(status -b "$JAR_REG" -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' -H "X-CSRF-Token: $T" -d "{\"contact\":\"$EMAIL\",\"password\":\"newpass123\"}")
check "đăng nhập bằng mật khẩu mới" 200 "$code"
T=$(csrf "$JAR_REG")
code=$(status -b "$JAR_REG" -X POST "$BASE/api/auth/reset-password" -H 'Content-Type: application/json' -H "X-CSRF-Token: $T" -d "{\"contact\":\"$EMAIL\",\"code\":\"$OTP\",\"password\":\"otherpass123\",\"password_confirmation\":\"otherpass123\"}")
check "mã OTP không dùng lại được" 422 "$code"

echo "== 10. Đăng xuất =="
code=$(status -b "$JAR_USER" -X POST "$BASE/api/auth/logout" -H "X-CSRF-Token: $(csrf "$JAR_USER")")
check "trả 200" 200 "$code"
code=$(status -b "$JAR_USER" "$BASE/api/admin/users")
check "sau khi logout không còn quyền" 401 "$code"

rm -f "$JAR_USER" "$JAR_ADMIN" "$JAR_REG" "$J"
echo
echo "Kết quả: $pass đạt, $fail lỗi"
[ "$fail" -eq 0 ]
