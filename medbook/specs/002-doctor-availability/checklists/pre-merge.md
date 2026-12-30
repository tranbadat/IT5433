# Pre-merge Checklist (mã do AI sinh): Quản lý lịch làm việc và thời gian nghỉ của bác sĩ

**Purpose**: Cổng trước khi merge vào `main`, dựa trên constitution v1.1.0 (mục "Governance cho mã do AI sinh").
**Created**: 2026-12-30
**Feature**: [spec.md](../spec.md)
**Kết quả kiểm chứng**: agent RV (không viết đặc tả hay mã của F04) chạy lại trên commit `bd3dad8`, Node 20.16.0, PostgreSQL trong Docker ở cổng 55432. `[x]` là Yes và đã tự kiểm. `[ ]` là chưa đạt hoặc cần con người, có ghi ai làm.

**Tình trạng: chưa được merge.** Còn các mục `[ ]` dưới đây; Gate 3 đòi 100% Yes.

## Hard gate 1 — Analyze

- [ ] CHK001 Không còn finding CRITICAL/HIGH chưa xử lý? — **No**, còn hai:
  - CRITICAL (nguyên tắc VII): điều kiện nạp tài khoản bác sĩ ở `src/db/seed.js:36-38` đã đổi trong d9983d4, bốn tài liệu còn ghi điều kiện cũ. Tác động thực tế nhỏ; xếp mức này vì trái một điều PHẢI. **Ai làm**: người giữ tài liệu, theo T056.
  - HIGH (nguyên tắc VI): xem CHK009. **Ai làm**: nhóm 11.
- [x] CHK002 Finding C1, H1, M1–M7 của lần analyze trước khi viết mã đã được xử lý? — Yes (diff b9f380c; C1 có test `tests/availability/concurrency.test.js:205`). L1–L4 không kiểm được: báo cáo gốc không lưu trong repo và thông điệp commit không nhắc tới.

## Hard gate 2 — Test

- [x] CHK003 `npm test` xanh và `npm run lint` sạch? — Yes (`npm run test:coverage`, cùng bộ test với `npm test`: 324 đạt, 0 lỗi, 0 bỏ qua, phủ dòng 98,99%; lint exit 0)
- [x] CHK004 `npm run test:trace` và `npm run test:e2e` xanh? — Yes (cũ: AC 54/54, BR 16/16; F04: DA-AC 74/74, DA-BR 26/26; E2E 63 đạt)
- [x] CHK005 `tests/api.test.js` (14 test cũ), `tests/waitlist.test.js` và các tệp test hồi quy không bị sửa? — Yes (`git diff --stat main..HEAD` trên các tệp này rỗng; `tests/regression/manifest.json` chỉ có 28 dòng thêm)
- [x] CHK006 Không có dependency runtime ngoài `express`/`pg`? — Yes (`dependencies` trong `package.json` và `package-lock.json` không đổi)
- [ ] CHK007 Bộ test API chạy lặp lại ổn định trên máy phát triển? — **No**. Chạy lặp `migration.test.js`: 11 lượt đạt, lượt 12 treo ở test đăng nhập. `tests/helpers/harness.js:32` gọi `app.listen(0)` (mọi địa chỉ) nhưng gọi API qua `127.0.0.1`; lúc treo, `lsof` cho thấy VS Code đang nghe `127.0.0.1` ở đúng cổng 63303 đó và nhận yêu cầu thay app. Không phải lỗi mã F04. **Ai làm**: nhóm 11 quyết định có cho sửa thành `app.listen(0, "127.0.0.1")` không, vì plan ghi tệp này không được đổi.

## Mục kiểm bắt buộc (G1, G2, G3, G5, G8)

- [x] CHK008 G1 — Mọi AC (74 tiêu chí trong spec.md) có test trỏ về `DA-AC-x.y`? — Yes (`scripts/check-availability-trace.js`, ma trận `test-results/traceability-availability.md`; DA-AC-5.9 chỉ có test E2E)
- [ ] CHK009 G2 — Mọi business rule có mã và nguồn quyết định, chỗ thiếu gắn `[CẦN XÁC NHẬN]`? — **Chưa đủ**. Cả 26 quy tắc có mã và cột nguồn. Phần chi tiết của DA-BR-21, 22, 25 ghi là "AI diễn giải từ câu trả lời", chưa hỏi nhóm và không gắn nhãn. **Ai làm**: nhóm 11 đọc và xác nhận ba phần đó.
- [ ] CHK010 G2 — Nhóm đã đọc riêng 10 quy tắc nhận theo gói (DA-BR-01, 02, 06, 07, 09, 10, 13, 14, 18, 20)? — **Ai làm**: nhóm 11. Spec ghi rõ nhóm chưa xét riêng từng quy tắc.
- [x] CHK011 G3 — Kiểm tra quyền sở hữu nằm ở tầng service và có test 403? — Yes (`src/services/availabilityService.js:25` `resolveEditableDoctorId`, `:37` `assertOwned`; `src/services/appointmentService.js:64`; test `shifts.test.js:269`, `open-slots.test.js:265`, `time-off.test.js:462`, `overview.test.js:272`, `legacy-guards.test.js:21,32,59`, đều kiểm dữ liệu không đổi)
- [x] CHK012 G5 — Phần thêm vào endpoint cũ có test chứng minh response cũ không đổi? — Yes (`legacy-guards.test.js:342` so nguyên response của kịch bản cũ khi có và không có khoảng nghỉ; `:101` khóa của tài khoản cũ; `shifts.test.js:68` thông báo lỗi cũ; test cũ không sửa vẫn xanh)
- [x] CHK013 G8 — Analyze chạy lại sau implement? — Yes (lần này; kết quả ở CHK001)
- [ ] CHK014 G8 — Tài liệu được sửa trước code? — **No** ở ba chỗ; phần còn lại đúng thứ tự (đặc tả, plan, tasks 11:45–13:34, mã từ 13:37):
  - d9983d4: tài liệu chưa sửa (CHK001). **Ai làm**: T056.
  - Thông báo `Lý do không hợp lệ` có trong mã lúc 13:52 (59fd981), vào hợp đồng lúc 14:01 (dbc20bc). Thông báo `Ca bị chồng giờ với ca khác cùng thứ` có trong mã lúc 13:45 (7637435), vào hợp đồng cũng lúc 14:01. Nội dung nay đã khớp, thứ tự thì không sửa lại được. **Ai làm**: nhóm 11 ghi nhận sai lệch kèm lý do.

## Khác

- [x] CHK015 Hành vi trong mã khớp spec, plan và hợp đồng? — Yes theo lần converge này (đọc mã backend, giao diện và năm commit sửa sau rà soát); lệch duy nhất là phần tài liệu ở T056
- [x] CHK016 Migrate và seed chạy lại được, không ghi đè dữ liệu người dùng? — Yes (`migration.test.js:40,56,89,99,109`; khởi động lại server trên cùng DB, ca và khoảng nghỉ còn nguyên)
- [x] CHK017 Đã chạy quickstart mục 1–4 trên server thật? — Yes (`node server.js` với DB `medbook_test`, có khởi động lại; kết quả khớp quickstart). Không chạy qua `docker compose up`.
- [ ] CHK018 Quickstart mục 5: khai tuần 5 ngày và mở khung 4 tuần dưới 5 phút (DA-SC-01), xem giao diện tối và cửa sổ hẹp? — **Ai làm**: một thành viên nhóm 11 bấm giờ trên trình duyệt và ghi số phút vào đây. Agent RV chỉ chạy E2E, không xem bằng mắt.
- [ ] CHK019 CI chạy xanh trên GitHub? — **Ai làm**: người có quyền push đẩy nhánh, mở PR, chờ `medbook-ci.yml` xanh rồi dán link. Nhánh chưa có trên `origin`; workflow mới chỉ được đọc, chưa chạy.
- [ ] CHK020 Có người duyệt thay đổi? — **Ai làm**: một thành viên nhóm 11 không trực tiếp điều phối F04. Đến nay chỉ có agent rà soát (T054 và lần này).

## Đã biết và chấp nhận

- `X-Demo-User-Id` lớn hơn 2147483647 trả 500 thay vì 401; có từ trước F04, ghi trong hợp đồng API.
- CHK007 của [availability.md](./availability.md) cố ý để mở.
