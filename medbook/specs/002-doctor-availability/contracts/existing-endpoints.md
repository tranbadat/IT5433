# Contract: Tác động lên endpoint cũ

Request, hình dạng response và mã lỗi của endpoint cũ giữ nguyên. Khi không có khoảng nghỉ nào, kết quả giống hệt trước đây
(DA-FR-029). Bảng dưới liệt kê **đủ** các khác biệt.

## 1. Ngoại lệ hợp đồng duy nhất: 409 khi bác sĩ nghỉ

Nguồn: DA-FR-024, DA-BR-19, nhóm 11 chọn qua DA-Q-03. Chỉ xảy ra khi bác sĩ có khoảng nghỉ còn hiệu lực giao với khung giờ.

| Endpoint | Điều kiện | HTTP | Thông báo |
| --- | --- | :---: | --- |
| `POST /api/slots` | Khung giờ định tạo giao khoảng nghỉ | 409 | `Bác sĩ nghỉ trong khoảng giờ này` |
| `PUT /api/slots/:id` | Body có `status: "available"` và khung giờ, theo giờ **sau khi sửa**, giao khoảng nghỉ | 409 | `Bác sĩ nghỉ trong khoảng giờ này` |

Thứ tự lỗi, 409 mới luôn đứng cuối:

| `POST /api/slots` | `PUT /api/slots/:id` |
| --- | --- |
| 1. 403 không phải nhân viên | 1. 403 không phải nhân viên |
| 2. 400 `Thiếu <trường>` | 2. 400 `Trạng thái slot không hợp lệ` |
| 3. 500 cũ khi ngày, giờ hoặc bác sĩ sai (HT-GAP-05) | 3. 409 `Không thể mở lại khung giờ đang có lịch hẹn` |
| 4. **409 mới** | 4. 500 cũ khi giờ sai định dạng |
| | 5. 404 `Không tìm thấy khung giờ` |
| | 6. **409 mới** |

Không bị từ chối: `status: "booked"` (chặn giờ), chỉ sửa giờ, khung giờ chỉ chạm biên khoảng nghỉ. HT-GAP-07 (`id` trong body
ghi đè `id` trên đường dẫn) giữ nguyên, và điều kiện 409 xét đúng khung giờ bị ghi. Các lỗi cũ, kể cả lỗi 500 khi ngày giờ sai
định dạng, giữ nguyên thông báo (DA-Q-12 (c), DA-AC-4.17).

## 2. Kết quả thay đổi do khoảng nghỉ, hợp đồng không đổi

| Endpoint | Thay đổi |
| --- | --- |
| `GET /api/slots/available`, `GET /api/doctors/:id/slots` | Không gồm khung giờ bị khóa |
| `GET /api/doctors` | `availableSlots` không đếm khung giờ bị khóa; vẫn là chuỗi (HT-GAP-16) |
| `POST /api/appointments` | Khung giờ bị khóa → 409 `Khung giờ đã được đặt`, giống hệt khung giờ đã có người đặt |
| `POST /api/appointments/:id/cancel` | Response không đổi; không tạo đề xuất nếu khung giờ bị khóa |
| `POST /api/offers/:id/accept` | Khung giờ bị khóa → 409; đề xuất đã `superseded` → `Đề xuất đã hết hạn hoặc không còn hiệu lực` |
| `PUT /api/slots/:id` chỉ sửa giờ | Vẫn 200; nếu giờ mới rơi vào khoảng nghỉ, đề xuất đang chờ của khung giờ đó thành `superseded` ngay (DA-Q-11, DA-AC-4.15). Lịch hẹn trên khung giờ bị dời giữ nguyên (DA-AC-4.16) |

`GET /api/slots` của nhân viên **không** đổi: vẫn trả `status` lưu trong DB, chỉ gồm `available` và `booked`.

## 3. Vai trò `doctor` với endpoint cũ

| Endpoint | Kết quả với bác sĩ |
| --- | --- |
| `GET /api/me`, `POST /api/demo-login` | Có thêm khóa `doctorId`. Tài khoản cũ giữ đúng năm khóa cũ |
| `GET /api/demo-users` | Không liệt kê bác sĩ; vẫn 8 tài khoản |
| `POST /api/appointments/:id/cancel` | 403 `Không đủ quyền`, kể cả lịch hẹn với chính bác sĩ đó. **Đây là chỗ duy nhất phải sửa mã** |
| Endpoint chỉ dành cho `patient` hoặc `staff` | 403 do `requireRole` có sẵn |
| Đồng ý, từ chối đề xuất; rời danh sách chờ | 403 do kiểm quyền sở hữu có sẵn |
| Danh mục, danh sách khung giờ trống, `my-offers`, `my-waitlist` | 200; hai danh sách sau rỗng |
