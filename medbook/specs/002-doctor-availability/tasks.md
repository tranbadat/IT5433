---

description: "Task list for Quản lý lịch làm việc và thời gian nghỉ của bác sĩ"
---

# Tasks: Quản lý lịch làm việc và thời gian nghỉ của bác sĩ

**Input**: Design documents from `/specs/002-doctor-availability/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/availability-api.md), [quickstart.md](./quickstart.md)

**Tests**: bắt buộc. Constitution VIII yêu cầu mỗi tiêu chí có test; mọi nhóm đều viết test **trước** mã.

**Organization**: theo user story trong spec, để mỗi story làm và kiểm được riêng.

**Trước T001**: `/speckit-analyze` không còn finding CRITICAL/HIGH (constitution, Gate 1).

## Format: `[ID] [P?] [Story?] (Agent) Mô tả`

- **[P]**: làm song song được: khác tệp, không chờ task nào chưa xong trong cùng nhóm.
- **[Story]**: US1…US5 ứng với DA-US-1…DA-US-5. Pha Setup, Foundational và Polish không có nhãn này.
- **(BE)**, **(UI)**, **(KT)**, **(RV)**: agent phụ trách, xem [Phân công cho agent](#phân-công-cho-agent).
- Đường dẫn tính từ thư mục `medbook/`. `../` là gốc kho git.

## Quy ước chung cho mọi task

1. **Đỏ trước, xanh sau.** Mỗi task test ghi "Phải đỏ trước khi làm Txxx". Chạy test, xem nó đỏ **vì thiếu chức năng** chứ không vì
   lỗi cú pháp, rồi mới viết mã. Test mô tả hành vi cũ phải giữ thì xanh sẵn; task nêu rõ những test đó.
2. **Tiêu đề test mang mã.** Ghi mã tiêu chí và mọi mã DA-BR đứng sau tiêu chí đó trong spec, ví dụ `[DA-AC-3.2] [DA-BR-01] …`. Test đơn vị và
   test DB chỉ gắn `[DA-BR-*]` hoặc `[DA-FR-*]`, không gắn `[DA-AC-*]`; nếu không, cổng truy vết sẽ tính nhầm là đã có test API.
   Không dùng `.only`, `.skip`, `.todo`.
3. **Commit theo pha, không commit khi đang đỏ.** Commit của mỗi agent chỉ tạo ở checkpoint, khi các lệnh dưới đều đạt.
   **Ngoại lệ khi implement**: test đỏ được commit riêng ngay trước commit mã, tiêu đề ghi `(đỏ)`, để lịch sử cho thấy test đi trước. Cổng pha vẫn phải
   đạt ở commit mã.
4. **Không sửa test cũ**: `tests/api.test.js`, `tests/waitlist.test.js`, `tests/regression/*.test.js`, các tệp `tests/e2e/*` đã có, `tests/helpers/harness.js`
   (ngoại lệ duy nhất: một dòng ở T057, nhóm đồng ý ngày 2026-12-30).
5. **Tài liệu trước, mã sau.** Thấy spec, plan hoặc hợp đồng sai hay thiếu thì dừng, sửa tài liệu qua đúng bước rồi mới sửa mã
   (constitution VII).

**Môi trường.** Node ≥ 20.10; DB chạy bằng `docker compose -p medbook-finalterm`, cổng 55432. Test xóa sạch DB mà nó nối tới, nên không
bao giờ để `DATABASE_URL` trỏ vào DB `medbook`.

```bash
export PATH=~/.nvm/versions/node/v20.16.0/bin:$PATH
export DATABASE_URL=postgres://medbook:medbook@localhost:55432/medbook_test                    # agent BE
# agent UI dùng DB riêng: .../medbook_test_e2e
```

**Lệnh checkpoint** (gọi tắt là *Cổng pha*):

```bash
npm run lint && npm run test:trace && npm test                                                  # mọi pha, agent BE
DATABASE_URL=postgres://medbook:medbook@localhost:55432/medbook_test_e2e npm run test:e2e        # mọi pha có giao diện, agent UI
git diff --stat main -- tests/api.test.js tests/waitlist.test.js 'tests/regression/*.test.js' \
  tests/e2e/auth.spec.js tests/e2e/patient.spec.js tests/e2e/staff.spec.js tests/e2e/theme.spec.js \
  tests/e2e/timezone.spec.js tests/e2e/fixtures.js                     # phải rỗng
git diff --stat main -- tests/helpers/harness.js     # chỉ một dòng, của T057
```

**Cổng truy vết mới chưa nối vào `npm run test:trace` cho tới T052.** Script ở T002 thoát lỗi khi còn thiếu bất kỳ DA-AC nào, nên nếu
nối sớm thì lint, CI và hook `pre-push` đỏ suốt các pha giữa. Trong lúc làm, chạy tay `node scripts/check-availability-trace.js` để xem mã
nào còn thiếu; mã của các story chưa làm được phép thiếu. Cổng cũ chỉ in cảnh báo với E2E mới chưa đăng ký vào manifest, không đỏ.

---

## Phase 1: Setup

**Purpose**: có mốc so sánh, công cụ đo độ phủ tiêu chí và helper test. Chưa đụng mã ứng dụng.

- [X] T001 (BE) Lấy mốc trước khi sửa: tạo DB `medbook_test` và `medbook_test_e2e` nếu chưa có, chạy `npm ci`, *Cổng pha* và E2E trên mã hiện tại theo `scripts/run-tests.js` và `playwright.config.js`.
  - Mã: DA-SC-06, DA-FR-029.
  - Xong khi: ghi lại trong báo cáo của agent số test cũ đạt (README ghi 154 test API, 34 E2E). Có test đỏ sẵn thì dừng và báo, không sửa test.
- [X] T002 [P] (BE) Viết cổng truy vết `scripts/check-availability-trace.js`: đọc mã DA-AC và DA-BR từ `specs/002-doctor-availability/spec.md`, đối chiếu tiêu đề test trong `tests/availability/*.test.js` và `tests/e2e/availability.spec.js`, ghi `test-results/traceability-availability.md`.
  - Mã: DA-R-19; constitution G1, G2.
  - Thoát mã 1 khi: có DA-AC hoặc DA-BR thiếu test; tiêu đề gắn mã không có trong spec; có `.only/.skip/.todo/.fixme`; không đọc được mã nào từ spec. Tiêu chí ở dòng E2E của bảng Kiểm thử trong plan phải có test E2E; mọi tiêu chí trừ DA-AC-5.9 phải có test trong `tests/availability/`.
  - Xong khi: chạy ngay thì đọc ra đúng 74 DA-AC, 26 DA-BR và thoát mã 1 vì chưa có test; `package.json` và `scripts/check-traceability.js` **chưa** bị sửa.
- [X] T003 [P] (BE) Viết helper `tests/helpers/availability.js`, dùng lại `tests/helpers/harness.js`.
  - Mã: DA-R-08, DA-BR-17; mục "Lưu ý khi viết test" của plan.
  - Gồm: tra mã tài khoản bác sĩ theo email; tìm ngày của một thứ, cách hôm nay ít nhất 7 ngày, theo giờ DB; tạo ca và khai nghỉ qua API; chèn khoảng nghỉ và ca bằng SQL (cho US2 kiểm được khi chưa có US3); tạo khung giờ, lịch hẹn, lượt chờ, đề xuất; chụp dữ liệu của một bác sĩ để so "không đổi"; chạy N lượt đồng thời.
  - Xong khi: lint đạt và `npm test` không coi tệp này là tệp test.

**Checkpoint**: *Cổng pha* xanh như mốc T001.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: bảng dữ liệu, vai trò bác sĩ, hàm thuần, khóa, biểu thức nghỉ, lỗi an toàn và khung màn hình bác sĩ.

**⚠️ CRITICAL**: chưa xong pha này thì chưa làm user story nào.

### Tests for Foundational ⚠️

- [X] T004 [P] (BE) Test migration và dữ liệu mẫu trong `tests/availability/migration.test.js`: nâng cấp từ schema cũ đang có dữ liệu; chạy migrate + seed hai lần; sáu tài khoản bác sĩ; tài khoản bác sĩ đã sửa không bị ghi đè; ràng buộc DB chặn ca chồng, giờ nghỉ chồng, khoảng nghỉ trùng, lượt khám ngoài 10–120, hủy mà thiếu người hủy.
  - Mã: DA-FR-025, DA-FR-033, DA-FR-035; DA-BR-02, 03, 04, 20, 22; DA-R-06, 07, 08, 21.
  - **Phải đỏ trước khi làm T009.** Xong khi: đỏ vì chưa có bảng.
- [X] T005 [P] (BE) Test vai trò bác sĩ trong `tests/availability/legacy-guards.test.js` (tệp mới): DA-AC-4.8 trên đủ các endpoint cũ, gồm hủy lịch hẹn với chính bác sĩ đó và dữ liệu không đổi; `demo-login` và `me` của bác sĩ có `doctorId`; tài khoản cũ giữ đúng năm khóa; `demo-users` vẫn 8 tài khoản.
  - Mã: DA-AC-4.8; DA-FR-003, DA-FR-029, DA-FR-035; DA-BR-16; [existing-endpoints.md](./contracts/existing-endpoints.md) mục 3.
  - **Phải đỏ trước khi làm T010.**
- [X] T006 [P] (BE) Test đơn vị, không DB, trong `tests/availability/schedule.test.js`: `parseTime`, `parseDate` (`25:99`, `24:00`, `2027-02-30`), `addDays`, `daysBetween`, `isoWeekday`, `planSlots` (8 khung; 7 khung khi nghỉ 10:00–10:15; nhiều ca; giờ nghỉ chiếm hết ca; phần dư; qua tháng, qua năm), `parseId`.
  - Mã: DA-FR-005, DA-FR-010, DA-FR-013; DA-BR-01, 02, 05, 06, 08. Phần tính của DA-AC-2.1, 2.2, 2.8 chỉ ghi trong chú thích.
  - **Phải đỏ trước khi làm T011.**
- [X] T007 [P] (BE) Test biểu thức khóa và khóa bác sĩ, gọi thẳng repository, trong `tests/availability/time-off.test.js` (tệp mới): bảng 15 khung giờ của DA-R-02; khoảng nghỉ đã hủy không khóa; khoảng nghỉ đã qua vẫn khóa; `lockForSchedule`, `lockBySlot` trả `null` khi không có; kiểm nghỉ sau khi chờ khóa thấy khoảng nghỉ vừa commit; `withTransaction` rollback khi lỗi và trả kết nối về pool.
  - Mã: DA-FR-018, DA-FR-020; DA-BR-01, 09, 10, 18; DA-R-02, 04.
  - **Phải đỏ trước khi làm T012.**
- [X] T008 [P] (BE) Test lỗi an toàn trong `tests/availability/shifts.test.js` (tệp mới): body JSON hỏng gửi tới `/api/availability/*` → 400 `Dữ liệu gửi lên không đọc được`; cùng body tới `/api/slots` giữ lỗi cũ; lỗi không lường trước (gây bằng header mã người dùng vượt giới hạn integer) → 500 `Lỗi máy chủ`, không lộ PostgreSQL; bệnh nhân gọi → 403; thiếu header → 401.
  - Mã: DA-FR-002, DA-FR-028, DA-FR-029, DA-FR-030; DA-R-16.
  - **Phải đỏ trước khi làm T013.**

### Implementation for Foundational

- [X] T009 (BE) Thêm ba bảng, `users.doctor_id`, nới `users_role_check` trong `src/db/migrate.js`; thêm sáu tài khoản bác sĩ (chèn khi email chưa có và bác sĩ chưa có tài khoản nào, đặt sau `setval`, không `do update`) và ba bảng mới vào `truncate` trong `src/db/seed.js`.
  - Mã: DA-FR-025, DA-FR-033, DA-FR-035; DA-BR-02, 03, 04, 20, 22; data-model mục 1–4.
  - Xong khi: T004 xanh; `npm run db:migrate && npm run db:seed` chạy hai lần không lỗi.
- [X] T010 (BE) Đọc `doctor_id` và lọc `demo-users` trong `src/repositories/userRepository.js`; chỉ bác sĩ có khóa `doctorId`, kể cả ở `listDemoUsers` và `authenticateByHeader`, trong `src/services/authService.js`; **vá lỗ hổng hủy lịch**: `cancelAppointment` trong `src/services/appointmentService.js` chỉ nhận vai trò `patient`, `staff`.
  - Mã: DA-FR-003, DA-FR-029; DA-BR-16; DA-AC-4.8; DA-R-09, 10. Chờ T009.
  - Xong khi: T005 xanh; `tests/regression/auth-rbac.test.js` và `cancel-confirm.test.js` xanh.
- [X] T011 [P] (BE) Viết hàm thuần `src/utils/schedule.js` và thêm `parseId` vào `src/utils/validate.js`.
  - Mã: DA-FR-005, DA-FR-010, DA-FR-013, DA-FR-030; DA-BR-01, 05, 06; DA-R-13.
  - Xong khi: T006 xanh; `schedule.js` không đọc đồng hồ và không `require` DB.
- [X] T012 (BE) Thêm `withTransaction` vào `src/db/pool.js`; tạo `src/repositories/timeOffSql.js`; thêm `lockForSchedule`, `lockBySlot` vào `src/repositories/doctorRepository.js` và `isBlockedByTimeOff` vào `src/repositories/slotRepository.js`.
  - Mã: DA-FR-008, DA-FR-015, DA-FR-018, DA-FR-020; DA-BR-01, 09, 10, 18; DA-R-02, 04, 05. Chờ T009.
  - Xong khi: T007 xanh; không còn nơi nào khác trong `src/` tự viết điều kiện giao khoảng nghỉ.
- [X] T013 [P] (BE) Tạo `src/middleware/safeErrors.js` và `src/routes/availability.routes.js` (chỉ `demoAuth` và `requireRole("doctor", "staff")`); gắn cả hai trong `server.js`, sau các route cũ và trước bộ xử lý 404, lỗi chung.
  - Mã: DA-FR-002, DA-FR-028, DA-FR-030; DA-R-15, 16.
  - Xong khi: T008 xanh; bộ xử lý lỗi chung không đổi.
- [X] T014 [P] (UI) Test E2E cho đăng nhập bác sĩ trong `tests/e2e/availability.spec.js` (tệp mới): DA-AC-5.9 (sáu email hiện ở màn hình đăng nhập, đăng nhập được, ô chọn nhanh vẫn 8 tài khoản, số liệu ghi 3 vai trò và 14 tài khoản) và phần giao diện của DA-AC-4.8 (bác sĩ không thấy lịch hẹn hay nút của nhân viên, bệnh nhân).
  - Mã: DA-AC-5.9, DA-AC-4.8; DA-FR-003, DA-FR-035; DA-BR-16.
  - **Phải đỏ trước khi làm T015.**
- [X] T015 (UI) Dựng khung màn hình bác sĩ: khối "Tài khoản bác sĩ" và `<section id="availabilityView">` trong `public/index.html`; điều hướng và tải dữ liệu theo ba vai trò trong `public/js/main.js`; nhãn "Bác sĩ" trong `public/js/state.js`; CSS trong `public/styles.css`.
  - Mã: DA-FR-003, DA-FR-035; DA-R-09, 18. Cần T010 để chạy E2E.
  - Tránh phá E2E cũ: không tiêu đề nào chứa "Lịch làm việc" hay "Đăng nhập"; khối email nằm ngoài mọi `<label>` và không có nhãn chứa "Email", "Mật khẩu", "Tài khoản có sẵn", "Ngày khám", "Tên bác sĩ" (E2E cũ dùng `getByLabel` trên cả trang); không dùng nút tên đúng bằng "Hủy".
  - Xong khi: T014 và toàn bộ E2E cũ xanh.

**Checkpoint**: *Cổng pha* xanh. Đăng nhập được bằng sáu tài khoản bác sĩ; chức năng cũ không đổi. Commit.

---

## Phase 3: User Story 1 - DA-US-1: Bác sĩ thiết lập lịch làm việc hằng tuần (Priority: P1)

**Goal**: thêm, sửa, xóa, xem ca hằng tuần kèm giờ nghỉ giữa ca, do bác sĩ hoặc nhân viên làm.

**Independent Test**: khai một ca có giờ nghỉ giữa ca rồi xem lại. Không cần khung giờ hay lịch hẹn.

**`GET /api/availability` lớn dần theo pha**: US1 trả `doctor`, `from`, `to`, `canEdit`, `shifts`; US3 thêm `timeOff`; US5 thêm `slots`,
`affectedAppointments` và bản rút gọn cho đồng nghiệp. Trước US5, bác sĩ xem người khác nhận 403. Giao diện ẩn khối nào mà response không có
khóa tương ứng.

### Tests for User Story 1 ⚠️

- [X] T016 [US1] (BE) Test khai ca và kiểm dữ liệu trong `tests/availability/shifts.test.js`: DA-AC-1.1 đến 1.8 và 1.15; thêm sửa ca khiến giờ nghỉ rơi ra ngoài → 400; ca 08:00–08:20 với lượt khám 30 phút → 400 (chứng minh vế "không dài hơn ca"); giờ nghỉ giữa ca ngược giờ → 400.
  - Mã: DA-FR-001, 004, 005, 006, 007, 030; DA-BR-01, 02, 03, 04, 11.
  - DA-AC-1.8 ở pha này dựng khung giờ bằng `POST /api/slots`; T025 kiểm lại bằng khung giờ mở từ ca.
  - **Phải đỏ trước khi làm T019, T020, T021.**
- [X] T017 [US1] (BE) Test quyền và nhân viên làm thay trong `tests/availability/shifts.test.js`: DA-AC-1.10 đến 1.14; thêm sửa ca đã bị xóa → 404. Mỗi ca bị từ chối so dữ liệu trước và sau.
  - Mã: DA-FR-001, 002, 008, 030, 031; DA-BR-16, 26.
  - **Phải đỏ trước khi làm T020, T021.**
- [X] T018 [P] [US1] (BE) Test đồng thời hai lần thêm ca chồng nhau, lặp nhiều lượt, trong `tests/availability/concurrency.test.js` (tệp mới): DA-AC-1.9, đúng một 201, một 409, không có 500.
  - Mã: DA-FR-008; DA-BR-02; DA-R-04, 06.
  - **Phải đỏ trước khi làm T020.**

### Implementation for User Story 1

- [X] T019 [US1] (BE) Tạo `src/repositories/availabilityRepository.js` với phần ca và giờ nghỉ: đọc lịch tuần, tìm ca chồng, tìm theo mã, thêm, thay cả cụm, xóa. Hàm chạy trong giao dịch nhận `client`.
  - Mã: DA-FR-004, 006, 007; DA-BR-02, 03, 11; DA-R-14.
  - Xong khi: lint đạt; mọi câu SQL dùng `$n`; không có mã HTTP hay luật nghiệp vụ trong repository; không câu nào ghi vào `slots`.
- [X] T020 [US1] (BE) Tạo `src/services/availabilityService.js`: `resolveEditableDoctorId`, `validateShift`, `saveShift`, `deleteShift`, `getOverview` (phần ca). Khóa X bác sĩ trước, kiểm chồng sau; đổi `23P01` thành 409.
  - Mã: DA-FR-001, 002, 004, 005, 006, 007, 008, 030, 031; DA-BR-02, 03, 04, 11, 16, 26; DA-R-05, 14, 15.
  - Xong khi: T018 xanh (sau T021); service không gọi service khác.
- [X] T021 [US1] (BE) Thêm `GET /`, `POST /shifts`, `PUT /shifts/:id`, `DELETE /shifts/:id` vào `src/routes/availability.routes.js`.
  - Mã: DA-FR-001, 004, 028, 030, 031; [availability-api.md](./contracts/availability-api.md).
  - Xong khi: T016, T017, T018 xanh; thông báo và thứ tự lỗi đúng hợp đồng.
- [X] T022 [P] [US1] (UI) Test E2E DA-AC-1.1 trong `tests/e2e/availability.spec.js`: bác sĩ khai ca có giờ nghỉ rồi thấy lại sau khi tải lại trang; nhân viên phải chọn bác sĩ trước.
  - Mã: DA-AC-1.1; DA-FR-001, 004, 006, 031.
  - **Phải đỏ trước khi làm T023.**
- [X] T023 [US1] (UI) Tạo `public/js/views/availability.js` với khối chọn bác sĩ và khối "Ca hằng tuần"; nối trong `public/js/main.js`, `public/index.html`; CSS hàng giờ nghỉ trong `public/styles.css`.
  - Mã: DA-FR-001, 004, 006, 031; DA-R-18. Cần T021 để chạy E2E.
  - Xong khi: T022 xanh; dữ liệu người dùng nhập qua `escapeHtml`; mỗi ô nhập có nhãn.

**Checkpoint**: DA-US-1 dùng được riêng. *Cổng pha* xanh. Commit.

---

## Phase 4: User Story 2 - DA-US-2: Bác sĩ mở khung giờ có thể đặt khám từ lịch làm việc (Priority: P1) 🎯 MVP

**Goal**: mở khung giờ hàng loạt từ ca; bệnh nhân đặt được bằng chức năng cũ.

**Independent Test**: có ca thứ Hai, mở một ngày thứ Hai, đăng nhập bệnh nhân rồi đặt một khung.

### Tests for User Story 2 ⚠️

- [X] T024 [US2] (BE) Test số khung giờ tạo và bỏ qua trong `tests/availability/open-slots.test.js` (tệp mới): DA-AC-2.1 đến 2.6, 2.13, 2.15; thêm khung giờ tay bị ngược 10:00–09:00 → khung 10:00–10:30 bị bỏ qua vì chồng. Khoảng nghỉ chèn bằng SQL qua helper để không phụ thuộc US3.
  - Mã: DA-FR-001, 009, 010, 011, 012, 014; DA-BR-01, 05, 06, 07, 09, 16, 18, 24.
  - **Phải đỏ trước khi làm T027.**
- [X] T025 [US2] (BE) Test giới hạn, quyền và tác động trong `tests/availability/open-slots.test.js`: DA-AC-2.7, 2.8, 2.9, 2.11, 2.12, 2.14; kiểm lại DA-AC-1.8 bằng khung giờ mở từ ca; lỗi giữa chừng thì không giữ khung nào (gây lỗi bằng ràng buộc tạm trên `slots`, gỡ trong `finally`).
  - Mã: DA-FR-002, 007, 012, 013, 014, 023, 030, 031; DA-BR-08, 11, 15, 16, 17.
  - DA-AC-2.7: đọc giờ DB trước và sau lời gọi rồi suy ra số khung mong đợi.
  - **Phải đỏ trước khi làm T027.**
- [X] T026 [P] [US2] (BE) Test đồng thời hai lần mở cùng khoảng ngày trong `tests/availability/concurrency.test.js`: DA-AC-2.10, không cặp khung giờ nào chồng nhau.
  - Mã: DA-FR-015; DA-BR-07; DA-SC-03.
  - **Phải đỏ trước khi làm T027.**

### Implementation for User Story 2

- [X] T027 [US2] (BE) Mở khung giờ: `insertPlannedSlots` (một câu SQL, `unnest`, phân loại `past` → `timeOff` → `overlap`) trong `src/repositories/availabilityRepository.js`; `openSlots` trong `src/services/availabilityService.js`; `POST /slots` trong `src/routes/availability.routes.js`.
  - Mã: DA-FR-001, 009 đến 015, 031; DA-BR-06, 07, 08, 11, 15, 17, 24; DA-R-13.
  - Xong khi: T024, T025, T026 xanh; `openSlots` không gọi `slotService` hay `offerService`.
- [X] T028 [P] [US2] (UI) Test E2E DA-AC-2.1 trong `tests/e2e/availability.spec.js`: bác sĩ mở một ngày, thấy kết quả 8 khung; bệnh nhân thấy và đặt được một khung.
  - Mã: DA-AC-2.1; DA-FR-009, 014.
  - **Phải đỏ trước khi làm T029.**
- [X] T029 [US2] (UI) Khối "Mở khung giờ" trong `public/js/views/availability.js` và `public/index.html`: hai ô ngày, dòng kết quả nêu số tạo và số bỏ qua theo từng lý do, câu báo không có ca.
  - Mã: DA-FR-009, 014; DA-R-18. Cần T027 để chạy E2E.
  - Xong khi: T028 xanh.

**Checkpoint**: MVP: khai ca, mở khung giờ, bệnh nhân đặt được. *Cổng pha* xanh. Commit.

---

## Phase 5: User Story 3 - DA-US-3: Bác sĩ khai ngày nghỉ và thời gian nghỉ theo ngày (Priority: P2)

**Goal**: khai và hủy khoảng nghỉ; khung giờ giao khoảng nghỉ không đặt được; ghi người khai, người hủy.

**Independent Test**: dùng khung giờ nhân viên tạo tay, khai nghỉ, rồi kiểm bằng tài khoản bệnh nhân. Không cần ca.

### Tests for User Story 3 ⚠️

- [X] T030 [US3] (BE) Test tác động lên khung giờ trong `tests/availability/time-off.test.js`: DA-AC-3.1 đến 3.4, 3.12, 3.18. Kiểm cả hai danh sách khung giờ trống, `availableSlots` và lỗi khi đặt thẳng giống hệt khung giờ đã có người đặt.
  - Mã: DA-FR-016, 018; DA-BR-01, 09, 18, 20; DA-SC-02 (đường đặt trực tiếp).
  - **Phải đỏ trước khi làm T034, T036.**
- [X] T031 [US3] (BE) Test khai và hủy trong `tests/availability/time-off.test.js`: DA-AC-3.5, 3.6, 3.8, 3.9, 3.10, 3.13; thêm khai nghỉ hôm nay khi đã qua giờ bắt đầu nhưng chưa hết giờ → nhận; nghỉ ngoài ca → nhận; hủy nghỉ không tạo đề xuất; lý do 200 ký tự → nhận, 201 ký tự → 400; nghỉ theo giờ kết thúc 24:00 → 400; nghỉ theo giờ trên nhiều ngày → 400.
  - Mã: DA-FR-001, 016, 017, 019, 021, 023; DA-BR-10, 12, 15, 16, 20; DA-SC-04.
  - **Phải đỏ trước khi làm T035, T036.**
- [X] T032 [US3] (BE) Test quyền, người khai và người hủy trong `tests/availability/time-off.test.js`: DA-AC-3.11, 3.14 đến 3.17; thêm khai, hủy rồi khai lại đúng khoảng đó → hai dòng, mỗi dòng có người khai riêng.
  - Mã: DA-FR-002, 021, 030, 031, 033, 034; DA-BR-16, 20, 22; DA-SC-07, 08.
  - **Phải đỏ trước khi làm T035, T036.**
- [X] T033 [P] [US3] (BE) Test đồng thời trong `tests/availability/concurrency.test.js`: DA-AC-3.7 với 20 lượt đặt lịch × khai nghỉ, không lịch hẹn nào bị sót; hai người cùng hủy một khoảng nghỉ → một lần thành công và người hủy khớp lần đó; hai yêu cầu khai **cùng một khoảng nghỉ** đồng thời, 20 lượt → đúng một 201, một 409, một dòng còn hiệu lực, không 500 (constitution VIII, chỉ mục `one_active_time_off_per_period`); hai lần sửa cùng một ca đồng thời → cả hai thành công, ca cuối nguyên vẹn theo một trong hai yêu cầu.
  - Mã: DA-FR-017, 020, 033; DA-BR-09, 20, 22, 26; DA-SC-04.
  - **Phải đỏ trước khi làm T034, T036.**

### Implementation for User Story 3

- [X] T034 [US3] (BE) Áp khóa do nghỉ cho đường đọc và đặt lịch: `listAvailable`, `listAvailableByDoctor` trong `src/repositories/slotRepository.js`; `availableSlots` trong `src/repositories/doctorRepository.js`; `bookAppointment` trong `src/services/appointmentService.js` khóa S bác sĩ **trước** slot, kiểm nghỉ bằng câu lệnh riêng **sau** khi khóa.
  - Mã: DA-FR-018, 020, 028, 029; DA-BR-09, 10, 18; DA-R-02, 04, 05.
  - Xong khi: test cũ về đặt lịch và danh mục xanh; `availableSlots` vẫn là chuỗi; `GET /api/slots` của nhân viên không đổi.
- [X] T035 [US3] (BE) Thêm phần khoảng nghỉ vào `src/repositories/availabilityRepository.js`: thêm, hủy bằng một câu cập nhật có điều kiện, đọc lại theo mã, danh sách theo khoảng ngày kèm tên và vai trò người khai, người hủy, lịch hẹn nằm trong khoảng vừa khai.
  - Mã: DA-FR-019, 021, 033, 034; DA-BR-17, 20, 22; DA-R-03, 21.
  - Xong khi: lint đạt; hủy là đúng một câu `update … returning`; điều kiện giao khoảng nghỉ lấy từ `timeOffSql.js`; không trả `id` hay email của người khai.
- [X] T036 [US3] (BE) Thêm `declareTimeOff`, `cancelTimeOff`, khóa `timeOff` của `getOverview` vào `src/services/availabilityService.js`; `POST /time-off`, `POST /time-off/:id/cancel` vào `src/routes/availability.routes.js`. Người khai, người hủy lấy từ `user.id`; bác sĩ chỉ nhận ngày và giờ của lịch hẹn, nhân viên nhận thêm tên và số điện thoại.
  - Mã: DA-FR-001, 002, 016, 017, 019, 020, 021, 030, 031, 033, 034; DA-BR-12, 15, 16, 20, 22; DA-R-05, 21.
  - Xong khi: T030 đến T033 xanh; `23505` thành 409, không lộ PostgreSQL.
- [X] T037 [P] [US3] (UI) Test E2E DA-AC-3.1, 3.13, 3.16 trong `tests/e2e/availability.spec.js`; lý do nghỉ chứa thẻ HTML phải hiện thành chữ.
  - Mã: DA-AC-3.1, 3.13, 3.16; DA-FR-016, 018, 019, 021, 033, 034; DA-BR-09, 12, 16, 22; DA-SC-08.
  - **Phải đỏ trước khi làm T038.**
- [X] T038 [US3] (UI) Khối "Khoảng nghỉ" trong `public/js/views/availability.js`, `public/index.html`: form trọn ngày hoặc theo giờ, lý do, danh sách có người khai và thời điểm, nút "Hủy khoảng nghỉ", nhãn "Đã hủy" kèm người hủy, danh sách lịch hẹn vừa bị ảnh hưởng.
  - Mã: DA-FR-016, 019, 021, 034; DA-BR-12, 22; DA-R-18. Cần T036 để chạy E2E.
  - Xong khi: T037 xanh.

**Checkpoint**: DA-US-3 dùng được riêng. *Cổng pha* xanh. Commit.

---

## Phase 6: User Story 4 - DA-US-4: Khoảng nghỉ được giữ vững trước các chức năng đang có (Priority: P2)

**Goal**: hủy lịch, danh sách chờ, sửa và tạo khung giờ, khởi động lại đều tôn trọng khoảng nghỉ.

**Independent Test**: có khoảng nghỉ, một lịch hẹn trong đó và một người chờ phù hợp; hủy lịch hẹn thì khung giờ vẫn khóa, không ai được mời.

DA-AC-4.8 đã làm ở T005, T010. DA-AC-4.16 làm ở pha US5 (T045), vì khẳng định cuối của nó đọc danh sách lịch hẹn cần xử lý.

### Tests for User Story 4 ⚠️

- [X] T039 [US4] (BE) Test hủy lịch, danh sách chờ và khởi động lại trong `tests/availability/legacy-guards.test.js`: DA-AC-4.1, 4.2, 4.5, 4.7; thêm từ chối đề xuất và đề xuất hết hạn trên khung giờ bị khóa không sinh đề xuất mới; đề xuất đã quá hạn chưa quét vẫn thành `expired`; ca và giờ nghỉ giữa ca còn nguyên sau khi khởi động lại.
  - Mã: DA-FR-018, 022, 023, 025; DA-BR-10, 13, 14; DA-SC-02 (sau hủy lịch, đồng ý đề xuất, khởi động lại), DA-SC-05.
  - **Phải đỏ trước khi làm T043**: DA-AC-4.1, 4.2 và hai ca thêm. DA-AC-4.5, 4.7 xanh sẵn sau US3.
- [X] T040 [US4] (BE) Test thao tác của nhân viên trên khung giờ trong `tests/availability/legacy-guards.test.js`: DA-AC-4.4, 4.6, 4.9 đến 4.15, 4.17; thêm vừa sửa giờ vừa mở lại trong một yêu cầu (cả hai chiều), và đặt "còn trống" cho khung giờ vốn trống nhưng bị khóa → 409.
  - Mã: DA-FR-021, 023, 024, 029, 030; DA-BR-01, 09, 10, 14, 19; DA-SC-02 (đường của nhân viên).
  - DA-AC-4.17 so với lỗi của cùng yêu cầu khi chưa có khoảng nghỉ.
  - **Phải đỏ trước khi làm T044**: DA-AC-4.4, 4.9, 4.14, 4.15. DA-AC-4.6, 4.10 đến 4.13, 4.17 mô tả hành vi cũ nên xanh sẵn và phải xanh cả trước lẫn sau T044.
- [X] T041 [P] [US4] (BE) Test đồng thời trong `tests/availability/concurrency.test.js`: DA-AC-4.3 lặp nhiều lượt; trộn đặt, hủy, đồng ý, quét hết hạn, khai nghỉ, mở khung giờ, sửa khung giờ trên cùng bác sĩ → không 500, không bế tắc, không đề xuất mở trên khung giờ bị khóa.
  - Mã: DA-FR-020, 023; DA-BR-14; DA-SC-05; DA-R-05.
  - **Phải đỏ trước khi làm T043.** Ca trộn nhiều luồng chỉ xanh hẳn sau T044.
- [X] T042 [P] [US4] (UI) Test E2E DA-AC-4.4 trong `tests/e2e/availability.spec.js`: nhân viên bấm "Mở lại" ở màn hình cũ và thấy thông báo bác sĩ nghỉ, khung giờ không đổi.
  - Mã: DA-AC-4.4; DA-FR-024; DA-BR-19.
  - **Phải đỏ trước khi làm T044.** Màn hình cũ đã hiện lỗi API bằng toast nên không có task mã giao diện.

### Implementation for User Story 4

- [X] T043 [US4] (BE) Danh sách chờ: `findSlotId`, `supersedeBlockedByTimeOff`, quét hết hạn theo `id` tăng dần trong `src/repositories/offerRepository.js`; `triggerForSlot` và `acceptOffer` khóa S bác sĩ trước tiên rồi kiểm nghỉ trong `src/services/offerService.js`; `declareTimeOff` trong `src/services/availabilityService.js` đóng đề xuất cùng giao dịch.
  - Mã: DA-FR-020, 022, 023, 029; DA-BR-13, 14; DA-R-05, 12.
  - Xong khi: T039 và DA-AC-4.3 của T041 xanh; `tests/waitlist.test.js` xanh; `availabilityService` gọi `offerRepository`, không gọi `offerService`.
- [X] T044 [US4] (BE) `createSlot`, `updateSlot` trong `src/services/slotService.js` chạy trong giao dịch, khóa X bác sĩ, ghi trước kiểm sau, 409 `Bác sĩ nghỉ trong khoảng giờ này`, đóng đề xuất khi giờ mới rơi vào khoảng nghỉ; cho `createSlot`, `updateSlot` của `src/repositories/slotRepository.js` và `countActiveBySlot` của `src/repositories/appointmentRepository.js` nhận `client`.
  - `findDetailedById` đọc qua pool nên không thấy dữ liệu chưa commit: đọc chi tiết **sau commit**, hoặc cho hàm nhận `client`. Làm sai thì `slot-management.test.js` đỏ (POST trả `null`, PUT trả dữ liệu cũ).
  - Mã: DA-FR-023, 024, 029; DA-BR-14, 19; DA-R-11; [existing-endpoints.md](./contracts/existing-endpoints.md) mục 1. Chờ T043.
  - Không báo lỗi mới khi không tìm thấy bác sĩ hay khung giờ lúc khóa: để câu lệnh cũ sinh đúng lỗi cũ. `src/routes/doctors.routes.js` không đổi.
  - Xong khi: T040, toàn bộ T041 và T042 xanh; `tests/regression/slot-management.test.js` và `tests/api.test.js` xanh.

**Checkpoint**: khoảng nghỉ đứng vững qua cả năm đường của DA-SC-02. *Cổng pha* xanh. Commit.

---

## Phase 7: User Story 5 - DA-US-5: Xem tổng hợp lịch của bác sĩ và lịch hẹn cần xử lý (Priority: P3)

**Goal**: tổng quan khung giờ và lịch hẹn cần xử lý; bác sĩ xem lịch đồng nghiệp ở dạng rút gọn.

**Independent Test**: chuẩn bị ca, khoảng nghỉ, khung giờ, lịch hẹn; đăng nhập lần lượt ba vai trò rồi đối chiếu.

DA-AC-5.9 đã làm ở T014, T015.

### Tests for User Story 5 ⚠️

- [X] T045 [US5] (BE) Test tổng quan trong `tests/availability/overview.test.js` (tệp mới): DA-AC-5.1 đến 5.4, 5.7, 5.8; và DA-AC-4.16 trong `tests/availability/legacy-guards.test.js`.
  - Mã: DA-FR-024, 026, 027, 028; DA-BR-23, 25.
  - **Phải đỏ trước khi làm T047, T048.** DA-AC-5.4 xanh sẵn từ T013 và T034.
- [X] T046 [US5] (BE) Test xem lịch đồng nghiệp trong `tests/availability/overview.test.js`: DA-AC-5.5 (so **đúng tập khóa**, tìm chuỗi lý do trong toàn bộ response), DA-AC-5.6 cho mọi endpoint ghi; bác sĩ không tồn tại → 404; khoảng ngày sai → 400 theo hợp đồng.
  - Mã: DA-FR-002, 030, 032; DA-BR-16, 21; DA-SC-07, 08.
  - **Phải đỏ trước khi làm T048**: DA-AC-5.5. DA-AC-5.6 phần API xanh sẵn và phải giữ xanh sau T048.

### Implementation for User Story 5

- [X] T047 [US5] (BE) Thêm `listSlotStates` (biểu thức `case` theo thứ tự `booked`, `timeOff`, `blocked`, `available`, kèm `inTimeOff`) và `listAffectedAppointments` (từ hôm nay, không theo khoảng ngày xem) vào `src/repositories/availabilityRepository.js`.
  - Mã: DA-FR-026, 027; DA-BR-23, 25; DA-R-17.
  - Xong khi: lint đạt; hai hàm dùng biểu thức của `timeOffSql.js` và `current_date` của DB; `GET /api/slots` cũ không đổi.
- [X] T048 [US5] (BE) Hoàn tất `getOverview` trong `src/services/availabilityService.js`: `resolveViewTarget`, `toColleagueTimeOff` dựng từ danh sách trường cho phép, thêm `slots` và `affectedAppointments`; cập nhật `GET /` trong `src/routes/availability.routes.js` nếu cần.
  - Mã: DA-FR-002, 026, 027, 032; DA-BR-16, 21, 23, 25; DA-R-15, 22.
  - Xong khi: T045, T046 xanh; với đồng nghiệp không chạy truy vấn khung giờ và lịch hẹn; `resolveViewTarget` chỉ dùng cho `GET`.
- [X] T049 [P] [US5] (UI) Test E2E DA-AC-5.1, 5.2, 5.4, 5.6 trong `tests/e2e/availability.spec.js`.
  - Mã: DA-AC-5.1, 5.2, 5.4, 5.6; DA-FR-002, 026, 027, 028, 032; DA-BR-16, 21.
  - **Phải đỏ trước khi làm T050**: DA-AC-5.1, 5.2, 5.6. DA-AC-5.4 có thể xanh sẵn.
- [X] T050 [US5] (UI) Khối "Tổng quan khung giờ", "Lịch hẹn cần xử lý" và chế độ "Chỉ xem" trong `public/js/views/availability.js`, `public/index.html`, `public/styles.css`; cho bác sĩ chọn đồng nghiệp.
  - Mã: DA-FR-026, 027, 032; DA-BR-21, 23; DA-R-18. Cần T048 để chạy E2E.
  - Xong khi: T049 xanh; tình trạng khung giờ có chữ, không chỉ dựa vào màu; xem đồng nghiệp thì không có form hay nút.

**Checkpoint**: đủ năm story. `node scripts/check-availability-trace.js` thoát mã 0. *Cổng pha* xanh. Commit.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T051 [P] (KT) Cập nhật tài liệu kỹ thuật: tạo `doc/adr/008-time-off-derived-lock.md` (DA-R-01, DA-R-04 và hai quy tắc khóa) và thêm dòng vào `doc/adr/README.md`; bảng và cột mới trong `doc/data-model.md`; luồng đặt, hủy, sửa khung giờ trong `doc/backend-flows.md`; cổng mới trong `doc/cicd.md`; tài khoản bác sĩ, chức năng và số test trong `../README.md`.
  - Mã: DA-FR-035; constitution VI, VII.
  - Xong khi: số test lấy từ lần chạy thật; lệnh trong tài liệu chạy được.
- [X] T052 (KT) **Bật cổng truy vết mới**: `test:trace` trong `package.json` gọi script cũ `&&` `scripts/check-availability-trace.js`; trong `.github/workflows/ci.yml` và `../.github/workflows/medbook-ci.yml`, sửa nhãn bước, tải thêm `test-results/traceability-availability.md`, chạy migrate + seed hai lần.
  - Mã: DA-R-19; DA-FR-025; constitution G1, G2. Chờ T046, T050.
  - Xong khi: `npm run test:trace` xanh; thử đổi tạm một mã trong tiêu đề test thì lệnh đỏ, rồi hoàn nguyên; hai tệp workflow vẫn khớp nhau; `dependencies` không đổi.
- [X] T053 (KT) Kiểm toàn bộ: *Cổng pha*, `npm run test:coverage`, `npm run test:e2e`, rồi làm hết `specs/002-doctor-availability/quickstart.md` trên `docker compose -p medbook-finalterm up --build`, gồm bấm giờ DA-SC-01, giao diện tối và cửa sổ hẹp.
  - Mã: DA-SC-01 đến DA-SC-08; DA-FR-025, DA-FR-029. Chờ T052.
  - Xong khi: báo cáo kèm lệnh và đầu ra; tệp mới trong `src/` phủ ít nhất 80% dòng; `git diff` của test cũ rỗng. Phần nào chưa thử được thì ghi rõ.
  - **Còn lại**: bấm giờ DA-SC-01 cần một người thực hiện; máy chỉ kiểm được phần chức năng (5 ca, 4 tuần, 140 khung).
- [X] T054 (RV) Rà soát độc lập toàn bộ `git diff main` về đúng sai, bảo mật và constitution, bởi agent không viết mã: thứ tự khóa, tham số hóa SQL trong `src/repositories/timeOffSql.js`, quyền sở hữu ở service, `escapeHtml`, trường lộ cho đồng nghiệp. Agent BE và UI sửa trong tệp của mình. Sau khi duyệt test, đăng ký E2E mới vào `tests/regression/manifest.json` bằng `node scripts/check-traceability.js --update-manifest`.
  - Mã: constitution G3, G5; DA-R-19. Chờ T053.
  - Xong khi: không còn lỗi CRITICAL/HIGH; diff của manifest chỉ có dòng thêm; *Cổng pha* và E2E chạy lại xanh.
  - **Kết quả**: hai agent độc lập, không có CRITICAL/HIGH; 2 MEDIUM (test thiếu) và các LOW đáng sửa đã xử lý ở `5de4646`, `a931820`,
    `d9983d4`, `f1d997a`, `3390cf1`. Để lại: header mã người dùng quá lớn trả 500 (HT-GAP-06), hiệu năng mở khung giờ khi bảng lớn.
- [X] T055 (RV) Chạy lại `/speckit-analyze`, chạy `/speckit-converge`, rồi lập `specs/002-doctor-availability/checklists/pre-merge.md` bằng `/speckit-checklist` theo mẫu của tính năng 001.
  - Mã: constitution Gate 1, Gate 3, G8. Chờ T051, T054.
  - Xong khi: spec, plan, tasks và mã khớp nhau; việc còn thiếu do converge thêm vào cuối tệp này đã làm xong; checklist trước merge đạt 100%. Merge là quyết định của người.
  - **Kết quả**: Gate 1 đạt sau T056 và DA-Q-13, DA-Q-14. Checklist trước merge còn mục mở cần con người, xem `checklists/pre-merge.md`; T055 xong phần
    của agent, chưa được merge.
  - Tệp giao diện nêu ở T023, T029, T038, T050 về sau được tách thành sáu tệp `public/js/views/availability*.js`, xem plan.

---

## Bảng truy vết

Mã FR và BR của từng tiêu chí lấy từ dấu ngoặc cuối tiêu chí trong spec. Cột "Task test" gồm cả test đơn vị và test DB.

### Yêu cầu → tiêu chí → test → mã

| Yêu cầu | Tiêu chí (DA-AC-) | Task test | Task mã |
| --- | --- | --- | --- |
| DA-FR-001 | 1.1, 1.11, 2.13, 3.13 | T016, T017, T022, T024, T031, T037 | T020, T021, T023, T027, T036 |
| DA-FR-002 | 1.10, 1.11, 2.12, 3.11, 5.6 | T008, T017, T025, T032, T046, T049 | T013, T020, T036, T048 |
| DA-FR-003 | 4.8, 5.9 | T005, T014 | T010, T015 |
| DA-FR-004 | 1.1 | T016, T022 | T019, T020, T021, T023 |
| DA-FR-005 | 1.2, 1.3, 1.4, 1.7, 1.15 | T006, T016 | T011, T020 |
| DA-FR-006 | 1.5, 1.6 | T016 | T019, T020, T023 |
| DA-FR-007 | 1.8 | T016, T025 | T019, T020 |
| DA-FR-008 | 1.9, 1.13 | T017, T018 | T012, T020 |
| DA-FR-009 | 2.1, 2.13 | T024, T028 | T027, T029 |
| DA-FR-010 | 2.1, 2.2 | T006, T024, T028 | T011, T027 |
| DA-FR-011 | 2.3, 2.4, 2.5 | T024 | T027 |
| DA-FR-012 | 2.6, 2.7, 2.13 | T024, T025 | T027 |
| DA-FR-013 | 2.7, 2.8 | T006, T025 | T011, T027 |
| DA-FR-014 | 2.3, 2.9, 2.15 | T024, T025 | T027, T029 |
| DA-FR-015 | 2.10 | T026 | T012, T027 |
| DA-FR-016 | 3.1, 3.4, 3.18 | T030, T037 | T036, T038 |
| DA-FR-017 | 3.5 | T031, T033 | T036 |
| DA-FR-018 | 3.1, 3.2, 3.3, 3.4, 3.12, 4.7 | T007, T030, T037, T039 | T012, T034 |
| DA-FR-019 | 3.6, 3.13 | T031, T037 | T035, T036, T038 |
| DA-FR-020 | 3.7, 4.3 | T007, T033, T041 | T012, T034, T036, T043 |
| DA-FR-021 | 3.8, 3.9, 3.10, 3.13, 3.16, 4.14 | T031, T032, T037, T040 | T035, T036, T038 |
| DA-FR-022 | 4.1 | T039 | T043 |
| DA-FR-023 | 2.11, 4.1, 4.2, 4.3, 4.4, 4.15 | T025, T039, T040, T041, T042 | T043, T044 |
| DA-FR-024 | 4.4, 4.9, 4.10, 4.11, 4.12, 4.13, 4.14, 4.15, 4.16 | T040, T042, T045 | T044 |
| DA-FR-025 | 4.5 | T004, T039 | T009 |
| DA-FR-026 | 5.1, 5.7 | T045, T049 | T047, T048, T050 |
| DA-FR-027 | 4.16, 5.2, 5.3, 5.8 | T045, T049 | T047, T048, T050 |
| DA-FR-028 | 5.4 | T008, T045, T049 | T013, T021, T034 |
| DA-FR-029 | 4.6, 4.10, 4.11, 4.12, 4.13, 4.17 | T005, T008, T040 | T010, T034, T043, T044 |
| DA-FR-030 | 1.4, 1.12, 2.14, 3.14, 4.17 | T008, T016, T017, T025, T032, T040 | T011, T013, T020, T021, T036 |
| DA-FR-031 | 1.12, 1.14, 2.14, 3.14, 3.17 | T017, T025, T032 | T020, T021, T023, T027, T036 |
| DA-FR-032 | 5.5, 5.6 | T046, T049 | T048, T050 |
| DA-FR-033 | 3.15, 3.16 | T004, T032, T037 | T009, T035, T036 |
| DA-FR-034 | 3.15, 3.16 | T032, T037 | T035, T036, T038 |
| DA-FR-035 | 5.9 | T004, T005, T014 | T009, T015 |

### Quy tắc → tiêu chí → test → mã

| Quy tắc | Tiêu chí (DA-AC-) | Task test | Task mã |
| --- | --- | --- | --- |
| DA-BR-01 | 1.2, 2.5, 3.2, 4.10 | T006, T007, T016, T024, T030, T040 | T011, T012 |
| DA-BR-02 | 1.2, 1.3, 1.4, 1.9, 1.15 | T004, T006, T016, T018 | T009, T019, T020 |
| DA-BR-03 | 1.5, 1.6 | T004, T016 | T009, T019, T020 |
| DA-BR-04 | 1.7 | T004, T016 | T009, T020 |
| DA-BR-05 | 2.2 | T006, T024 | T011 |
| DA-BR-06 | 2.6, 2.13 | T006, T024 | T011, T027 |
| DA-BR-07 | 2.3, 2.4, 2.10 | T024, T026 | T027 |
| DA-BR-08 | 2.7, 2.8 | T006, T025 | T027 |
| DA-BR-09 | 2.6, 3.1, 3.3, 3.7, 4.9 | T007, T024, T030, T033, T037, T040 | T012, T034 |
| DA-BR-10 | 3.8, 3.9, 4.5, 4.13 | T007, T031, T039, T040 | T012, T034 |
| DA-BR-11 | 1.8 | T016, T025 | T019, T020, T027 |
| DA-BR-12 | 3.6, 3.13 | T031, T037 | T036, T038 |
| DA-BR-13 | 4.1 | T039 | T043 |
| DA-BR-14 | 4.2, 4.15 | T039, T040 | T043, T044 |
| DA-BR-15 | 2.11 | T025, T031 | T027, T036 |
| DA-BR-16 | 1.10, 1.11, 1.12, 1.14, 2.12, 2.13, 2.14, 3.11, 3.13, 3.14, 3.17, 4.8, 5.6 | T005, T014, T017, T024, T025, T031, T032, T037, T046, T049 | T010, T020, T036, T048 |
| DA-BR-17 | 2.7 | T025 | T027, T035 |
| DA-BR-18 | 3.12 | T007, T024, T030 | T012, T027, T034 |
| DA-BR-19 | 4.4, 4.6, 4.9, 4.10, 4.11, 4.12, 4.13, 4.14, 4.17 | T040, T042 | T044 |
| DA-BR-20 | 3.5, 3.9, 3.10, 3.18 | T004, T030, T031, T033 | T009, T035, T036 |
| DA-BR-21 | 5.5, 5.6 | T046, T049 | T048, T050 |
| DA-BR-22 | 3.15, 3.16 | T004, T032, T033, T037 | T009, T035, T036, T038 |
| DA-BR-23 | 5.7 | T045 | T047, T048, T050 |
| DA-BR-24 | 2.15 | T024 | T027 |
| DA-BR-25 | 4.16, 5.8 | T045 | T047, T048 |
| DA-BR-26 | 1.13 | T017, T033 | T020 |

### Tiêu chí → task test

| Task | Tệp | Tiêu chí (DA-AC-) |
| --- | --- | --- |
| T005 | `legacy-guards.test.js` | 4.8 |
| T014 | `tests/e2e/availability.spec.js` | 4.8, 5.9 |
| T016 | `shifts.test.js` | 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.15 |
| T017 | `shifts.test.js` | 1.10, 1.11, 1.12, 1.13, 1.14 |
| T018 | `concurrency.test.js` | 1.9 |
| T022 | `tests/e2e/availability.spec.js` | 1.1 |
| T024 | `open-slots.test.js` | 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.13, 2.15 |
| T025 | `open-slots.test.js` | 1.8, 2.7, 2.8, 2.9, 2.11, 2.12, 2.14 |
| T026 | `concurrency.test.js` | 2.10 |
| T028 | `tests/e2e/availability.spec.js` | 2.1 |
| T030 | `time-off.test.js` | 3.1, 3.2, 3.3, 3.4, 3.12, 3.18 |
| T031 | `time-off.test.js` | 3.5, 3.6, 3.8, 3.9, 3.10, 3.13 |
| T032 | `time-off.test.js` | 3.11, 3.14, 3.15, 3.16, 3.17 |
| T033 | `concurrency.test.js` | 3.7 |
| T037 | `tests/e2e/availability.spec.js` | 3.1, 3.13, 3.16 |
| T039 | `legacy-guards.test.js` | 4.1, 4.2, 4.5, 4.7 |
| T040 | `legacy-guards.test.js` | 4.4, 4.6, 4.9, 4.10, 4.11, 4.12, 4.13, 4.14, 4.15, 4.17 |
| T041 | `concurrency.test.js` | 4.3 |
| T042 | `tests/e2e/availability.spec.js` | 4.4 |
| T045 | `overview.test.js`; 4.16 ở `legacy-guards.test.js` | 4.16, 5.1, 5.2, 5.3, 5.4, 5.7, 5.8 |
| T046 | `overview.test.js` | 5.5, 5.6 |
| T049 | `tests/e2e/availability.spec.js` | 5.1, 5.2, 5.4, 5.6 |

### Tiêu chí thành công

| Mã | Kiểm ở |
| --- | --- |
| DA-SC-01 | T053, người bấm giờ theo quickstart |
| DA-SC-02 | T030 (đặt trực tiếp), T039 (sau hủy lịch, đồng ý đề xuất, khởi động lại), T040 (nhân viên mở lại, tạo tay) |
| DA-SC-03 | T024, T026 |
| DA-SC-04 | T031, T033 |
| DA-SC-05 | T039, T041 |
| DA-SC-06 | T001, T053 và Cổng pha |
| DA-SC-07 | T017, T025, T032, T046 |
| DA-SC-08 | T032, T037, T045, T046 |

---

## Dependencies & Execution Order

### Giữa các pha

```text
Setup → Foundational → US1 → US2 → US3 → US4 → US5 → Polish
```

- **Setup, Foundational** chặn tất cả.
- **US1 → US2**: mở khung giờ cần ca.
- **US3** về chức năng không cần US1, US2 (kiểm được bằng khung giờ tạo tay). Vẫn làm sau vì cùng sửa service và repository của lịch.
- **US4** cần US3. **US5** cần US3; danh sách lịch hẹn cần xử lý còn dùng cho DA-AC-4.16.
- **Polish** cần cả năm story.

### Trong mỗi story

Test đỏ → repository → service → route → test xanh → giao diện chạy E2E → Cổng pha → commit.

### Đường găng

```text
T001 → T003 → T004 → T009 → T012 → T016 → T019 → T020 → T021 → T024 → T027 → T030 → T034 → T035 → T036
     → T039 → T043 → T044 → T045 → T047 → T048 → T050 → T052 → T053 → T054 → T055
```

Backend là đường găng tới hết T048. Giao diện chỉ nằm trên đường găng ở T050.

### Cơ hội song song

| Lúc | Làm song song |
| --- | --- |
| Setup | T002, T003 (sau T001) |
| Foundational | T004, T005, T006, T007, T008 (năm tệp test khác nhau) và T014; sau đó T011, T013 cạnh T009 → T010, T012 |
| US1 | T018 cạnh T016, T017; T022 → viết mã T023 trong khi BE làm T016–T021 |
| US2 | T026 cạnh T024, T025; T028 → viết mã T029 trong khi BE làm T024–T027 |
| US3 | T033 cạnh T030–T032; T037 → viết mã T038 trong khi BE làm T030–T036 |
| US4 | T041 cạnh T039, T040; UI viết và chạy đỏ T042 trước khi BE commit T044; UI có thể làm trước T049 |
| US5 | T049 → viết mã T050 trong khi BE làm T045–T048 |
| Polish | T051 cạnh T052 |

Ví dụ ở US3:

```text
Agent BE: T030 → T031 → T032, T033 → T034 → T035 → T036 → Cổng pha → commit
Agent UI: T037 (chạy, xem đỏ) → viết mã T038 theo hợp đồng → chờ commit của BE → chạy E2E → commit
```

---

## Phân công cho agent

| Agent | Task | Tệp được sửa |
| --- | --- | --- |
| **BE** (tuần tự) | T001–T013, T016–T021, T024–T027, T030–T036, T039–T041, T043–T048 | `server.js`, `src/**`, `scripts/check-availability-trace.js`, `tests/helpers/availability.js`, `tests/availability/*.test.js` |
| **UI** | T014, T015, T022, T023, T028, T029, T037, T038, T042, T049, T050 | `public/**`, `tests/e2e/availability.spec.js` |
| **KT** (tích hợp, tài liệu) | T051–T053 | `package.json`, `.github/workflows/ci.yml`, `../.github/workflows/medbook-ci.yml`, `doc/**`, `../README.md` |
| **RV** (độc lập, không viết mã ở trên) | T054, T055 | `tests/regression/manifest.json`, `specs/002-doctor-availability/checklists/pre-merge.md`, phần do converge thêm vào `tasks.md` |

Quy tắc để không va nhau:

1. Không agent nào sửa tệp của agent khác. Cần đổi thì báo agent phụ trách.
2. **Hợp đồng API là điểm chung duy nhất** giữa BE và UI. Muốn đổi thì sửa `contracts/availability-api.md` trước, báo cả hai bên.
3. Các story dùng chung `availabilityService.js`, `availabilityRepository.js` và `availability.routes.js`, nên chỉ **một** agent BE làm, theo thứ tự pha.
4. UI viết mã trước được, nhưng chỉ chạy E2E để nghiệm thu và commit **sau** khi BE đã commit pha tương ứng. Nếu hai agent dùng chung một
   thư mục làm việc, E2E chạy lúc BE đang sửa dở sẽ cho kết quả sai; dùng `git worktree` riêng cho UI thì tránh được.
5. BE dùng DB `medbook_test`, UI dùng `medbook_test_e2e`. Hai bộ test chạy chung một DB sẽ xóa dữ liệu của nhau.
6. Dấu `[X]` trong tệp này do agent điều phối đánh sau khi kiểm kết quả, để tránh sửa chồng.

---

## Implementation Strategy

**MVP**: hết Phase 4 (US1 và US2). Lúc này bác sĩ khai ca, mở khung giờ, bệnh nhân đặt được. US1 một mình chưa cho bệnh nhân giá trị gì.

**Tăng dần**: US3 và US4 nên phát hành **cùng nhau**. Chỉ có US3 thì hủy một lịch hẹn trong khoảng nghỉ vẫn mời người trong danh sách chờ
vào khung giờ không có bác sĩ. US5 thêm sau.

**Dừng ở mỗi checkpoint** để chạy Independent Test của story trước khi sang pha sau.

---

## Điểm lệch giữa các tài liệu và cách tasks xử lý

| # | Điểm lệch | Cách xử lý ở đây |
| ---: | --- | --- |
| 1 | DA-AC-4.16 thuộc DA-US-4 nhưng cần danh sách lịch hẹn cần xử lý của DA-US-5 | Test viết ở T045, vẫn đặt trong `legacy-guards.test.js` như plan |
| 2 | DA-AC-4.8 và DA-AC-5.9 thuộc US4, US5 nhưng là nền của mọi story | Làm ở Foundational (T005, T010, T014, T015) |
| 3 | plan ghi "bốn tệp route cũ"; repo có năm (thêm `waitlist.routes.js`) | Cả năm đều không đổi; plan đã sửa |
| 4 | plan không liệt kê `doc/backend-flows.md` và `doc/cicd.md`, dù hai tệp mô tả luồng và cổng sẽ đổi | Thêm vào T051; plan đã sửa |
| 5 | quickstart mục 6 dùng DB `medbook_test_e2e` nhưng chỉ hướng dẫn tạo `medbook_test` | T001 tạo cả hai; quickstart đã bổ sung |
| 6 | Màn hình đăng nhập đang ghi "Vai trò 2, Tài khoản demo 8"; sau tính năng là 3 vai trò, 14 tài khoản. Spec đã bổ sung ở DA-FR-035 | T015 sửa hai số này; T014 kiểm. Ô chọn nhanh vẫn 8 tài khoản |
| 7 | CHK007 của `checklists/availability.md` còn `[ ]`; nhóm đã chấp nhận khoảng trống này (DA-Q-12 (k)) | Giữ `[ ]`; người điều phối đã cho đi tiếp vì khoảng trống có nguồn quyết định, không đánh `[x]` cho đẹp |

## Phase 9: Convergence

- [X] T056 Sửa bốn chỗ còn ghi tài khoản bác sĩ mẫu "chỉ chèn khi email chưa có" thành "chỉ chèn khi email chưa có và bác sĩ đó chưa có tài khoản nào", đúng với `seedDoctorAccounts()` ở `src/db/seed.js` từ commit d9983d4: `specs/002-doctor-availability/data-model.md` mục 4, `specs/002-doctor-availability/research.md` DA-R-08, `doc/data-model.md`, `doc/backend-flows.md` per Constitution VII, DA-R-08 (contradicts)
- [X] T057 Sửa `tests/helpers/harness.js` để server test chỉ nghe trên `127.0.0.1`, theo ngoại lệ ghi trong plan (CHK007). Xong khi: tệp chỉ khác `main` một dòng; chạy lặp `migration.test.js` 30 lượt không treo; `npm test` xanh.
