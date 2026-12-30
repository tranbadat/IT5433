# Implementation Plan: Quản lý lịch làm việc và thời gian nghỉ của bác sĩ

**Branch**: `002-doctor-availability` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-doctor-availability/spec.md`

## Summary

Bác sĩ, hoặc nhân viên làm thay, khai lịch tuần, mở khung giờ hàng loạt từ lịch đó và khai khoảng nghỉ. Khung giờ giao với
khoảng nghỉ không đặt được qua bất kỳ đường nào.

Cách làm:

- **Khóa do nghỉ được suy ra khi đọc**, không ghi vào `slots.status`. Một biểu thức SQL duy nhất trong `timeOffSql.js` dùng ở
  mọi nơi (DA-R-01, DA-R-02).
- **Dòng `doctors` là điểm hẹn khóa**: luồng gắn bệnh nhân vào khung giờ khóa chia sẻ, luồng đổi lịch khóa độc quyền, luôn
  khóa trước mọi dòng khác (DA-R-04, DA-R-05).
- **Khoảng nghỉ ghi người khai, người hủy và thời điểm** ngay trên bảng `time_off`, lấy từ phiên đăng nhập (DA-R-21).
- **Bác sĩ xem lịch đồng nghiệp** bằng cùng endpoint `GET`, nhận bản rút gọn không có lý do nghỉ (DA-R-22).
- Ba bảng mới, một cột mới ở `users`, bảy endpoint mới dưới `/api/availability`, một màn hình dùng chung cho bác sĩ và nhân
  viên. Không thêm dependency.

Hai endpoint cũ của nhân viên có thêm một điều kiện 409 theo quyết định DA-Q-03 của nhóm 11; xem Complexity Tracking.

## Technical Context

**Language/Version**: JavaScript, Node.js 20 (từ 20.10 để chạy `scripts/run-tests.js`), CommonJS ở máy chủ, ES module ở giao diện

**Primary Dependencies**: `express` ^4.19.2, `pg` ^8.12.0; không thêm gì

**Storage**: PostgreSQL 16; không cần extension nào

**Testing**: `node:test` (đơn vị, tích hợp, đồng thời), Playwright (nghiệm thu giao diện); đều đã có

**Target Platform**: container `node:20-alpine` và `postgres:16-alpine`, chạy bằng `docker compose up`

**Project Type**: ứng dụng web nguyên khối: Express ba tầng và giao diện tĩnh trong `public/`

**Performance Goals**: không có chỉ tiêu trong spec. Một lần mở khung giờ xử lý nhiều nhất 4.464 ứng viên trong một câu SQL

**Constraints**: 16 endpoint cũ giữ hợp đồng, trừ ngoại lệ DA-FR-024; test cũ không được sửa; ngày giờ theo đồng hồ UTC của DB

**Scale/Scope**: 5 user story, 74 tiêu chí nghiệm thu, 35 yêu cầu, 26 quy tắc; dữ liệu mẫu 6 bác sĩ, 12 khung giờ

Không còn mục `NEEDS CLARIFICATION`. Các điểm từng để ngỏ đã được nhóm 11 trả lời ở clarify vòng 2 (DA-Q-09 đến DA-Q-12, DA-R-20).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Tám nguyên tắc

| Nguyên tắc | Trước Phase 0 | Sau Phase 1 | Căn cứ |
| --- | :---: | :---: | --- |
| I. Không phá hợp đồng đang chạy | Ngoại lệ có chủ ý | Ngoại lệ có chủ ý | Chỉ thêm 409 ở `POST /slots`, `PUT /slots/:id` (DA-FR-024). Mọi khác biệt được liệt kê ở [existing-endpoints.md](./contracts/existing-endpoints.md). 154 test cũ đạt trên bản thử |
| II. Không thêm dependency runtime | Đạt | Đạt | Không đổi `dependencies`; không dùng extension PostgreSQL |
| III. Kiến trúc phân lớp | Đạt | Đạt | `availabilityService` chỉ gọi repository và hàm thuần. Mở khung giờ không gọi `slotService`; đóng đề xuất gọi `offerRepository`, không gọi `offerService` |
| IV. SQL thuần, tham số hóa | Đạt | Đạt | Giá trị người dùng luôn là `$n`. `timeOffSql.js` chỉ nhận bí danh bảng viết sẵn trong mã |
| V. Đổi trạng thái đồng thời an toàn | Đạt | **Lệch một phần** | Khóa và giao dịch đủ cho mọi luồng (DA-R-05). Ca, giờ nghỉ và khoảng nghỉ có ràng buộc DB. Hai bất biến không đặt được ràng buộc DB; xem Complexity Tracking |
| VI. Quy tắc có mã và nguồn | Đạt | Đạt | 26 quy tắc có mã, nguồn và nơi thực thi ([data-model.md](./data-model.md) mục 6). Phần AI diễn giải từ câu trả lời của nhóm được ghi rõ ở DA-BR-21, 22, 25 |
| VII. Tài liệu trước, mã sau | Đạt | Đạt | Lúc lập plan chưa viết mã trong repo; spec được cập nhật trước, thiết kế đồng bộ sau. Sai lệch khi implement: xem CHK014 trong `checklists/pre-merge.md` |
| VIII. Kiểm thử từ tiêu chí | Chuyển sang tasks | Có kế hoạch | Bảng "Kiểm thử" bên dưới gán đủ 74 tiêu chí; test đồng thời cho từng ràng buộc duy nhất |

Ràng buộc bổ sung: kiểm quyền sở hữu ở tầng service (`resolveEditableDoctorId`, `resolveViewTarget`); lỗi mới bằng tiếng Việt và không lộ PostgreSQL
(DA-R-16); dữ liệu mẫu mới không ghi đè (DA-R-08).

### Mục kiểm governance

| Mục | Cách đáp ứng |
| --- | --- |
| G1. Mọi tiêu chí có test | `scripts/check-availability-trace.js` thoát lỗi khi thiếu DA-AC hoặc DA-BR nào |
| G2. Mọi quy tắc có mã và nguồn | Bảng Business Rules của spec, cột Nguồn quyết định |
| G3. Quyền sở hữu ở service, có test 403 | `resolveEditableDoctorId`, `cancelAppointment`; DA-AC-1.10, 2.12, 3.11, 4.8, 5.6 |
| G5. Hook vào endpoint cũ không đổi response | DA-AC-4.1, 4.6, 4.10–4.13, 4.15–4.17 và toàn bộ test hồi quy cũ |
| G8. Tài liệu trước mã, phân tích lại sau khi làm | `/speckit-analyze` trước `/speckit-implement` và chạy lại sau khi làm |
| G4, G6, G7 | Constitution v1.1.0 không định nghĩa ba mã này nên không có gì để đánh giá |

**Kết luận**: được đi tiếp. Hai sai lệch (nguyên tắc I và một phần nguyên tắc V) đã có lý do ở Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/002-doctor-availability/
├── spec.md
├── plan.md                      # tệp này
├── research.md                  # DA-R-01…22
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── availability-api.md      # 7 endpoint mới
│   └── existing-endpoints.md    # tác động lên endpoint cũ
├── checklists/
│   ├── requirements.md
│   └── availability.md
└── tasks.md                     # do /speckit-tasks tạo
```

### Source Code (repository root)

```text
src/
├── db/
│   ├── migrate.js                 # SỬA: 3 bảng, users.doctor_id, nới users_role_check
│   ├── seed.js                    # SỬA: 6 tài khoản bác sĩ (không ghi đè); resetData thêm 3 bảng
│   └── pool.js                    # SỬA: thêm withTransaction(work)
├── middleware/safeErrors.js       # MỚI: lỗi an toàn cho /api/availability
├── utils/
│   ├── schedule.js                # MỚI: hàm thuần, không DB, không đồng hồ
│   └── validate.js                # SỬA: thêm parseId (số nguyên dương chặt, trong giới hạn integer)
├── repositories/
│   ├── timeOffSql.js              # MỚI: biểu thức khóa duy nhất
│   ├── availabilityRepository.js  # MỚI: ca, giờ nghỉ, khoảng nghỉ, chèn khung giờ, tổng quan
│   ├── doctorRepository.js        # SỬA: searchDoctors; lockForSchedule, lockBySlot
│   ├── slotRepository.js          # SỬA: 2 danh sách trống; isBlockedByTimeOff; createSlot/updateSlot nhận client
│   ├── offerRepository.js         # SỬA: findSlotId, supersedeBlockedByTimeOff; quét hết hạn theo id
│   ├── appointmentRepository.js   # SỬA: countActiveBySlot nhận client
│   └── userRepository.js          # SỬA: đọc doctor_id; demo-users lọc vai trò
├── services/
│   ├── availabilityService.js     # MỚI
│   ├── authService.js             # SỬA: chỉ bác sĩ có khóa doctorId
│   ├── appointmentService.js      # SỬA: khóa bác sĩ, kiểm nghỉ; chặn vai trò lạ khi hủy
│   ├── offerService.js            # SỬA: khóa bác sĩ, kiểm nghỉ ở triggerForSlot và acceptOffer
│   └── slotService.js             # SỬA: giao dịch, 409 khi bác sĩ nghỉ
└── routes/availability.routes.js  # MỚI
server.js                          # SỬA: gắn route mới và safeErrors

public/
├── index.html                     # SỬA: availabilityView; danh sách tài khoản bác sĩ ở màn hình đăng nhập
├── styles.css                     # SỬA: hàng nhập giờ nghỉ, khối tài khoản bác sĩ
└── js/
    ├── main.js                    # SỬA: điều hướng và tải dữ liệu theo ba vai trò
    ├── state.js                   # SỬA: nhãn "Bác sĩ"
    ├── api.js                     # SỬA: lỗi kèm mã HTTP
    └── views/
        ├── availability.js            # MỚI: điều phối màn hình, chọn bác sĩ
        ├── availabilityContext.js     # MỚI: trạng thái dùng chung, chế độ "Chỉ xem"
        ├── availabilityShifts.js      # MỚI: ca hằng tuần
        ├── availabilityOpenSlots.js   # MỚI: mở khung giờ
        ├── availabilityTimeOff.js     # MỚI: khoảng nghỉ
        ├── availabilityOverview.js    # MỚI: tổng quan, lịch hẹn cần xử lý
        └── staff.js                   # SỬA: tải lại tổng quan sau khi đổi khung giờ hoặc lịch hẹn

tests/
├── helpers/availability.js        # MỚI: tra tài khoản bác sĩ, chọn ngày, tạo ca/khoảng nghỉ
├── availability/*.test.js         # MỚI: 8 tệp, xem bảng Kiểm thử
├── e2e/availability.spec.js       # MỚI
└── regression/manifest.json       # SỬA: chỉ thêm dòng cho E2E mới, sau khi rà soát

scripts/check-availability-trace.js  # MỚI
package.json                         # SỬA: test:trace gọi thêm script mới
.github/workflows/ci.yml             # SỬA: nhãn bước, tải thêm ma trận, chạy migrate + seed hai lần
../.github/workflows/medbook-ci.yml  # SỬA: đồng bộ với tệp trên
doc/adr/008-time-off-derived-lock.md # MỚI: ghi DA-R-01 và DA-R-04
doc/adr/README.md, doc/data-model.md, doc/backend-flows.md, doc/cicd.md, doc/prod.md, ../README.md   # SỬA
```

Không đổi: năm tệp route cũ, `demoAuth.js`, `requireRole.js`, `waitlistService.js`, `waitlistRepository.js`, `tests/api.test.js`,
`tests/waitlist.test.js`, `tests/regression/*.test.js`, `tests/e2e/fixtures.js`,
`scripts/check-traceability.js`, `scripts/run-tests.js`.

**Ngoại lệ sau rà soát T055**: `tests/helpers/harness.js` đổi đúng một dòng, từ `app.listen(0)` sang `app.listen(0, "127.0.0.1")`.
Dòng cũ nghe trên mọi địa chỉ nhưng test gọi qua `127.0.0.1`, nên có lúc trùng cổng với chương trình khác trên máy và test treo. Lỗi có từ
trước F04; nhóm 11 đồng ý sửa ngày 2026-12-30. Không test cũ nào bị sửa.

**Structure Decision**: giữ cấu trúc ba tầng hiện có. Tính năng gồm một route, một service, một repository; phần dùng chung với
chức năng cũ chỉ là `timeOffSql.js` và hai hàm khóa bác sĩ.

## Thiết kế chi tiết

### Hàm chính

| Hàm | Trách nhiệm |
| --- | --- |
| `schedule.parseTime(text)`, `parseDate(text)` | Kiểm định dạng chặt; trả `null` khi sai. `2027-02-30` là sai |
| `schedule.addDays`, `daysBetween`, `isoWeekday` | Tính ngày bằng `Date.UTC` |
| `schedule.planSlots({ from, to, shifts })` | Trả các khung giờ dự kiến, đã trừ giờ nghỉ và bỏ phần dư |
| `doctorRepository.lockForSchedule(client, doctorId)` | `for update`; trả `null` khi không có bác sĩ |
| `doctorRepository.lockBySlot(client, slotId, { exclusive })` | Khóa bác sĩ của một slot, mặc định chia sẻ |
| `slotRepository.isBlockedByTimeOff(client, slotId)` | Gọi **sau** khi đã khóa bác sĩ và slot |
| `offerRepository.supersedeBlockedByTimeOff(client, doctorId)` | Đóng đề xuất còn hạn trên slot bị khóa |
| `availabilityService.resolveEditableDoctorId({ user, doctorId })` | Nơi duy nhất quyết định người gọi được **thay đổi** lịch của ai |
| `availabilityService.resolveViewTarget({ user, doctorId })` | Chỉ dùng cho `GET`; trả `{ doctorId, isColleague }` |
| `availabilityService.toColleagueTimeOff(row)` | Dựng bản rút gọn từ danh sách trường cho phép |

### Khai nghỉ

```text
kiểm vai trò và bác sĩ → kiểm dữ liệu → begin
  lockForSchedule (X)                          → 404 nếu không có bác sĩ
  đọc localtimestamp, so với giờ kết thúc      → 400 nếu đã trôi qua
  insert time_off (created_by = user.id)       → 23505 thành 409
  supersedeBlockedByTimeOff
  đọc lịch hẹn nằm trong khoảng vừa khai
commit → 201
```

### Hủy nghỉ và danh sách khoảng nghỉ

Hủy là một câu cập nhật có điều kiện, ghi luôn `cancelled_by` và `cancelled_at`. Không cập nhật được dòng nào thì đọc lại để chọn
thông báo: không tìm thấy, không đủ quyền, đã hủy, hoặc đã kết thúc. Danh sách trả cả khoảng đã hủy có phần chung với khoảng ngày
đang xem (DA-R-21).

### Các luồng cũ

| Hàm | Thêm |
| --- | --- |
| `bookAppointment` | `lockBySlot` trước `findForUpdate`; sau khi kiểm `status`, kiểm `isBlockedByTimeOff` → 409 `Khung giờ đã được đặt` |
| `triggerForSlot` | `lockBySlot` đầu tiên; bị khóa thì rollback và trả `null` |
| `acceptOffer` | `lockBySlot(findSlotId(offerId))` **trước** `loadOwnedOffer`; bị khóa thì đi nhánh `superseded` có sẵn |
| `cancelAppointment` | Chỉ thêm kiểm vai trò. Không cần khóa bác sĩ vì `available` không còn đồng nghĩa với đặt được |
| `createSlot`, `updateSlot` | DA-R-11 |

### Giao diện

`availabilityView` gồm sáu khối:

| Khối | Nội dung |
| --- | --- |
| Chọn bác sĩ | Nhân viên: ban đầu chưa chọn ai, các khối khác ẩn. Bác sĩ: mặc định là chính mình; chọn đồng nghiệp thì chỉ còn ca và khoảng nghỉ, có nhãn "Chỉ xem", không có form và nút |
| Ca hằng tuần | Danh sách theo thứ; form thêm/sửa có các hàng giờ nghỉ thêm, xóa được |
| Mở khung giờ | Hai ô ngày, nút mở, dòng kết quả nêu số đã tạo và số bỏ qua theo từng lý do |
| Khoảng nghỉ | Form chọn trọn ngày hoặc theo giờ, lý do; danh sách nêu người khai và thời điểm, kèm nút hủy. Khoảng đã hủy có nhãn "Đã hủy", người hủy và thời điểm, không có nút |
| Tổng quan khung giờ | `renderRail`, bốn nhãn: Còn trống, Đã có lịch hẹn, Bị chặn, Khóa do nghỉ; thêm dấu "Trong khoảng nghỉ" khi khung có lịch hẹn |
| Lịch hẹn cần xử lý | Bác sĩ thấy ngày và giờ; nhân viên thấy thêm tên và số điện thoại |

Dữ liệu người dùng nhập, gồm lý do nghỉ, và tên người khai, người hủy luôn qua `escapeHtml`. Mỗi ô nhập có nhãn; nhãn tình trạng có chữ, không chỉ dựa
vào màu.

## Kiểm thử

| Tệp | Loại | Tiêu chí |
| --- | --- | --- |
| `schedule.test.js` | Đơn vị, không DB | Phần tính toán của 2.1, 2.2, 2.8; DA-BR-01, 05, 06 |
| `shifts.test.js` | API | 1.1–1.8, 1.10–1.15 |
| `open-slots.test.js` | API | 2.1–2.9, 2.11–2.15 |
| `time-off.test.js` | API | 3.1–3.6, 3.8–3.18 |
| `legacy-guards.test.js` | API | 4.1, 4.2, 4.4–4.17 |
| `overview.test.js` | API | 5.1–5.8 |
| `concurrency.test.js` | API đồng thời | 1.9, 2.10, 3.7, 4.3; DA-SC-04 với 20 lượt; hai người cùng hủy một khoảng nghỉ (phần đồng thời của DA-BR-22); trộn nhiều luồng và khẳng định không có 500 |
| `migration.test.js` | DB | Nâng cấp từ ràng buộc cũ có dữ liệu; chạy hai lần; tài khoản bác sĩ đã sửa không bị ghi đè |
| `tests/e2e/availability.spec.js` | Giao diện | 1.1, 2.1, 3.1, 3.13, 3.16, 4.4, 4.8, 5.1, 5.2, 5.4, 5.6, 5.9 |

Tiêu đề test mang mã, ví dụ `[DA-AC-3.2] [DA-BR-01] …`, theo cách bộ hồi quy đang làm.

Lưu ý khi viết test:

- Dùng ngày cách hôm nay ít nhất 7 ngày để tránh khung giờ mẫu, trừ DA-AC-2.7. Với 2.7, đọc giờ DB trước và sau lời gọi rồi
  suy ra số khung giờ mong đợi, để test không phụ thuộc thời điểm chạy.
- Kiểm "không đổi" bằng cách so dữ liệu trước và sau, không chỉ so mã lỗi.
- DA-AC-4.6 dựa vào bộ hồi quy cũ, cộng một test so response của bác sĩ không nghỉ trước và sau khi bác sĩ khác khai nghỉ.
- DA-AC-5.5 so **đúng tập khóa** của response, không chỉ kiểm vắng `reason`, và tìm chuỗi lý do trong toàn bộ nội dung trả về.
- DA-AC-3.15 gửi kèm `declaredBy`, `createdBy` giả trong body và kiểm người khai vẫn là tài khoản đang đăng nhập.
- DA-AC-4.17 so với lỗi của cùng yêu cầu khi chưa có khoảng nghỉ, thay vì chép cứng thông báo của PostgreSQL.
- DA-AC-5.9 chỉ kiểm ở E2E vì là nội dung màn hình; phần 8 tài khoản cũ đã có test hồi quy.
- DA-SC-08 được kiểm qua 3.15, 3.16, 5.4 và 5.5.
- DA-SC-01 (dưới 5 phút) đo bằng thao tác thật theo quickstart; không tự động hóa.

**Cổng chất lượng**: `npm run lint`, `npm run test:trace` (cổng cũ rồi cổng mới), `npm run test:coverage`, `npm run test:e2e`. CI
đã gọi đủ bốn lệnh ở cả hai tệp workflow.

## Rủi ro và cách lùi

| Rủi ro | Giảm nhẹ |
| --- | --- |
| Người viết mã sau quên khóa bác sĩ hoặc kiểm nghỉ trong cùng câu lệnh khóa | ADR-008 nêu hai quy tắc; test đồng thời bắt được. Bản thử bỏ khóa làm sót 47/200 lịch hẹn |
| Tiêu đề mới trùng "Lịch làm việc" làm hỏng E2E cũ | DA-R-18; chạy toàn bộ E2E cũ |
| Giao dịch mượn thêm kết nối từ pool | Mọi hàm gọi bên trong giao dịch nhận `client` |
| Trường nhạy cảm lộ cho đồng nghiệp khi mở rộng sau này | Bản rút gọn dựng từ danh sách trường cho phép; test so đúng tập khóa |
| Phải lùi về bản cũ | Theo suy luận, chưa thử: bản cũ chạy được trên schema mới vì chỉ thêm bảng và cột, nhưng sẽ liệt kê cả tài khoản bác sĩ ở `demo-users` và không còn khóa do nghỉ |

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| **Nguyên tắc I**: thêm mã 409 cho `POST /api/slots` và `PUT /api/slots/:id` (DA-FR-024) | Nhóm 11 chọn ngày 2026-12-30 qua DA-Q-03, khác đề xuất của AI. Nhân viên biết ngay bác sĩ nghỉ | Để thao tác thành công như cũ và khung giờ vẫn bị khóa: không chạm hợp đồng, nhưng nhân viên nhận kết quả "còn trống" cho khung giờ không đặt được. Phạm vi đã thu hẹp: chỉ khi có khoảng nghỉ giao nhau, xét sau mọi lỗi cũ |
| **Nguyên tắc V**: không có ràng buộc DB cho "mở khung giờ không tạo khung giờ chồng" (DA-BR-07) | Bảng `slots` phải tiếp tục nhận khung giờ chồng và ngược giờ (HT-GAP-05, test CHARACTERIZATION) | Ràng buộc chỉ cho khung giờ sinh từ lịch: việc nhân viên sửa giờ khung đó có thể va ràng buộc và nhận 500 mới, phá nguyên tắc I. Thay bằng khóa X trên bác sĩ và test đồng thời |
| **Nguyên tắc V**: không có ràng buộc DB cho "không có lịch hẹn mới trong khoảng nghỉ" (DA-FR-020) | Bất biến trải trên `appointments`, `slots`, `time_off` nên chỉ mục không biểu diễn được | Trigger: ADR-003 đã chọn không đặt luật nghiệp vụ trong DB. Thay bằng khóa S/X và test đồng thời |
