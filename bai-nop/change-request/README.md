# Change Request

**Trạng thái: đang chờ.** Tính tới 30/12/2026, nhóm 11 chưa nhận CR nào từ giảng viên. Thư mục này chưa có minh chứng thực hiện CR, chỉ có cách nhóm sẽ
làm và các điểm chạm để phân tích nhanh.

| CR | Ngày nhận | Nội dung | Trạng thái | Hồ sơ |
| --- | --- | --- | --- | --- |
| — | — | Chưa có | — | — |

## Quy trình khi nhận CR

Mỗi bước là ít nhất một commit riêng, đúng thứ tự, để lịch sử cho thấy tài liệu đi trước mã.

| # | Bước | Làm gì | Commit |
| ---: | --- | --- | --- |
| 1 | Ghi nhận | Chép [mau-cr.md](./mau-cr.md) thành `CR-01.md`, dán nguyên văn yêu cầu | `docs(F04): CR-01 - ghi yêu cầu gốc` |
| 2 | Phân tích ảnh hưởng | Điền bảng trước/sau và các mã bị ảnh hưởng; hỏi nhóm những điểm chưa rõ | `docs(F04): CR-01 - phân tích ảnh hưởng` |
| 3 | Sửa spec | Thêm câu hỏi đáp vào Clarifications; sửa hoặc thêm yêu cầu, quy tắc, tiêu chí. Không đánh số lại mã cũ | `docs(F04): CR-01 - cập nhật spec` |
| 4 | Sửa plan, tasks | Cập nhật plan, research, data-model, contracts; thêm task; chạy `/speckit-analyze` | `docs(F04): CR-01 - plan và tasks` |
| 5 | Test đỏ | Viết test mang mã tiêu chí mới, chạy và ghi số test đỏ | `test(F04): CR-01 - … (đỏ)` |
| 6 | Mã | Sửa cho test xanh | `feat(F04): CR-01 - …` |
| 7 | Hồi quy | `npm run lint && npm run test:trace && npm test && npm run test:e2e`; chạy `/speckit-converge`; ghi kết quả vào hồ sơ CR | `docs(F04): CR-01 - kết quả kiểm chứng` |

Sau bước 3, `npm run test:trace` sẽ đỏ với mọi tiêu chí hoặc quy tắc mới cho tới khi có test. Đó là danh sách việc còn thiếu.

Mã mới bắt đầu từ (theo tài liệu tại `def8122`): DA-FR-036, DA-BR-27, DA-Q-15, DA-R-23, T058, ADR 009. Tiêu chí: DA-AC-1.16, 2.16, 3.19, 4.18, 5.10.

## Điểm chạm trong mã

Bảng này liệt kê nơi phải xem khi một quy tắc thay đổi. Đây không phải dự đoán nội dung CR. Đường dẫn tính từ `medbook/`.

| Nếu đổi | Quy tắc | Mã | Lưu ý |
| --- | --- | --- | --- |
| Các con số: lượt khám 10–120 phút, 31 ngày, lý do 200 ký tự | DA-BR-04, DA-BR-08, DA-FR-016 | Hằng số đầu `src/services/availabilityService.js` | Lượt khám và lý do còn bị chặn ở `src/db/migrate.js`. Bảng tạo bằng `if not exists`, nên DB cũ cần thêm lệnh `alter`. Chữ và giới hạn nhập ở `public/index.html` |
| Khi nào khung giờ bị khóa | DA-BR-01, 09, 10, 18 | `src/repositories/timeOffSql.js` | Mọi câu SQL dùng chung biểu thức này, sửa một nơi. Xem [ADR 008](../../medbook/doc/adr/008-time-off-derived-lock.md) |
| Cách khai, hủy khoảng nghỉ; xử lý lịch hẹn đã có | DA-BR-12, 20, 22 | `availabilityService.js`: `validateTimeOff`, `declareTimeOff`, `cancelTimeOff` | Tự hủy lịch hẹn sẽ thêm khóa mới, phải xét lại bảng khóa DA-R-05 |
| Ca hằng tuần và giờ nghỉ giữa ca | DA-BR-02, 03, 05, 11, 26 | `availabilityService.js`: `validateShift`, `writeShift`; `src/utils/schedule.js`: `planSlots` | Chồng giờ còn bị chặn bằng ràng buộc trong `migrate.js` |
| Cách mở khung giờ | DA-BR-06, 07, 08, 24 | `availabilityService.js`: `openSlots`; `src/repositories/availabilityRepository.js`: `insertPlannedSlots` | Thứ tự lý do bỏ qua nằm trong biểu thức `case` |
| Ai được xem, ai được sửa | DA-BR-16, DA-BR-21 | `availabilityService.js`: `resolveEditableDoctorId`, `resolveViewTarget`, `toColleagueTimeOff`; `src/routes/availability.routes.js` | Vai trò mới còn phải qua `migrate.js` (`users_role_check`) và `appointmentService.cancelAppointment` |
| Tương tác với danh sách chờ | DA-BR-13, 14, 15 | `src/services/offerService.js`: `triggerForSlot`, `acceptOffer`; `src/repositories/offerRepository.js`: `supersedeBlockedByTimeOff` | `triggerForSlot` được gọi từ `appointments.routes.js` và `doctors.routes.js` |
| Nhân viên tạo, sửa khung giờ | DA-BR-19 | `src/services/slotService.js`: `createSlot`, `updateSlot` | Endpoint cũ: mọi thay đổi phải ghi vào [existing-endpoints.md](../../medbook/specs/002-doctor-availability/contracts/existing-endpoints.md) và xét nguyên tắc I |
| Múi giờ, "hôm nay", "bây giờ" | DA-BR-17 | `current_date` và `localtimestamp` trong `src/repositories/` | Ảnh hưởng cả chức năng cũ |
| Nội dung màn hình tổng quan | DA-BR-23, DA-BR-25 | `availabilityRepository.js`: `listSlotStates`, `listAffectedAppointments`; `public/js/views/availabilityOverview.js` | |

Luồng ghi mới phải theo hai quy tắc của ADR 008: khóa dòng bác sĩ trước mọi dòng khác, và kiểm khoảng nghỉ bằng câu lệnh riêng sau khi đã khóa. Bảng mới phải
được thêm vào `resetData()` trong `src/db/seed.js`.
