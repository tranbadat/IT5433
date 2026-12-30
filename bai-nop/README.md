# Bài nộp nhóm 11 — F04 Doctor Availability Management

Môn IT5433 AI-SDLC. Đề F04: *"Cho phép bác sĩ thiết lập lịch làm việc, thời gian nghỉ, ngày nghỉ và các khung giờ có thể đặt khám."*

MedBook là ứng dụng web đặt lịch khám dùng chung cho khóa học. Với F04, bác sĩ khai ca hằng tuần, mở khung giờ hàng loạt từ các ca đó và khai khoảng nghỉ.
Khung giờ giao với khoảng nghỉ thì bệnh nhân không đặt được. Nhân viên làm thay được cho mọi bác sĩ.

**Phần của nhóm** là các commit sau `71136c1`, trên nhánh `002-doctor-availability`. Ứng dụng gốc, chức năng danh sách chờ (`specs/001-*`),
constitution và bộ test hồi quy cũ có sẵn trong commit gốc đó.

| Thành viên | MSSV | Tài khoản GitHub | Phần đóng góp và commit |
| --- | --- | --- | --- |
| `[NHÓM ĐIỀN: họ tên]` | `[NHÓM ĐIỀN]` | `tranbadat` | Điều phối AI, trả lời ba vòng câu hỏi nghiệp vụ (DA-Q-01 đến DA-Q-14); mọi commit F04 tới nay |
| `[NHÓM ĐIỀN: họ tên]` | `[NHÓM ĐIỀN]` | `[NHÓM ĐIỀN]` | `[NHÓM ĐIỀN: chỉ ghi phần có commit hoặc minh chứng kiểm được]` |

## Tài liệu trong thư mục này

| Tệp | Dùng để |
| --- | --- |
| [truy-vet.md](./truy-vet.md) | Đi theo 6 hành vi từ yêu cầu tới mã và test |
| [nhat-ky-ai.md](./nhat-ky-ai.md) | AI làm gì, người quyết gì, AI sai ở đâu và cách phát hiện |
| [phu-luc-prompt.md](./phu-luc-prompt.md) | Nguyên văn prompt, câu hỏi và câu trả lời |
| [change-request/](./change-request/README.md) | Trạng thái CR và quy trình sẽ làm |
| [ghi-chu-nop-bai.md](./ghi-chu-nop-bai.md) | Ghi chú nội bộ cho người nộp bài |

## Minh chứng theo 7 tiêu chí

| Tiêu chí | Xem ở đâu | Kiểm nhanh |
| --- | --- | --- |
| 1. Quy trình SDD (15%) | `git log --reverse --oneline 71136c1..HEAD`; bảng các bước ở [nhat-ky-ai.md](./nhat-ky-ai.md#1-các-bước-sdd) | Specify `8935dba` → Clarify `ea26775` → Plan `bbea35d` → Clarify vòng 2 `3eeaf4a` → Tasks `988e4c5` → Analyze `b9f380c` → mã ứng dụng đầu tiên `e0c19f2`. Những chỗ mã đi trước tài liệu: mục CHK014 của [pre-merge.md](../medbook/specs/002-doctor-availability/checklists/pre-merge.md) |
| 2. Đặc tả (15%) | [spec.md](../medbook/specs/002-doctor-availability/spec.md) | 5 user story, 35 yêu cầu, 26 quy tắc có cột nguồn quyết định, 74 tiêu chí Given-When-Then, mục Edge Cases |
| 3. Truy vết (10%) | [truy-vet.md](./truy-vet.md); bảng truy vết trong [tasks.md](../medbook/specs/002-doctor-availability/tasks.md) | `npm run test:trace` in ma trận, không cần cơ sở dữ liệu |
| 4. Chức năng đúng (20%) | [quickstart.md](../medbook/specs/002-doctor-availability/quickstart.md) | Mục 1–4 có lệnh `curl` kèm kết quả mong đợi |
| 5. Bộ kiểm thử (15%) | [tests/availability/](../medbook/tests/availability), [availability.spec.js](../medbook/tests/e2e/availability.spec.js), [tests/regression/](../medbook/tests/regression) | 324 test API (170 của F04), 63 test giao diện (29 của F04). Test đồng thời: [concurrency.test.js](../medbook/tests/availability/concurrency.test.js) |
| 6. Change Request (15%) | [change-request/README.md](./change-request/README.md) | Chưa có CR nào được phát tính tới 30/12/2026, nên chưa có minh chứng thực hiện |
| 7. Dùng AI và rà soát (10%) | [nhat-ky-ai.md](./nhat-ky-ai.md) | Mục 2: nhóm chọn khác AI ở 4 câu hỏi. Mục 3: 15 chỗ AI sai hoặc thiếu |

Thiết kế: [plan.md](../medbook/specs/002-doctor-availability/plan.md),
[research.md](../medbook/specs/002-doctor-availability/research.md),
[data-model.md](../medbook/specs/002-doctor-availability/data-model.md),
[contracts/](../medbook/specs/002-doctor-availability/contracts),
[ADR 008](../medbook/doc/adr/008-time-off-derived-lock.md),
[constitution.md](../medbook/.specify/memory/constitution.md).

## Chạy nhanh

Cần Docker và Node.js từ 20.10. Hướng dẫn đầy đủ ở [README gốc](../README.md), mục 8.

```sh
cd medbook
docker compose up --build          # mở http://localhost:4300
```

Mật khẩu chung `demo123`: bác sĩ `hung.bs@medbook.local`, nhân viên `mai.staff@medbook.local`, bệnh nhân `an@medbook.local`. Dữ liệu là giả lập.

Chạy test, trong một cửa sổ lệnh khác. **Test xóa sạch cơ sở dữ liệu mà nó nối tới, nên phải đặt `DATABASE_URL` như dưới.**

```sh
cd medbook
npm ci
docker compose up -d --wait db
docker compose exec db psql -U medbook -d medbook -c "CREATE DATABASE medbook_test;"
npx playwright install chromium
export DATABASE_URL="postgres://medbook:medbook@localhost:55432/medbook_test"
npm run lint && npm run test:trace && npm test && npm run test:e2e
```

## Phần còn thiếu

- **Change Request**: chưa được phát, chưa làm.
- **Đóng góp thành viên**: mọi commit F04 tới `def8122` đến từ một tài khoản git, do một người điều phối AI. Đóng góp của các thành viên khác chưa
  có trong lịch sử.
- **Người duyệt**: mới có agent rà soát, chưa có thành viên nào đọc duyệt mã.
- **CI**: workflow đã viết nhưng chưa chạy trên GitHub, vì nhánh chưa được push tính tới 30/12/2026.
- **DA-SC-01** (khai một tuần và mở 4 tuần dưới 5 phút): chưa có người bấm giờ. Giao diện tối và cửa sổ hẹp cũng chưa có người xem (CHK018).
- **Sai lệch thứ tự SDD**: có bốn chỗ mã đi trước tài liệu (CHK014). Nhóm chưa ghi nhận chính thức.
- **Merge**: chưa merge vào `main`. Trạng thái từng mục ở [pre-merge.md](../medbook/specs/002-doctor-availability/checklists/pre-merge.md).

Giới hạn của chức năng:

- "Hôm nay" và "bây giờ" theo giờ UTC của cơ sở dữ liệu, chậm 7 giờ so với Việt Nam. Vì vậy khung giờ đã qua tối đa 7 giờ vẫn có thể được coi là
  sắp tới (DA-BR-17, giống hệ thống cũ).
- Header `X-Demo-User-Id` lớn hơn 2147483647 trả 500 thay vì 401. Lỗi có từ trước F04, ghi trong hợp đồng API.
