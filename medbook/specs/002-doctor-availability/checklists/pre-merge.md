# Pre-merge Checklist (mã do AI sinh): Quản lý lịch làm việc và thời gian nghỉ của bác sĩ

**Purpose**: Cổng trước khi merge vào `main`, dựa trên constitution v1.1.0 (mục "Governance cho mã do AI sinh").
**Created**: 2026-12-30
**Feature**: [spec.md](../spec.md)
**Kết quả kiểm chứng**: agent RV (không viết đặc tả hay mã của F04) kiểm lần đầu trên commit `bd3dad8`, chạy lại các cổng trên `39d554e`; Node 20.16.0, PostgreSQL trong Docker ở cổng 55432. `[x]` là Yes và đã tự kiểm. `[ ]` là chưa đạt hoặc cần con người, có ghi ai làm.

**Tình trạng: chưa được merge.** 16/20 mục đạt. Còn CHK014, CHK018, CHK019, CHK020; cả bốn cần con người, và Gate 3 đòi 100% Yes.

## Hard gate 1 — Analyze

- [x] CHK001 Không còn finding CRITICAL/HIGH chưa xử lý? — Yes (analyze chạy lại trên `39d554e`). Hai finding của lần trước đã đóng: bốn tài liệu nay ghi đúng điều kiện nạp tài khoản ở `src/db/seed.js:36-38` (T056, 317cc62); phần AI diễn giải ở DA-BR-21, 22, 25 đã được nhóm xác nhận (DA-Q-13). Còn finding MEDIUM và LOW: thứ tự tài liệu và mã (CHK014); `tasks.md:33` và lệnh Cổng pha ở `tasks.md:53` vẫn ghi `harness.js` không được đổi, trái ngoại lệ trong plan. *(Người điều phối ghi thêm: hai chỗ trong `tasks.md` đã sửa ở def8122.)*
- [x] CHK002 Finding C1, H1, M1–M7 của lần analyze trước khi viết mã đã được xử lý? — Yes (diff b9f380c; C1 có test `tests/availability/concurrency.test.js:205`). L1–L4 không kiểm được: báo cáo gốc không lưu trong repo và thông điệp commit không nhắc tới.

## Hard gate 2 — Test

- [x] CHK003 `npm test` xanh và `npm run lint` sạch? — Yes (324 đạt, 0 lỗi, 0 bỏ qua; lint exit 0). Phủ dòng 98,99% đo ở `bd3dad8`; từ đó tới `39d554e` mã trong `src/` không đổi.
- [x] CHK004 `npm run test:trace` và `npm run test:e2e` xanh? — Yes (cũ: AC 54/54, BR 16/16; F04: DA-AC 74/74, DA-BR 26/26; E2E 63 đạt)
- [x] CHK005 `tests/api.test.js` (14 test cũ), `tests/waitlist.test.js` và các tệp test hồi quy không bị sửa? — Yes (`git diff --stat main..HEAD` trên các tệp này rỗng; `tests/regression/manifest.json` chỉ có 28 dòng thêm). Helper dùng chung `tests/helpers/harness.js` đổi đúng một dòng, là ngoại lệ ghi trong plan (CHK007).
- [x] CHK006 Không có dependency runtime ngoài `express`/`pg`? — Yes (`dependencies` trong `package.json` và `package-lock.json` không đổi)
- [x] CHK007 Bộ test API chạy lặp lại ổn định trên máy phát triển? — Yes (agent RV tự chạy lặp `migration.test.js` 30 lượt trên `39d554e`: 30 đạt, không lượt nào treo). Lần trước lượt 12 treo vì `app.listen(0)` nghe mọi địa chỉ nên trùng được cổng VS Code đang giữ ở `127.0.0.1`. Nay `harness.js:32` là `app.listen(0, "127.0.0.1")` (T057); thử riêng thì hệ điều hành chặn việc dùng chung cổng đó (`EADDRINUSE`).

## Mục kiểm bắt buộc (G1, G2, G3, G5, G8)

- [x] CHK008 G1 — Mọi AC (74 tiêu chí trong spec.md) có test trỏ về `DA-AC-x.y`? — Yes (`scripts/check-availability-trace.js`, ma trận `test-results/traceability-availability.md`; DA-AC-5.9 chỉ có test E2E)
- [x] CHK009 G2 — Mọi business rule có mã và nguồn quyết định, chỗ thiếu gắn `[CẦN XÁC NHẬN]`? — Yes (26/26 quy tắc có mã và nguồn; phần AI diễn giải ở DA-BR-21, 22, 25 có thêm nguồn DA-Q-13, nhóm 11 xác nhận 2026-12-30). Agent RV kiểm bản ghi trong spec, không trực tiếp hỏi nhóm.
- [x] CHK010 G2 — Nhóm đã xét riêng 10 quy tắc nhận theo gói (DA-BR-01, 02, 06, 07, 09, 10, 13, 14, 18, 20)? — Yes theo DA-Q-14 trong spec, nhóm 11 trả lời 2026-12-30: chấp nhận cả 10, mỗi quy tắc được nêu tóm tắt trong câu hỏi. Cột nguồn của đúng 10 quy tắc này trỏ về DA-Q-14; nội dung quy tắc không đổi. Agent RV kiểm bản ghi trong spec, không trực tiếp hỏi nhóm.
- [x] CHK011 G3 — Kiểm tra quyền sở hữu nằm ở tầng service và có test 403? — Yes (`src/services/availabilityService.js:25` `resolveEditableDoctorId`, `:37` `assertOwned`; `src/services/appointmentService.js:64`; test `shifts.test.js:269`, `open-slots.test.js:265`, `time-off.test.js:462`, `overview.test.js:272`, `legacy-guards.test.js:21,32,59`, đều kiểm dữ liệu không đổi)
- [x] CHK012 G5 — Phần thêm vào endpoint cũ có test chứng minh response cũ không đổi? — Yes (`legacy-guards.test.js:342` so nguyên response của kịch bản cũ khi có và không có khoảng nghỉ; `:101` khóa của tài khoản cũ; `shifts.test.js:68` thông báo lỗi cũ; test cũ không sửa vẫn xanh)
- [x] CHK013 G8 — Analyze chạy lại sau implement? — Yes (hai lần: trên `bd3dad8`, rồi trên `39d554e` cho phần đã đổi; kết quả ở CHK001)
- [ ] CHK014 G8 — Tài liệu được sửa trước code? — **No**. Phần lớn đúng thứ tự (đặc tả, plan, tasks 11:45–13:34, mã từ 13:37; T057 cũng sửa plan trước), nhưng có những chỗ mã đi trước. Nội dung nay đã khớp, còn thứ tự không sửa lại được:
  - Thông báo `Lý do không hợp lệ`: mã 13:52 (59fd981), hợp đồng 14:01 (dbc20bc).
  - Thông báo `Ca bị chồng giờ với ca khác cùng thứ`: mã 13:45 (7637435), hợp đồng 14:01 (dbc20bc).
  - Mã lỗi 413, 415 cho body không đọc được: mã 13:41 (11bd657), hợp đồng 14:01 (dbc20bc).
  - Điều kiện nạp tài khoản bác sĩ: mã 14:16 (d9983d4), tài liệu 14:32 (317cc62).
  - **Nhóm chưa ghi nhận sai lệch này. Ai làm**: nhóm 11 quyết định có chấp nhận không và ghi lý do.

## Khác

- [x] CHK015 Hành vi trong mã khớp spec, plan và hợp đồng? — Yes theo lần converge trên `bd3dad8` (đọc mã backend, giao diện và năm commit sửa sau rà soát); chỗ lệch duy nhất là tài liệu, đã sửa ở T056. Từ đó tới `39d554e` mã trong `src/` và `public/` không đổi.
- [x] CHK016 Migrate và seed chạy lại được, không ghi đè dữ liệu người dùng? — Yes (`migration.test.js:40,56,89,99,109`; khởi động lại server trên cùng DB, ca và khoảng nghỉ còn nguyên)
- [x] CHK017 Đã chạy quickstart mục 1–4 trên server thật? — Yes (`node server.js` với DB `medbook_test`, có khởi động lại; kết quả khớp quickstart). Không chạy qua `docker compose up`.
- [ ] CHK018 Quickstart mục 5: khai tuần 5 ngày và mở khung 4 tuần dưới 5 phút (DA-SC-01), xem giao diện tối và cửa sổ hẹp? — **Ai làm**: một thành viên nhóm 11 bấm giờ trên trình duyệt và ghi số phút vào đây. Agent RV chỉ chạy E2E, không xem bằng mắt.
- [ ] CHK019 CI chạy xanh trên GitHub? — **Ai làm**: người có quyền push đẩy nhánh, mở PR, chờ `medbook-ci.yml` xanh rồi dán link. Nhánh chưa có trên `origin`; workflow mới chỉ được đọc, chưa chạy.
- [ ] CHK020 Có người duyệt thay đổi? — **Ai làm**: một thành viên nhóm 11 không trực tiếp điều phối F04. Đến nay chỉ có agent rà soát (T054 và lần này).

## Đã biết và chấp nhận

- `X-Demo-User-Id` lớn hơn 2147483647 trả 500 thay vì 401; có từ trước F04, ghi trong hợp đồng API.
- CHK007 của [availability.md](./availability.md) cố ý để mở.
