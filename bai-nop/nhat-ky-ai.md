# Nhật ký tương tác AI

Nhật ký phản ánh **một phiên làm việc** ngày 30/12/2026, do một thành viên nhóm 11 điều phối. Giờ ghi theo Việt Nam. Prompt, câu hỏi và câu trả lời
nguyên văn ở [phu-luc-prompt.md](./phu-luc-prompt.md); mã P, H, T dưới đây trỏ tới phụ lục đó.

| Công cụ | Vai trò |
| --- | --- |
| Claude Code, mô hình Claude Opus 5.6 | Viết đặc tả, thiết kế, mã, test, tài liệu và rà soát |
| Spec-Kit 0.16.2 | Các lệnh `speckit-*` theo quy trình SDD |

Cách tổ chức: phiên Claude Code chính (**agent điều phối**) giao việc cho các agent con, đặt câu hỏi cho thành viên nhóm và tổng hợp kết quả.
Thành viên nhóm trả lời câu hỏi nghiệp vụ. "Nhóm 11 chọn" trong mọi tài liệu nghĩa là thành viên này trả lời trong phiên.

## 1. Các bước SDD

| Giờ | Bước | Agent và việc được giao | Kết quả | Commit |
| --- | --- | --- | --- | --- |
| 11:38 | Specify | Agent Specify (P-01): viết đặc tả từ câu đề, không tự chốt quyết định lớn | 46 tiêu chí, 30 yêu cầu, 20 quy tắc, 3 điểm chờ làm rõ | `5fc9778`, `8935dba` |
| 11:45 | Clarify vòng 1 | Hỏi nhóm 4 câu (H-01), agent Clarify (P-02) ghi câu trả lời vào spec | DA-Q-01 đến DA-Q-08 | `ea26775` |
| 11:58 | Plan, Checklist | Agent Plan (P-03): kiến trúc, dữ liệu, API, khóa đồng thời; tự rà chất lượng yêu cầu | Checklist đạt 27/40; 13 mục do spec còn ngỏ | `bbea35d` |
| 12:18 | Clarify vòng 2 | Hỏi nhóm 4 câu (H-02); agent Plan (P-04) sửa spec trước, thiết kế sau | DA-Q-09 đến DA-Q-12; checklist 39/40; spec còn 74 tiêu chí, 35 yêu cầu, 26 quy tắc | `3eeaf4a`, `fd5223b` |
| 12:40 | Tasks | Agent Tasks (P-05) | 55 task, test đứng trước mã | `988e4c5` |
| 13:29 | Analyze | Agent độc lập, chỉ đọc (P-06) | Chưa đạt: C1, H1 và 7 MEDIUM. Sửa tài liệu rồi mới viết mã | `b9f380c` |
| 13:34 | Implement, backend | Agent BE (P-07), theo từng user story | Mỗi story một commit test đỏ rồi một commit mã | `2cf04a6` … `cd8932e` |
| 13:34 | Implement, giao diện | Agent UI (P-08), làm song song ở nhánh riêng theo hợp đồng API | 18 test giao diện, rồi mã giao diện | `0afef48` … `b383818`, ghép ở `ee936af` |
| 14:02 | Tài liệu, CI | Agent KT (P-10) | ADR 008, tài liệu, cổng truy vết trong CI | `8b7a089`, `d908aa7`, `431108a` |
| 14:02 | Rà soát | Hai agent chưa viết mã: đúng sai (P-11), bảo mật (P-12) | Không có CRITICAL/HIGH; các lỗi nhỏ sửa theo P-13, P-14 | `5de4646` … `3390cf1`, ghép ở `92d7cbe` |
| 14:20 | Analyze lại, Converge | Agent RV độc lập (P-15) | Thêm T056; lập checklist trước merge | `98d8b4b`, `317cc62` |
| trước 14:49 | Clarify vòng 3 | Hỏi nhóm 4 câu (H-03) | DA-Q-13, DA-Q-14; cho sửa khung test (T057) | `2de8789`, `39d554e` |
| sau 14:49 | Kiểm lại Gate, bài nộp | Agent RV kiểm lại (P-16); agent riêng viết thư mục này, không sửa mã (P-17) | Gate 1 đạt; checklist trước merge 16/20, bốn mục chờ người | `e830521`, `def8122` |

## 2. Quyết định của con người

| Vòng | Câu hỏi | AI đề xuất | Nhóm chọn |
| --- | --- | --- | --- |
| 1 | DA-Q-01: ai thiết lập lịch bác sĩ | Chỉ bác sĩ | **Khác**: bác sĩ và nhân viên |
| 1 | DA-Q-02: khai nghỉ khi đã có lịch hẹn | Nhận nghỉ, giữ lịch hẹn | Theo AI |
| 1 | DA-Q-03: nhân viên mở khung giờ trong khoảng nghỉ | Cho thành công nhưng vẫn khóa | **Khác**: từ chối 409 |
| 1 | DA-Q-04 đến 08: năm quy tắc còn lại | Chấp nhận cả 5 | Theo AI |
| 2 | DA-Q-09: bác sĩ xem lịch đồng nghiệp | Không cho xem | **Khác**: cho xem, ẩn lý do nghỉ |
| 2 | DA-Q-10: lưu người khai và người hủy | Không lưu | **Khác**: lưu và hiển thị |
| 2 | DA-Q-11: đề xuất trên khung bị dời vào khoảng nghỉ | Đóng ngay | Theo AI |
| 2 | DA-Q-12: mười chi tiết nhỏ | Chấp nhận tất cả | Theo AI |
| 3 | DA-Q-13: ba chi tiết AI tự diễn giải | Xác nhận | Theo AI |
| 3 | DA-Q-14: mười quy tắc trước đó nhận theo gói | Chấp nhận | Theo AI |
| 3 | Sửa một dòng khung test dùng chung | Cho sửa | Theo AI |
| 3 | Giảng viên đã phát CR chưa | — | Chưa có |

Bốn lựa chọn khác AI đều đổi thiết kế:

- **DA-Q-01**: thêm luồng nhân viên làm thay và yêu cầu nêu rõ bác sĩ (DA-FR-031).
- **DA-Q-03**: thêm lỗi mới vào hai endpoint cũ, trái nguyên tắc I của constitution. Ngoại lệ, phạm vi và phương án đã bỏ được ghi trong
  [spec.md](../medbook/specs/002-doctor-availability/spec.md) và Complexity Tracking của [plan.md](../medbook/specs/002-doctor-availability/plan.md).
- **DA-Q-09**: thêm bản xem rút gọn cho đồng nghiệp (DA-R-22).
- **DA-Q-10**: thêm người khai, người hủy và thời điểm vào bảng khoảng nghỉ (DA-R-21).

DA-Q-13 và DA-Q-14 được hỏi **sau khi mã đã chạy** theo các quy tắc đó. Câu trả lời không làm đổi hành vi nào.

## 3. AI sai hoặc thiếu gì

| # | Sai hoặc thiếu | Phát hiện bằng cách nào | Sửa ở |
| ---: | --- | --- | --- |
| 1 | Vai trò bác sĩ mới sẽ hủy được lịch hẹn của mọi người, vì phép kiểm cũ chỉ xét chủ sở hữu khi người gọi là bệnh nhân | Đọc mã cũ trước khi thiết kế: nêu trong P-03, ghi ở DA-R-10. Test ở `6c31ce1` nhận 200 thay vì 403 | `e0c19f2` |
| 2 | Tasks thiếu test hai yêu cầu khai cùng một khoảng nghỉ đồng thời (C1) | Analyze trước khi viết mã | `b9f380c` (T033), test ở `cd82116` |
| 3 | Spec ghi 10 quy tắc như thể nhóm đã xét, trong khi nhóm chỉ chấp nhận theo gói (H1). Ba quy tắc khác có chi tiết AI tự thêm | Analyze lần đầu và lần cuối | `b9f380c` ghi lại cho đúng; `2de8789` ghi xác nhận của nhóm |
| 4 | Hợp đồng API để ngỏ 4 điểm: tham số rỗng, `slotMinutes` mặc định, thứ tự danh sách, bác sĩ gửi mã của chính mình | Agent UI viết giao diện theo hợp đồng | `ee9b182` |
| 5 | Đăng xuất chỉ ẩn dữ liệu: lý do nghỉ và tên bệnh nhân còn trong trang của người đăng nhập sau | Agent UI tự rà | `b383818` |
| 6 | Hai test giao diện tìm ô "Thứ" sai cách. Giao diện đúng | Lần chạy đầu với backend thật: đạt 50/52 | `c146198`, không đổi khẳng định |
| 7 | Body khai nén sai trả lỗi tiếng Anh của thư viện | Rà soát độc lập, gửi yêu cầu thật | `a931820` |
| 8 | Đổi email tài khoản bác sĩ rồi khởi động lại thì sinh tài khoản thứ hai | Rà soát độc lập | `d9983d4` |
| 9 | 5 lỗi giao diện khi mạng chậm, khi người khác vừa sửa dữ liệu và khi dùng bàn phím | Rà soát độc lập, tái hiện bằng cách làm chậm phản hồi | Test `f1d997a`, sửa `3390cf1` |
| 10 | Bỏ khóa bác sĩ ở chức năng tạo tay khung giờ mà mọi test vẫn xanh | Đột biến: cố ý làm hỏng mã rồi xem test có đỏ không | Thêm test ở `5de4646` |
| 11 | Nếu test ở mục 10 giữ khóa `for update` thì vẫn xanh dù mã thiếu khóa, vì khóa ngoại của PostgreSQL cũng tự chờ loại khóa này | Agent BE chạy đột biến trên chính test vừa viết, rồi đổi sang `for share` | `5de4646`, chú thích trên test ở [concurrency.test.js](../medbook/tests/availability/concurrency.test.js) dòng 377 |
| 12 | Test ca chạm biên chỉ thử một chiều; test giờ nghỉ chồng nhau chỉ thử cặp đầu | Rà soát độc lập, đột biến | `5de4646` |
| 13 | Sửa mã ở mục 8 mà không sửa tài liệu | Converge | `317cc62` (T056) |
| 14 | Hai thông báo lỗi và mã 413, 415 có trong mã trước khi vào hợp đồng API | Agent RV so giờ commit | Nội dung khớp từ `dbc20bc`; thứ tự không sửa lại được |
| 15 | Thông điệp commit `cd8932e` ghi nhầm T004, T011; hai tệp trong commit thuộc T009 | Đối chiếu commit với tasks | Không sửa lịch sử, ghi nhận ở đây |

**Lỗi có sẵn, không do F04**: bộ test cũ thỉnh thoảng treo. Chạy lặp thì treo ở lượt 12; `lsof` cho thấy VS Code giữ cùng cổng trên `127.0.0.1`. Nhóm cho sửa
một dòng (T057, `39d554e`); sau đó 30/30 lượt đạt.

## 4. Bằng chứng kiểm chứng

| Thời điểm | Test API | Test giao diện | Nguồn |
| --- | ---: | ---: | --- |
| Trước F04, `71136c1` | 154 | 34 | Thông điệp `2cf04a6` (API); P-07 (cả hai) |
| Ghép giao diện và backend | — | 50/52, sửa test rồi 52/52 | Thông điệp `c146198` (52/52); số 50/52 chỉ ghi nhận trong phiên |
| Trước rà soát | 318 | 52 | `431108a` |
| Sau rà soát, `bd3dad8` | 324, phủ dòng 98,99% | 63 | [pre-merge.md](../medbook/specs/002-doctor-availability/checklists/pre-merge.md), CHK003 và CHK004 |
| Sau T057, `39d554e` | 324 | 63 | Như trên |

- **Kịch bản dùng thật**: agent RV chạy [quickstart.md](../medbook/specs/002-doctor-availability/quickstart.md) mục 1–4 trên server thật, khớp kết quả mong đợi (CHK017).
- **Trọn bộ bằng Docker**: agent điều phối chạy `docker compose up --build` tại `def8122`, đi qua mục 1, 2, 4 và một phần mục 3 của quickstart (nhân viên tạo
  khung trong khoảng nghỉ, khởi động lại, hủy nghỉ). Kết quả khớp; chỉ ghi nhận trong phiên.
- **Chức năng cũ**: các tệp test cũ không bị sửa. Kiểm bằng `git diff --stat 71136c1..HEAD -- medbook/tests/api.test.js medbook/tests/waitlist.test.js
  'medbook/tests/regression/*.test.js'`, kết quả phải rỗng.
- **Khóa đồng thời**: bản thử lúc lập plan, bỏ khóa bác sĩ thì sót 47/200 lịch hẹn; đảo thứ tự khóa thì bế tắc 174/200 lượt. Số đo ở
  [research.md](../medbook/specs/002-doctor-availability/research.md), DA-R-04.
- **Test đỏ trước**: thông điệp các commit `test(F04): … (đỏ)` ghi số test đỏ và lý do. Muốn tự kiểm một commit, ví dụ US2:

  ```sh
  git worktree add ../kiem-do 159a0a6
  cd ../kiem-do/medbook && npm ci
  export DATABASE_URL="postgres://medbook:medbook@localhost:55432/medbook_test"
  node --test tests/availability/open-slots.test.js    # thông điệp commit ghi đỏ 22/22
  ```

## 5. Giới hạn

- **Con người chưa đọc duyệt mã.** Trong phiên này, thành viên nhóm trả lời câu hỏi nghiệp vụ; việc rà mã do agent làm. Agent rà soát dùng cùng mô hình với
  agent viết mã nên có thể bỏ sót cùng một loại lỗi.
- **Lịch sử đã được viết lại một lần**, ngày 30/12/2026, trước khi đẩy lên GitHub: đổi tên và email tác giả của các commit F04 sang tài khoản GitHub cá nhân của
  thành viên điều phối. Mã commit vì thế thay đổi, và các mã dẫn trong tài liệu được cập nhật theo. Ngày giờ, thứ tự, thông điệp và mã nguồn của từng commit giữ nguyên.
- **Giờ commit không phải giờ viết.** Có lúc agent viết xong rồi mới tách commit. Ví dụ ở US2, commit test và commit mã cách nhau 18 giây, nên mã nhiều khả năng đã có
  sẵn khi test được commit. Lịch sử cho biết test được commit trước, không tự chứng minh test được viết trước.
- **Lịch sử có commit test đỏ**, trái quy ước 3 ban đầu của [tasks.md](../medbook/specs/002-doctor-availability/tasks.md) ("không commit khi đang đỏ"). Agent điều phối
  cho phép việc này ở P-07 để thấy được thứ tự test rồi mã; ngoại lệ được ghi vào tasks.md sau khi viết mã.
- **Một số kết quả không lưu trong repo**: báo cáo của lần analyze đầu và của hai agent rà soát. Các mục trên dẫn commit sửa lỗi thay cho báo cáo.
- **Chưa có** nhật ký AI của các thành viên khác. `[NHÓM ĐIỀN: bổ sung nếu có phiên làm việc khác]`
- **Giải trình cá nhân**: `[NHÓM ĐIỀN: mỗi thành viên ghi phần mình nắm và đã tự kiểm]`
