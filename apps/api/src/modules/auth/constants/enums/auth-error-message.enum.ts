export enum AuthErrorMessage {
  INVALID_CREDENTIALS = 'Email hoặc mật khẩu không hợp lệ.',
  EMAIL_ALREADY_REGISTERED = 'Email đã được đăng ký.',
  USER_NOT_FOUND = 'Không tìm thấy người dùng.',
  INVALID_ACCESS_TOKEN = 'Access token không hợp lệ hoặc đã hết hạn.',
  BEARER_TOKEN_REQUIRED = 'Yêu cầu Bearer token.',
  INSUFFICIENT_PERMISSION = 'Bạn không có quyền thực hiện thao tác này.',
}
