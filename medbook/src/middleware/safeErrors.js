const { httpError } = require("../errors");

// Lỗi do body-parser hoặc do đường dẫn mã hóa hỏng. Nhận ra body-parser bằng `expose` của http-errors, không
// bằng `type`: lỗi giải nén body không có `type`. Lỗi nghiệp vụ (httpError) không có `expose`.
function isUnreadableRequest(error) {
  return Boolean(error.statusCode) && ("expose" in error || error instanceof URIError);
}

/**
 * Chỉ gắn cho /api/availability: thông báo luôn là tiếng Việt và không lộ PostgreSQL (DA-FR-030).
 * Bộ xử lý lỗi chung giữ nguyên để endpoint cũ không đổi response (DA-R-16).
 */
function safeErrors(error, req, res, next) {
  if (isUnreadableRequest(error)) {
    return next(httpError(error.statusCode, "Dữ liệu gửi lên không đọc được"));
  }
  if (error.statusCode) return next(error);

  console.error(error);
  return res.status(500).json({ error: "Lỗi máy chủ" });
}

module.exports = { safeErrors };
