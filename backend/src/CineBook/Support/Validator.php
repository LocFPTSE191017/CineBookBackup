<?php

declare(strict_types=1);

namespace CineBook\Support;

final class Validator
{
    /** @var array<string, string> */
    private array $errors = [];

    /** @param array<string, mixed> $input */
    public function __construct(private array $input) {}

    public function value(string $key): string
    {
        $value = $this->input[$key] ?? '';
        if (is_string($value)) {
            return trim($value);
        }
        if (is_int($value) || is_float($value)) {
            return (string) $value;
        }
        return '';
    }

    public function required(string $key, string $label): self
    {
        if ($this->value($key) === '') {
            $this->errors[$key] = "Vui lòng nhập {$label}.";
        }
        return $this;
    }

    public function name(string $key = 'name'): self
    {
        $value = $this->value($key);
        if ($value === '') {
            $this->errors[$key] = 'Vui lòng nhập họ và tên.';
        } elseif (mb_strlen($value) < 2 || mb_strlen($value) > 100) {
            $this->errors[$key] = 'Họ và tên phải từ 2 đến 100 ký tự.';
        }
        return $this;
    }

    public function email(string $key = 'email'): self
    {
        $value = $this->value($key);
        if ($value === '') {
            $this->errors[$key] = 'Vui lòng nhập email.';
        } elseif (mb_strlen($value) > 150 || !filter_var($value, FILTER_VALIDATE_EMAIL)) {
            $this->errors[$key] = 'Email không hợp lệ.';
        }
        return $this;
    }

    public function phone(string $key = 'phone', bool $required = false): self
    {
        $value = $this->value($key);
        if ($value === '') {
            if ($required) {
                $this->errors[$key] = 'Vui lòng nhập số điện thoại.';
            }
            return $this;
        }
        $digits = preg_replace('/\D+/', '', $value) ?? '';
        if (strlen($digits) < 9 || strlen($digits) > 11) {
            $this->errors[$key] = 'Số điện thoại phải gồm 9–11 chữ số.';
        }
        return $this;
    }

    public function password(string $key = 'password', string $confirmKey = 'password_confirmation'): self
    {
        $value = $this->value($key);
        if ($value === '') {
            $this->errors[$key] = 'Vui lòng nhập mật khẩu.';
        } elseif (strlen($value) < 8) {
            $this->errors[$key] = 'Mật khẩu phải có ít nhất 8 ký tự.';
        } elseif (!preg_match('/[A-Za-z]/', $value) || !preg_match('/\d/', $value)) {
            $this->errors[$key] = 'Mật khẩu phải có cả chữ và số.';
        } elseif ($confirmKey !== '' && $value !== $this->value($confirmKey)) {
            $this->errors[$confirmKey] = 'Mật khẩu xác nhận không khớp.';
        }
        return $this;
    }

    public function in(string $key, array $allowed, string $label): self
    {
        $value = $this->value($key);
        if ($value !== '' && !in_array(strtoupper($value), $allowed, true)) {
            $this->errors[$key] = "{$label} không hợp lệ.";
        }
        return $this;
    }

    public function add(string $key, string $message): self
    {
        $this->errors[$key] = $message;
        return $this;
    }

    public function fails(): bool
    {
        return $this->errors !== [];
    }

    /** @return array<string, string> */
    public function errors(): array
    {
        return $this->errors;
    }
}
