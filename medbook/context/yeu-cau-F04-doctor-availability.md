# Yêu cầu chức năng mới — F04 Doctor Availability Management

> Đây là **đầu vào thô** của đề F04 (nhóm 11), kèm hiện trạng ngắn để người đọc biết tính năng mới chạm vào đâu.
> Đặc tả nằm ở `specs/002-doctor-availability/spec.md`. Ngày ghi: 2026-12-30.

## Yêu cầu gốc (nguyên văn)

> F04 Doctor Availability Management — Cho phép bác sĩ thiết lập lịch làm việc, thời gian nghỉ, ngày nghỉ và các khung giờ có thể đặt khám.

Yêu cầu chung của đề (nguyên văn):

> mỗi nhóm cần làm rõ các quy tắc nghiệp vụ, ràng buộc, trường hợp ngoại lệ và tiêu chí nghiệm thu

Đề cũng yêu cầu gán mã riêng cho từng yêu cầu và từng tiêu chí nghiệm thu, đồng thời giữ nguyên các chức năng cũ.

## Bốn vế của đề

| Vế | Đề nói | Đề chưa nói |
| --- | --- | --- |
| 1 | Bác sĩ thiết lập lịch làm việc | Bác sĩ thao tác bằng tài khoản nào; lịch theo tuần hay theo từng ngày |
| 2 | Thời gian nghỉ | Nghỉ giữa ca lặp lại hằng tuần, nghỉ vài giờ trong một ngày cụ thể, hay cả hai |
| 3 | Ngày nghỉ | Xử lý thế nào khi ngày đó đã có lịch hẹn |
| 4 | Khung giờ có thể đặt khám | Khung giờ sinh ra từ lịch thế nào; quan hệ với khung giờ nhân viên tạo tay |

## Hiện trạng liên quan

Số dòng tính theo mã nguồn ngày 2026-12-30, đường dẫn tính từ thư mục `medbook/`.

| # | Sự thật | Bằng chứng |
| ---: | --- | --- |
| 1 | Chỉ có hai vai trò `patient` và `staff`. Bác sĩ là dữ liệu, không có tài khoản đăng nhập. | `src/db/migrate.js:16`, `src/db/migrate.js:27–33` |
| 2 | Danh sách tài khoản demo bị test hồi quy khóa ở đúng 8 tài khoản, chỉ gồm patient và staff. | `tests/regression/auth-rbac.test.js:195–228` |
| 3 | Khung giờ do nhân viên tạo tay từng cái. Hệ thống không kiểm chồng giờ, giờ kết thúc trước giờ bắt đầu, hay ngày đã qua (HT-GAP-05). Test hồi quy khóa hành vi nhận giờ ngược và ngày đã qua. | `src/services/slotService.js:18–26`, `tests/regression/slot-management.test.js:95–125` |
| 4 | Khung giờ chỉ có hai trạng thái `available` và `booked`. "Chặn giờ" là `booked` nhưng không có lịch hẹn; dữ liệu không cho biết khung giờ bị chặn hay đã có người đặt. | `src/db/migrate.js:35–42`, `tests/regression/slot-management.test.js:139–159` |
| 5 | Đặt lịch chỉ kiểm trạng thái khung giờ, không kiểm bác sĩ có nghỉ hay không. | `src/services/appointmentService.js:15–19` |
| 6 | Hủy lịch luôn đưa khung giờ về `available`, sau đó kích hoạt danh sách chờ. | `src/services/appointmentService.js:69–71`, `src/routes/appointments.routes.js:52–57` |
| 7 | Nhân viên mở lại khung giờ cũng kích hoạt danh sách chờ. | `src/routes/doctors.routes.js:73–80` |
| 8 | Đồng ý đề xuất chỉ kiểm trạng thái khung giờ và trùng lịch của bệnh nhân. | `src/services/offerService.js:78–96` |
| 9 | Khi từ chối hoặc hết hạn, hệ thống xét lại khung giờ và mời người kế tiếp. | `src/services/offerService.js:138–159` |
| 10 | Route hủy lịch không giới hạn vai trò; phần xử lý chỉ kiểm quyền sở hữu khi người gọi là `patient`. Một vai trò mới sẽ mặc nhiên hủy được lịch của mọi người. | `src/routes/appointments.routes.js:46`, `src/services/appointmentService.js:62–64` |
| 11 | Mỗi lần khởi động, dữ liệu mẫu đặt lại ngày, giờ và trạng thái của khung giờ 1–12 (HT-GAP-02). | `src/db/seed.js:68–94`, `server.js:50–57` |
| 12 | Ngày giờ của khung giờ không kèm múi giờ. Cơ sở dữ liệu chạy UTC, giao diện lấy "hôm nay" theo giờ máy người dùng (HT-GAP-23). | `src/repositories/slotRepository.js:26`, `src/repositories/offerRepository.js:124–131`, `public/js/api.js:5–10` |
| 13 | Giao diện chỉ có hai bộ màn hình; người dùng không phải `patient` được đưa vào màn hình nhân viên. | `public/js/main.js:57–71`, `public/js/main.js:91–99` |

## Ràng buộc bất biến

- 16 endpoint cũ giữ nguyên request, response và mã lỗi (constitution, nguyên tắc I).
- 14 test tích hợp cũ và bộ test hồi quy phải tiếp tục xanh mà không bị sửa.
- Quy tắc nghiệp vụ nào cũng phải có mã và nguồn quyết định; thiếu thông tin thì ghi `[CẦN XÁC NHẬN]`, không tự chốt (nguyên tắc VI).
