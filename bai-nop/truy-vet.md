# Truy vết từ yêu cầu tới test

Số dòng ghi theo commit `def8122`. Đường dẫn mã và test tính từ thư mục `medbook/`.

## Cách đọc

| Mã | Là gì | Định nghĩa ở |
| --- | --- | --- |
| DA-Q | Câu hỏi nhóm đã trả lời | [spec.md](../medbook/specs/002-doctor-availability/spec.md), mục Clarifications |
| DA-FR, DA-BR, DA-AC | Yêu cầu, quy tắc, tiêu chí nghiệm thu | spec.md |
| DA-R | Quyết định thiết kế | [research.md](../medbook/specs/002-doctor-availability/research.md) |
| T | Nhiệm vụ | [tasks.md](../medbook/specs/002-doctor-availability/tasks.md) |

Mỗi tiêu chí trong spec kết thúc bằng các mã FR và BR nó kiểm. Mỗi task ghi mã nó phục vụ. Tiêu đề test bắt đầu bằng mã tiêu chí, nên tìm được
từ bất kỳ mã nào:

```sh
cd medbook
grep -rn "DA-AC-4.4" specs/002-doctor-availability tests
```

## Ma trận đầy đủ

```sh
cd medbook
npm run test:trace      # chỉ đọc tệp, không cần npm ci hay cơ sở dữ liệu
```

Lệnh ghi `test-results/traceability-availability.md` (F04: 74/74 tiêu chí, 26/26 quy tắc) và `test-results/traceability.md` (chức năng cũ: 54/54
và 16/16). Thư mục này không được commit. Lệnh thoát lỗi khi có mã thiếu test, tiêu đề test mang mã không có trong spec, hoặc test bị bỏ qua.

Chiều yêu cầu → tiêu chí → task nằm ở mục "Bảng truy vết" của tasks.md. **Script chỉ đếm mã, không biết test có kiểm đúng ý nghĩa hay không.** Phần
dưới đối chiếu ý nghĩa cho 6 hành vi, bằng cách đọc mã và test.

## Sáu chuỗi

### 1. Mở khung giờ từ ca, trừ giờ nghỉ và khung đã có

| Bước | Nội dung |
| --- | --- |
| Yêu cầu | DA-FR-010: chia phần làm việc sau khi trừ giờ nghỉ, bỏ phần dư. DA-FR-011: bỏ qua khung chồng khung đã có, không sửa khung cũ |
| Quy tắc | DA-BR-05, DA-BR-07 |
| Tiêu chí | DA-AC-2.2: ca 08:00–12:00 nghỉ 10:00–10:15 cho đúng 7 khung. DA-AC-2.4: đã có khung 09:15–09:45 thì tạo 6, bỏ qua 2 |
| Task | Test T006, T024 → mã T011, T027 |
| Mã | `src/utils/schedule.js`: `planSlots`, `workingSegments`, `splitSegment`. `src/repositories/availabilityRepository.js`: `insertPlannedSlots`. `src/services/availabilityService.js`: `openSlots` |
| Test | `tests/availability/open-slots.test.js:45` và `:68`; `tests/availability/schedule.test.js:54` |

**Đối chiếu**: test 2.2 so nguyên danh sách giờ, gồm ba khung 10:15, 10:45, 11:15, nên sẽ đỏ nếu chỉ đúng số lượng mà sai giờ. Test 2.4 chạy với khung cũ
đang trống và đang bị chặn, rồi kiểm khung cũ còn nguyên.

### 2. Khoảng nghỉ khóa mọi khung giờ giao với nó

| Bước | Nội dung |
| --- | --- |
| Yêu cầu | DA-FR-018: khung giao khoảng nghỉ không hiện, không được đếm, không đặt được; bị từ chối giống hệt khung đã có người đặt |
| Quy tắc | DA-BR-09: giao một phần cũng khóa. DA-BR-01: chạm biên thì không |
| Tiêu chí | DA-AC-3.1 (trọn ngày), DA-AC-3.2 (chạm biên), DA-AC-3.3 (giao một phần) |
| Task | Test T007, T030, T037 → mã T012, T034 |
| Mã | `src/repositories/timeOffSql.js`: `overlapsTimeOff`, `bookable`. Dùng tại `slotRepository.listAvailable`, `listAvailableByDoctor`, `isBlockedByTimeOff`, `doctorRepository.searchDoctors` và `appointmentService.bookAppointment` |
| Test | `tests/availability/time-off.test.js:191`, `:208`, `:221`; giao diện `tests/e2e/availability.spec.js:454` |

**Đối chiếu**: test 3.1 kiểm cả hai danh sách khung giờ, số `availableSlots` giảm đúng 8, rồi đặt thẳng từng khung. Lỗi nhận được được so với lỗi thật
của một khung đã có người đặt, không chỉ so mã 409.

### 3. Đặt lịch đúng lúc bác sĩ khai nghỉ

| Bước | Nội dung |
| --- | --- |
| Yêu cầu | DA-FR-020: lịch hẹn hoặc được liệt kê là bị ảnh hưởng, hoặc bị từ chối tạo |
| Quy tắc | DA-BR-09; thiết kế khóa ở DA-R-04 |
| Tiêu chí | DA-AC-3.7: không có kết quả thứ ba |
| Task | Test T033 → mã T012, T034, T036 |
| Mã | `src/repositories/doctorRepository.js`: `lockBySlot` (khóa chia sẻ), `lockForSchedule` (khóa độc quyền). `appointmentService.bookAppointment` và `availabilityService.declareTimeOff` khóa bác sĩ trước mọi dòng khác |
| Test | `tests/availability/concurrency.test.js:134`, `:154`, `:171` |

**Đối chiếu**: hai test đầu giữ giao dịch mở để buộc bên kia phải chờ, mỗi test cho một thứ tự đến. Test thứ ba chạy đua thật 20 lượt (DA-SC-04) và so
danh sách trả về với lịch hẹn đang có trong cơ sở dữ liệu. Bản thử lúc lập plan cho thấy bỏ khóa này thì sót 47 trên 200 lượt (DA-R-04).

### 4. Hủy lịch trong khoảng nghỉ không mời danh sách chờ

| Bước | Nội dung |
| --- | --- |
| Yêu cầu | DA-FR-022: hủy thành công như cũ nhưng khung vẫn khóa. DA-FR-023: không tạo đề xuất cho khung bị khóa |
| Quy tắc | DA-BR-13 |
| Tiêu chí | DA-AC-4.1 |
| Task | Test T039 → mã T043 |
| Mã | `src/services/offerService.js`: `triggerForSlot` kiểm khoảng nghỉ sau khi khóa bác sĩ và khung giờ. Nơi gọi: `src/routes/appointments.routes.js`, sau khi hủy đã commit |
| Test | `tests/availability/legacy-guards.test.js:161` |

**Đối chiếu**: test tạo sẵn một bệnh nhân chờ đúng chuyên khoa, mức `urgent`, nên "không có đề xuất" không phải vì thiếu người chờ. Test chạy cho cả
bệnh nhân hủy và nhân viên hủy, so nguyên nội dung trả về, rồi thử đặt lại khung và nhận 409.

### 5. Nhân viên không mở lại được khung giờ khi bác sĩ nghỉ

| Bước | Nội dung |
| --- | --- |
| Quyết định | DA-Q-03: nhóm chọn từ chối 409, khác đề xuất của AI. Đây là ngoại lệ có ghi lý do của nguyên tắc I |
| Yêu cầu | DA-FR-024: từ chối 409, không đổi dữ liệu, lỗi cũ xét trước |
| Quy tắc | DA-BR-19 |
| Tiêu chí | DA-AC-4.4 (bị từ chối), DA-AC-4.11 (khung có lịch hẹn vẫn nhận thông báo cũ) |
| Task | Test T040, T042 → mã T044 |
| Mã | `src/services/slotService.js`: `updateSlot`, `createSlot`: ghi trước, kiểm khoảng nghỉ sau, bị khóa thì hoàn tác |
| Test | `tests/availability/legacy-guards.test.js:286`, `:378`; giao diện `tests/e2e/availability.spec.js:641` |

**Đối chiếu**: test 4.4 thử cả hai loại khung trong tiêu chí (bị chặn, vừa trống do hủy lịch), chụp dữ liệu trước và sau, và có sẵn người chờ để chứng
minh không ai được mời. Test 4.11 khẳng định đúng câu chữ của lỗi cũ.

### 6. Bác sĩ xem lịch đồng nghiệp nhưng không thấy lý do nghỉ

| Bước | Nội dung |
| --- | --- |
| Quyết định | DA-Q-09: nhóm chọn cho xem và ẩn lý do, khác đề xuất của AI. Phần chi tiết do AI diễn giải, nhóm xác nhận ở DA-Q-13 |
| Yêu cầu | DA-FR-032 |
| Quy tắc | DA-BR-21 |
| Tiêu chí | DA-AC-5.5 (thấy gì), DA-AC-5.6 (không sửa được gì) |
| Task | Test T046, T049 → mã T048, T050 |
| Mã | `src/services/availabilityService.js`: `resolveViewTarget`, `toColleagueTimeOff`, `getOverview`; quyền ghi ở `resolveEditableDoctorId` |
| Test | `tests/availability/overview.test.js:234`, `:272`; giao diện `tests/e2e/availability.spec.js:746` |

**Đối chiếu**: test 5.5 so đúng tập khóa trả về, rồi tìm lý do nghỉ, tên người khai, người hủy và tên bệnh nhân trong toàn bộ chuỗi phản hồi. Test 5.6 gửi 9
yêu cầu ghi, tất cả nhận 403 và dữ liệu của hai bác sĩ không đổi.
