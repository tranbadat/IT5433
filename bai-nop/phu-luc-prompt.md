# Phụ lục: prompt đã dùng

Trích từ phiên Claude Code ngày 30/12/2026, giờ Việt Nam. Phần diễn giải nằm ở [nhat-ky-ai.md](./nhat-ky-ai.md).

- **P-xx** là prompt agent điều phối (phiên Claude Code chính) viết cho agent con. Người viết prompt là AI, không phải thành viên nhóm.
- **H-xx** là câu hỏi AI đặt cho thành viên nhóm 11, **T-xx** là câu trả lời.
- **Đã lược**: đường dẫn máy cá nhân, địa chỉ email thật, mã định danh agent. `<scratchpad>` là thư mục tạm. Câu hỏi và câu trả lời được đổi từ
  JSON sang danh sách, giữ nguyên chữ. "(Recommended)" là phương án AI đề xuất.
- **Không có trong trích lục**: báo cáo agent con gửi về.
- `rtk` là công cụ rút gọn đầu ra lệnh trên máy phát triển, không thuộc dự án.

| Mã | Giờ | Nội dung | Commit liên quan |
| --- | --- | --- | --- |
| U-01 | trước 11:38 | Yêu cầu ban đầu của thành viên nhóm | — |
| P-01 | 11:38 | Agent Specify | `5fc9778`, `8935dba` |
| H-01 | 11:45 | Câu hỏi vòng 1 | — |
| T-01 | 11:54 | Trả lời vòng 1 | — |
| P-02 | 11:54 | Agent Clarify | `ea26775` |
| P-03 | 11:58 | Agent Plan và checklist | `bbea35d` |
| H-02 | 12:18 | Câu hỏi vòng 2 | — |
| T-02 | 12:33 | Trả lời vòng 2 | — |
| P-04 | 12:33 | Clarify vòng 2, gửi tiếp cho agent Plan | `3eeaf4a`, `fd5223b` |
| P-05 | 12:40 | Agent Tasks | `988e4c5` |
| P-06 | 13:29 | Agent Analyze (chỉ đọc) | `b9f380c` xử lý kết quả |
| P-07 | 13:34 | Agent BE, viết backend | `2cf04a6` … `cd8932e` |
| P-08 | 13:34 | Agent UI, viết giao diện | `0afef48` … `b383818` |
| P-09 | 13:49 | Làm rõ hợp đồng, gửi tiếp cho agent BE | `ee9b182`, `2f1da25` |
| P-10 | 14:02 | Agent KT, tài liệu và CI | `8b7a089`, `d908aa7`, `431108a` |
| P-11 | 14:02 | Agent rà soát đúng sai | `5de4646` … `3390cf1` xử lý kết quả |
| P-12 | 14:02 | Agent rà soát bảo mật | `5de4646` … `3390cf1` xử lý kết quả |
| P-13 | 14:13 | Sửa lỗi backend sau rà soát, gửi tiếp cho agent BE | `5de4646`, `a931820`, `d9983d4` |
| P-14 | 14:14 | Sửa lỗi giao diện sau rà soát, gửi tiếp cho agent UI | `f1d997a`, `3390cf1` |
| P-15 | 14:20 | Agent Analyze lần cuối và Converge | `98d8b4b` |
| H-03, T-03 | 14:32 | Câu hỏi và trả lời vòng 3 | `2de8789`, `39d554e` |
| P-16 | sau 14:49 | Kiểm lại Gate 1, gửi tiếp cho agent RV | `e830521` |
| P-17 | sau 14:49 | Agent viết phần bài nộp | thư mục `bai-nop/` |

## U-01 — Yêu cầu ban đầu của thành viên nhóm (trước 11:38)

````text
Tham khảo medbook-speckit-hocvien/medbook
tài liệu sử dụng speckit_doc.pdf, regression_test_doc.pdf
để triển khai chức năng cho medbook-finalterm
hướng dẫn và yêu cầu tại Huong_dan_nop_bai_va_phan_bien_MedBook-2.html
Nhóm tôi là nhóm 11 với đề tài F04 Doctor Availability Management: Cho phép bác sĩ thiết lập lịch làm việc, thời gian nghỉ, ngày nghỉ và các khung giờ có thể đặt khám. (10, 11, 12)
Được mô tả trong AI-SDLC_MedBook_SDD.html
Lưu ý triển khai bởi các agent độc lập theo yêu cầu với speckit, phân biệt giữa việc phát triển tính năng tại source code và phần nộp bài không được lẫn lộn nhau giữa các tác vụ
````

## P-01 — Agent Specify (11:38)

````text
Bạn là agent SPECIFY (Business Analyst) trong quy trình Spec-Kit của dự án MedBook. Repo ứng dụng: medbook-finalterm/medbook (git root là thư mục cha; đang ở nhánh 002-doctor-availability). Dùng đường dẫn tuyệt đối.

VIỆC: chạy đúng quy trình lệnh /speckit-specify cho đề F04. Đọc và làm theo .claude/skills/speckit-specify/SKILL.md (nếu tool Skill không nhận tên này thì tự làm theo file). Dùng thư mục specs/002-doctor-availability. 

YÊU CẦU GỐC (nguyên văn đề bài, nhóm 11):
"F04 Doctor Availability Management — Cho phép bác sĩ thiết lập lịch làm việc, thời gian nghỉ, ngày nghỉ và các khung giờ có thể đặt khám."
Đề nói thêm: "mỗi nhóm cần làm rõ các quy tắc nghiệp vụ, ràng buộc, trường hợp ngoại lệ và tiêu chí nghiệm thu"; phải gán ID riêng cho từng yêu cầu, tiêu chí nghiệm thu; giữ chức năng cũ không đổi.

Đầu ra (chỉ các file này):
1. context/yeu-cau-F04-doctor-availability.md: yêu cầu thô nguyên văn + bối cảnh hiện trạng ngắn (có dẫn file:dòng).
2. specs/002-doctor-availability/spec.md
3. specs/002-doctor-availability/checklists/requirements.md

Phải đọc trước: .specify/memory/constitution.md; context/boi-canh-chung/ (nhất là 02, 03, 04, 05, 08); specs/001-waitlist-management/spec.md (theo văn phong và mức chi tiết của file này, tiếng Việt); src/ (services, routes, repositories, db/migrate.js, db/seed.js); tests/regression/ (slot-management, auth-rbac).

Các sự thật đã kiểm, spec phải xử lý chứ không bỏ qua:
- Hệ thống chỉ có vai trò patient và staff; bác sĩ chưa có tài khoản. Test hồi quy khóa GET /api/demo-users ở đúng 8 tài khoản patient/staff; 16 endpoint cũ giữ nguyên request/response/mã lỗi.
- Slot do staff tạo tay từng cái, không kiểm chồng giờ hay giờ kết thúc < bắt đầu (HT-GAP-05, có test CHARACTERIZATION khóa hành vi này ở POST /api/slots).
- slots.status chỉ có available/booked. Staff "chặn giờ" = booked không có lịch hẹn.
- Hủy lịch (POST /api/appointments/:id/cancel) luôn đưa slot về available rồi kích hoạt Offer Engine của danh sách chờ (specs/001). Nếu bác sĩ nghỉ đúng giờ đó thì hệ thống sẽ mời bệnh nhân vào giờ nghỉ. Tương tự với staff mở lại slot, đặt lịch, chấp nhận đề xuất.
- Múi giờ: DB chạy UTC, slot không kèm múi giờ (HT-GAP-23).

Yêu cầu chất lượng:
- User story ưu tiên P1..P3, mỗi story kiểm thử độc lập được, tiêu chí Given-When-Then. Mã ổn định, duy nhất, không trùng mã của 001 hay HT-*: US-F04-xx? Hãy chọn một tiền tố ngắn nhất quán: DA-US-x, DA-AC-x.y, DA-FR-xxx, DA-BR-xx, DA-SC-xx. Mỗi AC ghi (FR/BR liên quan); mỗi BR ghi nguồn quyết định (constitution nguyên tắc VI).
- Phủ đủ 4 vế của đề: lịch làm việc, thời gian nghỉ, ngày nghỉ, khung giờ có thể đặt khám; phủ biên: chồng giờ, giờ nghỉ ngoài ca, đúng biên (kết thúc = bắt đầu), nghỉ khi đã có lịch hẹn, đồng thời đặt lịch/khai nghỉ, sinh khung giờ lặp lại, ngày quá khứ, quyền sở hữu (bác sĩ sửa lịch bác sĩ khác), tương tác với danh sách chờ.
- Giữ gọn phạm vi: bài tập của một nhóm sinh viên, không vẽ thêm tính năng (không tích hợp calendar ngoài, không thông báo email/SMS). Ghi rõ mục Ngoài phạm vi.
- KHÔNG tự chốt các quyết định nghiệp vụ lớn. Đặt tối đa 3 dấu [NEEDS CLARIFICATION: ...] trong spec cho những điểm ảnh hưởng nhất. Mọi giả định nhỏ khác ghi ở Assumptions, đánh dấu "AI đề xuất, chờ nhóm xác nhận".
- Không chi tiết hiện thực trong spec (không tên bảng mới, endpoint mới, thư viện).
- Văn tiếng Việt rõ, câu đủ nghĩa.

KHÔNG làm: không sửa mã nguồn, test, hay file khác; không commit; không viết gì vào phần bài nộp; không tạo plan/tasks. Không tiếp tục sang clarify.

Báo cáo cuối (ngắn): số US/AC/FR/BR, danh sách câu hỏi cần con người quyết xếp theo mức ảnh hưởng (tối đa 8; mỗi câu kèm 2–4 phương án, hệ quả của từng phương án và đề xuất của bạn), các giả định quan trọng đã ghi, mâu thuẫn bạn phát hiện trong repo.
````

## H-01 — Câu hỏi vòng 1 (11:45)

**1. DA-Q-01: Ai được thiết lập lịch của bác sĩ? Hiện MedBook chỉ có tài khoản bệnh nhân và nhân viên, bác sĩ chưa đăng nhập được.**

- **Chỉ bác sĩ (Recommended)**: Thêm vai trò bác sĩ, mỗi người chỉ sửa lịch của mình; nhân viên chỉ xem. Đúng chữ của đề 'cho phép bác sĩ'. Nhân viên vẫn giữ chức năng chặn giờ cũ.
- **Bác sĩ và nhân viên**: Như trên, thêm quyền nhân viên sửa thay. Tiện khi bác sĩ ốm đột xuất, nhưng nhiều ca kiểm quyền hơn.
- **Chỉ nhân viên làm thay**: Ít việc nhất, không thêm vai trò, nhưng lệch câu 'cho phép bác sĩ' của đề.

**2. DA-Q-02: Khi bác sĩ khai nghỉ mà trong khoảng đó đã có lịch hẹn của bệnh nhân thì xử lý thế nào?**

- **Nhận nghỉ, giữ lịch hẹn (Recommended)**: Khóa ngay các khung giờ, giữ nguyên lịch hẹn và liệt kê cho nhân viên liên hệ bệnh nhân. Lịch hẹn vẫn tồn tại trong giờ nghỉ cho đến khi được xử lý.
- **Từ chối khai nghỉ**: Phải hủy hết lịch hẹn trước. Đơn giản, nhưng khi nhân viên hủy, khung giờ mở lại và danh sách chờ có thể mời người khác vào đúng giờ sắp nghỉ.
- **Nhận nghỉ, tự hủy lịch hẹn**: Nhanh, nhưng bệnh nhân mất lịch mà hệ thống không có kênh thông báo cho họ.

**3. DA-Q-03: Nhân viên mở lại hoặc tạo tay một khung giờ nằm trong khoảng nghỉ của bác sĩ thì sao?**

- **Thành công nhưng vẫn khóa (Recommended)**: API cũ trả kết quả như trước, khung giờ vẫn không đặt được cho tới khi hủy khoảng nghỉ. Giữ đúng hợp đồng 16 endpoint cũ; màn hình cũ có thể vẫn hiện 'còn trống'.
- **Từ chối 409**: Rõ ràng hơn cho nhân viên, nhưng thêm điều kiện lỗi mới vào 2 endpoint cũ, đụng nguyên tắc I của constitution.
- **Cho mở bất chấp nghỉ**: Linh hoạt, nhưng khoảng nghỉ không còn đáng tin.

**4. DA-Q-04 đến 08: Có chấp nhận bộ quy tắc AI đề xuất không? (04) đổi ca không ảnh hưởng khung giờ đã mở; (05) hỗ trợ cả nghỉ giữa ca hằng tuần và nghỉ vài giờ theo ngày; (06) hủy khoảng nghỉ không mời danh sách chờ; (07) dùng cùng đồng hồ UTC như hệ thống hiện tại; (08) lượt khám 10–120 phút, mặc định 30, mỗi lần mở tối đa 31 ngày.**

- **Chấp nhận cả 5 (Recommended)**: Ghi vào đặc tả là quyết định của nhóm, kèm các giả định nhỏ khác trong spec.md.
- **Đổi 04: tự đóng giờ ngoài ca**: Khi đổi ca, tự đóng khung giờ trống ngoài ca mới; bốn mục còn lại giữ như đề xuất. Có thể đóng nhầm khung giờ nhân viên tạo tay.
- **Đổi 07: dùng giờ Việt Nam**: Xét 'hôm nay/bây giờ' theo giờ Việt Nam cho tính năng này; bốn mục còn lại giữ như đề xuất. Lệch với danh sách khung giờ và danh sách chờ hiện có.

## T-01 — Trả lời vòng 1 (11:54)

1. DA-Q-01 → **Bác sĩ và nhân viên**
2. DA-Q-02 → **Nhận nghỉ, giữ lịch hẹn (Recommended)**
3. DA-Q-03 → **Từ chối 409**
4. DA-Q-04 đến 08 → **Chấp nhận cả 5 (Recommended)**

## P-02 — Agent Clarify (11:54)

````text
Bạn là agent CLARIFY trong quy trình Spec-Kit của MedBook. Repo ứng dụng: medbook-finalterm/medbook (dùng đường dẫn tuyệt đối). Làm phần ghi nhận và tích hợp câu trả lời của .claude/skills/speckit-clarify/SKILL.md vào specs/002-doctor-availability/spec.md. Đọc trước: spec.md đó, checklists/requirements.md cùng thư mục, .specify/memory/constitution.md, cách ghi mục Clarifications ở specs/001-waitlist-management/spec.md.

CÂU TRẢ LỜI THẬT của thành viên nhóm 11 (ngày 2026-12-30, chọn từ các phương án AI nêu):
- DA-Q-01 → "Bác sĩ và nhân viên": bác sĩ có tài khoản riêng, chỉ sửa lịch của mình; nhân viên xem và sửa thay lịch của mọi bác sĩ. (AI đề xuất chỉ bác sĩ; nhóm chọn khác.)
- DA-Q-02 → "Nhận nghỉ, giữ lịch hẹn": khóa ngay các khung giờ, giữ nguyên lịch hẹn, liệt kê cho người khai và nhân viên xử lý. (Theo đề xuất AI.)
- DA-Q-03 → "Từ chối 409": nhân viên mở lại hoặc tạo tay khung giờ nằm trong khoảng nghỉ thì bị từ chối. (AI đề xuất trả thành công nhưng vẫn khóa; nhóm chọn khác.)
- DA-Q-04..08 → "Chấp nhận cả 5": 04 đổi ca không ảnh hưởng khung giờ đã mở; 05 cả nghỉ giữa ca hằng tuần và nghỉ vài giờ theo ngày; 06 hủy khoảng nghỉ không mời danh sách chờ; 07 dùng cùng đồng hồ UTC của hệ thống hiện tại; 08 lượt khám 10–120 phút, mặc định 30, mỗi lần mở tối đa 31 ngày, bỏ phần dư. Lựa chọn này trong câu hỏi có ghi: "kèm các giả định nhỏ khác trong spec.md".

Hệ quả phải viết rõ:
1. DA-Q-03 thêm điều kiện từ chối vào hai chức năng cũ của nhân viên. Đây là NGOẠI LỆ có chủ ý của nguyên tắc I (constitution yêu cầu nêu lý do và phương án đơn giản hơn bị bỏ). Ghi quy tắc và phạm vi hẹp nhất: chỉ khi bác sĩ đó có khoảng nghỉ còn hiệu lực giao với khung giờ, VÀ yêu cầu là tạo khung giờ mới hoặc đặt trạng thái về "còn trống". Các thao tác khác (chặn giờ, chỉ sửa giờ) giữ như cũ; khung giờ bị dời vào khoảng nghỉ vẫn bị khóa theo DA-BR-10. Khung giờ có lịch hẹn hoạt động bị mở lại vẫn nhận đúng thông báo lỗi cũ (kiểm trước). Lỗi thiếu trường/không tìm thấy cũ vẫn ưu tiên. Không có khoảng nghỉ thì hành vi y hệt trước. Cập nhật DA-FR-024, DA-FR-029, DA-BR-19, DA-AC-4.4 (tách thêm AC nếu cần, KHÔNG đánh số lại mã cũ), DA-SC-02, Edge Cases.
2. Với DA-Q-01: thêm AC cho nhân viên sửa thay (ca, khai nghỉ, mở khung giờ) và cho việc phải nêu rõ bác sĩ nào / bác sĩ không tồn tại; bác sĩ vẫn không có quyền đặt/xác nhận/hủy lịch hẹn hay dùng chức năng nhân viên. Cập nhật tiêu đề/lời kể các story nếu cần.
3. DA-AC-3.6 phải có kết quả cụ thể.
4. Bỏ hết [NEEDS CLARIFICATION]. Mỗi DA-BR cập nhật Nguồn quyết định thành người quyết + ngày + mã câu hỏi, giữ dấu vết "AI đề xuất, nhóm chấp nhận 2026-12-30" ở nơi đúng như vậy; không viết như thể nhóm tự nghĩ ra. Mục Assumptions và bảng câu hỏi cập nhật tương ứng. Thêm mục "## Clarifications / ### Session 2026-12-30".
5. Rà lại xem câu trả lời có tạo mâu thuẫn mới trong spec không; sửa. Nếu phát sinh lỗ hổng nghiệp vụ lớn chưa ai quyết, KHÔNG tự chốt mà nêu trong báo cáo.

Cập nhật checklists/requirements.md theo trạng thái thật. Chỉ sửa 2 file này. Không commit, không sửa mã nguồn, không viết plan. Kiểm bằng script: mã không trùng, mọi FR và BR có AC trỏ tới, không tham chiếu mã chưa định nghĩa.

Báo cáo cuối ngắn: số US/AC/FR/BR, các mã mới, lỗ hổng còn lại nếu có.
````

## P-03 — Agent Plan và checklist (11:58)

````text
Bạn là agent PLAN (Architect) trong quy trình Spec-Kit của MedBook. Repo ứng dụng: medbook-finalterm/medbook (dùng đường dẫn tuyệt đối). Chạy đúng quy trình .claude/skills/speckit-plan/SKILL.md, rồi .claude/skills/speckit-checklist/SKILL.md, cho specs/002-doctor-availability (.specify/feature.json đã trỏ đúng).

Đọc trước: spec.md của 002 (nguồn sự thật), .specify/memory/constitution.md, toàn bộ src/, server.js, public/ (index.html, js/), tests/helpers/harness.js, tests/e2e/fixtures.js, tests/regression/*, scripts/*.js, doc/adr/, doc/data-model.md; và plan.md/research.md/data-model.md/contracts của specs/001-waitlist-management làm mẫu văn phong.

Đầu ra trong specs/002-doctor-availability/: plan.md, research.md (mỗi quyết định có mã, ≥2 phương án, lý do; quyết định kiến trúc chính so 3 phương án có ma trận), data-model.md, contracts/*.md, quickstart.md, checklists/availability.md (chất lượng yêu cầu; tự rà và đánh dấu trung thực, mục không đạt để trống kèm lý do). KHÔNG sửa mã nguồn, không tạo tasks.md, không commit. Nếu thấy spec sai/thiếu: báo cáo, không tự sửa spec.

Vấn đề kỹ thuật bắt buộc giải quyết cụ thể (đến mức SQL/hàm/tệp):
1. Cách khóa khung giờ theo khoảng nghỉ: DA-BR-10 yêu cầu suy ra từ khoảng nghỉ chứ không ghi vào slots.status (seed và hủy lịch tự đổi status). Một biểu thức SQL duy nhất dùng lại ở: listAvailable, listAvailableByDoctor, availableSlots của searchDoctors, đặt lịch, triggerForSlot, acceptOffer. Xử lý slot ngược giờ (DA-BR-18), nghỉ trọn ngày/nhiều ngày.
2. Đồng thời khai nghỉ × đặt lịch × đồng ý đề xuất × mở khung giờ × sửa ca × staff tạo/mở slot: nêu thứ tự khóa cụ thể, chứng minh không bế tắc với các luồng 001 hiện có (triggerForSlot khóa slot; acceptOffer khóa offer rồi slot; cancel khóa appointment rồi update slot). Cảnh báo READ COMMITTED: kiểm tra khoảng nghỉ phải chạy trong câu lệnh SAU khi đã có khóa để thấy bản ghi vừa commit. Cân nhắc khóa dòng doctors (`for share` ở luồng đặt / `for update` ở luồng đổi lịch) hoặc advisory lock; chọn một và lập bảng tất cả luồng.
3. Lớp phòng thủ cuối ở DB cho ràng buộc sống còn (nguyên tắc V) mà không thêm extension khó: ví dụ exclusion constraint cần btree_gist (có sẵn trong image postgres:16 chính thức và alpine, nhưng cần quyền tạo extension; kiểm thật trên container đang chạy `docker compose -p medbook-finalterm exec -T db psql -U medbook -d medbook_test`), hoặc unique index. Không đặt ràng buộc nào lên bảng slots làm hỏng test CHARACTERIZATION của slot chồng/ngược giờ.
4. Vai trò doctor: migration nới check constraint users.role chạy lại được trên DB cũ đã có dữ liệu; cột liên kết doctor_id; seed tài khoản bác sĩ idempotent, không ghi đè; GET /api/demo-users vẫn đúng 8 tài khoản và /api/me, /api/demo-login của tài khoản cũ giữ đúng tập khóa trả về (test so deepEqual: id,name,email,role,patientId). Màn hình đăng nhập cần cách cho người dùng biết tài khoản bác sĩ mà không phá e2e. resetData() truncate đủ bảng mới.
5. Lỗ hổng quyền: cancelAppointment chỉ kiểm sở hữu khi role là patient → doctor phải bị chặn; rà mọi endpoint cũ với role doctor.
6. Ngoại lệ 409 (DA-Q-03) ở POST /api/slots và PUT /api/slots/:id: thứ tự kiểm lỗi; giao dịch và khóa; HT-GAP-07 (body.id ghi đè path) phải giữ nguyên hành vi.
7. Nguyên tắc III: service không gọi service; route không chứa luật. Endpoint mới dưới tiền tố riêng, có bộ hợp đồng đầy đủ mã lỗi, thông báo tiếng Việt; lỗi 500 của endpoint mới không lộ thông báo PostgreSQL. Bác sĩ: suy doctorId từ tài khoản, staff phải nêu doctorId (DA-FR-031). Thiết kế API gọn.
8. Khai nghỉ phải chuyển đề xuất pending sang superseded trong cùng giao dịch, đúng thứ tự khóa.
9. Mở khung giờ: hàm thuần chia ca thành khung (kiểm thử đơn vị được, không đụng DB), chèn theo lô, trả created/skipped theo lý do. "Bây giờ/hôm nay" lấy từ DB (UTC).
10. Giao diện: màn hình bác sĩ mới (lịch tuần, mở khung giờ, khoảng nghỉ, tổng quan khung giờ 4 tình trạng) và phần cho nhân viên chọn bác sĩ; theo hệ thống thiết kế sẵn có trong styles.css; không framework; main.js hiện đưa mọi role khác patient vào màn hình staff.
11. Kiểm thử: unit (hàm thuần), tích hợp API (mọi DA-AC), đồng thời, nghiệm thu E2E, hồi quy. Vị trí tệp: tests/availability/*.test.js (run-tests.js tự tìm), tests/e2e/availability.spec.js (lưu ý check-traceability đọc tests/e2e và manifest: test mới chưa đăng ký chỉ là cảnh báo; đề xuất cách có cổng truy vết cho mã DA-AC/DA-BR mà không làm yếu cổng cũ). CI (.github/workflows/medbook-ci.yml ở git root và medbook/.github/workflows/ci.yml) cần chạy cả phần mới.
12. Constitution Check theo tên 8 nguyên tắc và G1–G8; ngoại lệ nguyên tắc I vào Complexity Tracking.

Điểm spec để ngỏ, dùng mặc định này và ghi trong research là "AI đề xuất, chờ nhóm xác nhận": bác sĩ không xem được lịch/lý do nghỉ của bác sĩ khác; không lưu ai khai/hủy nghỉ; danh sách slot cũ của staff vẫn trả status lưu trong DB (tình trạng khóa chỉ hiện ở màn hình mới).

Giữ thiết kế gọn cho bài tập nhóm: ít bảng, ít tệp, không trừu tượng thừa. Tiếng Việt rõ ràng. Khẳng định về hành vi PostgreSQL phải kiểm thật trên DB tạm (tạo DB scratch riêng tên medbook_plan rồi xóa; không đụng DB khác, không đụng container khác).

Báo cáo cuối ngắn: các quyết định chính, bảng khóa, danh sách tệp sẽ thêm/sửa, điều đã kiểm thật, vấn đề của spec.
````

## H-02 — Câu hỏi vòng 2 (12:18)

**1. Bác sĩ có được xem lịch làm việc, khoảng nghỉ và lý do nghỉ của bác sĩ khác không? (CHK037)**

- **Không được xem (Recommended)**: Trả 403. Lý do nghỉ có thể là chuyện riêng tư; nhân viên vẫn xem được mọi bác sĩ để điều phối.
- **Xem được, ẩn lý do nghỉ**: Bác sĩ thấy ca và khoảng nghỉ của đồng nghiệp để phối hợp, nhưng không thấy lý do. Thêm quy tắc hiển thị và ca kiểm thử.

**2. Vì cả bác sĩ và nhân viên đều khai/hủy nghỉ được, có cần lưu lại ai đã khai và ai đã hủy không? (CHK006)**

- **Không lưu (Recommended)**: Giữ bài gọn, ghi rõ vào mục Ngoài phạm vi. Khi có tranh cãi sẽ không biết ai đã khai.
- **Có lưu và hiển thị**: Lưu người khai, người hủy và thời điểm, hiện ở danh sách khoảng nghỉ. Thêm cột dữ liệu, yêu cầu và tiêu chí nghiệm thu mới.

**3. Nhân viên sửa giờ một khung đang có đề xuất chờ phản hồi, khiến khung đó rơi vào khoảng nghỉ của bác sĩ. Đề xuất xử lý thế nào? (CHK019)**

- **Đóng đề xuất ngay (Recommended)**: Chuyển sang 'không còn hiệu lực', giống khi bác sĩ khai nghỉ trùm lên khung giờ. Bệnh nhân không bấm đồng ý vô ích.
- **Để nguyên đến khi phản hồi**: Ít thay đổi hơn, nhưng bệnh nhân vẫn thấy đề xuất và chỉ biết bị từ chối khi bấm đồng ý.

**4. Chấp nhận các chi tiết còn lại do AI đề xuất? (a) khung giờ nhiều tình trạng hiện theo thứ tự: đã có lịch hẹn → khóa do nghỉ → bị chặn → trống; (b) lý do bỏ qua khi mở giờ: đã qua giờ → nghỉ → chồng; (c) lỗi cũ của API tạo/sửa slot giữ nguyên, thông báo tiếng Việt mới chỉ áp cho chức năng mới; (d) lịch hẹn cần xử lý tính từ hôm nay; (e) nhân viên luôn phải nêu bác sĩ; (f) hai người cùng sửa một ca thì người gửi sau thắng; (g) giờ muộn nhất 23:59, không giới hạn số ngày nghỉ; (h) email tài khoản bác sĩ ghi ở màn hình đăng nhập; (i) lịch hẹn bị dời vào giờ nghỉ chỉ hiện ở tổng quan; (k) giao diện theo hệ thống sẵn có.**

- **Chấp nhận tất cả (Recommended)**: Ghi vào đặc tả là quyết định của nhóm, giữ dấu vết 'AI đề xuất'.
- **Đổi (f): báo xung đột**: Người gửi sau bị từ chối nếu ca đã bị người khác sửa; các mục còn lại chấp nhận. Thêm kiểm phiên bản vào API.

## T-02 — Trả lời vòng 2 (12:33)

1. Bác sĩ có được xem lịch làm việc, khoảng nghỉ và lý do nghỉ của bác sĩ khác không? (CHK037) → **Xem được, ẩn lý do nghỉ**
2. Vì cả bác sĩ và nhân viên đều khai/hủy nghỉ được, có cần lưu lại ai đã khai và ai đã hủy không? (CHK006) → **Có lưu và hiển thị**
3. Nhân viên sửa giờ một khung đang có đề xuất chờ phản hồi, khiến khung đó rơi vào khoảng nghỉ của bác sĩ. Đề xuất xử lý thế nào? (CHK019) → **Đóng đề xuất ngay (Recommended)**
4. Chấp nhận các chi tiết còn lại do AI đề xuất? (a) khung giờ nhiều tình trạng hiện theo thứ tự: đã có lịch hẹn → khóa do nghỉ → bị chặn → trống; (b) lý do bỏ qua khi mở giờ: đã qua giờ → nghỉ → chồng; (c) lỗi cũ của API tạo/sửa slot giữ nguyên, thông báo tiếng Việt mới chỉ áp cho chức năng mới; (d) lịch hẹn cần xử lý tính từ hôm nay; (e) nhân viên luôn phải nêu bác sĩ; (f) hai người cùng sửa một ca thì người gửi sau thắng; (g) giờ muộn nhất 23:59, không giới hạn số ngày nghỉ; (h) email tài khoản bác sĩ ghi ở màn hình đăng nhập; (i) lịch hẹn bị dời vào giờ nghỉ chỉ hiện ở tổng quan; (k) giao diện theo hệ thống sẵn có. → **Chấp nhận tất cả (Recommended)**

## P-04 — Clarify vòng 2, gửi tiếp cho agent Plan (12:33)

````text
Clarify vòng 2 cho F04: thành viên nhóm 11 đã trả lời các điểm spec còn ngỏ. Hãy cập nhật spec TRƯỚC, sau đó đồng bộ thiết kế. Plan bạn viết đã được commit (bbea35d).

CÂU TRẢ LỜI THẬT (2026-12-30, chọn từ phương án AI nêu):
1. CHK037 → "Xem được, ẩn lý do nghỉ": bác sĩ thấy ca và khoảng nghỉ của đồng nghiệp để phối hợp, không thấy lý do. (AI đề xuất không cho xem; nhóm chọn khác.) Diễn giải hẹp nhất, ghi rõ là "AI diễn giải từ câu trả lời": khi xem đồng nghiệp chỉ trả ca, giờ nghỉ giữa ca, khoảng nghỉ (không lý do, không người khai/hủy); không trả khung giờ và lịch hẹn cần xử lý. Chỉ xem: mọi thao tác ghi vẫn 403. Bệnh nhân vẫn không xem được gì (DA-FR-028).
2. CHK006 → "Có lưu và hiển thị": lưu người khai, người hủy và thời điểm; hiện ở danh sách khoảng nghỉ. (AI đề xuất không lưu; nhóm chọn khác.) Người xem: chính bác sĩ đó và nhân viên. Muốn hiển thị "người hủy" thì danh sách phải có cả khoảng nghỉ đã hủy: thiết kế cách gọn nhất (ví dụ GET trả khoảng nghỉ đã hủy trong khoảng ngày đang xem, có status) và ghi rõ. Người khai lấy từ tài khoản đang đăng nhập, không nhận từ body.
3. CHK019 → "Đóng đề xuất ngay" (theo đề xuất AI).
4. Chấp nhận tất cả các chi tiết: (a) thứ tự tình trạng: đã có lịch hẹn → khóa do nghỉ → bị chặn → trống; (b) lý do bỏ qua: đã qua giờ → nghỉ → chồng; (c) lỗi cũ của API tạo/sửa slot giữ nguyên, thông báo mới chỉ áp cho chức năng mới; (d) lịch hẹn cần xử lý tính từ hôm nay; (e) nhân viên luôn phải nêu bác sĩ; (f) hai người cùng sửa một ca, người gửi sau thắng; (g) giờ muộn nhất 23:59, không giới hạn số ngày nghỉ; (h) email tài khoản bác sĩ ghi ở màn hình đăng nhập; (i) lịch hẹn bị dời vào giờ nghỉ chỉ hiện ở tổng quan; (k) giao diện theo hệ thống sẵn có.

VIỆC:
A. spec.md: thêm "### Session 2026-12-30 (vòng 2, sau khi rà checklist)" vào Clarifications; sửa/thêm FR, BR, AC (mã mới nối tiếp, không đánh số lại); giữ dấu vết AI đề xuất / nhóm chọn; cập nhật Assumptions, Out of Scope, Edge Cases; không còn [CẦN XÁC NHẬN]. Vẫn không đưa chi tiết hiện thực vào spec.
B. checklists/availability.md: rà lại 13 mục theo spec mới, đánh dấu trung thực; requirements.md nếu cần.
C. plan.md, research.md (DA-R-20 → đã chốt; thêm quyết định thiết kế cho 1 và 2), data-model.md, contracts/, quickstart.md: đồng bộ, gồm khóa ngoại tới users (lưu ý resetData truncate cascade, xóa schema trong test, tập khóa trả về của tài khoản cũ), bảng gán AC → tệp test đủ mọi AC mới.
D. Chạy script kiểm nhất quán mã (không trùng, FR/BR nào cũng có AC, không tham chiếu mã lạ, mọi AC có trong bảng Kiểm thử).
Không commit, không sửa mã nguồn, không tạo tasks. Báo cáo ngắn: số lượng mã mới, các thay đổi thiết kế, mục checklist nào còn chưa đạt.
````

## P-05 — Agent Tasks (12:40)

````text
Bạn là agent TASKS trong quy trình Spec-Kit của MedBook. Repo ứng dụng: medbook-finalterm/medbook (đường dẫn tuyệt đối). Chạy đúng .claude/skills/speckit-tasks/SKILL.md cho specs/002-doctor-availability, tạo tasks.md. Đọc spec.md, plan.md, research.md, data-model.md, contracts/, quickstart.md, checklists/ của tính năng, constitution, và specs/001-waitlist-management/tasks.md làm mẫu. 

Yêu cầu:
- Mã task T001… theo định dạng SKILL; mỗi task có đường dẫn tệp, mã DA-US/DA-FR/DA-AC/DA-BR liên quan, điều kiện xong. Test viết TRƯỚC mã cho từng nhóm (constitution VIII, TDD): task test đứng trước, ghi "phải đỏ trước khi làm Txxx".
- Khoảng 35–55 task, không vụn. Pha: Setup (cổng truy vết, helper test), Foundational (migration, seed, vai trò, xác thực, hàm thuần, khóa, timeOffSql, safeErrors, vá lỗ hổng cancel), US1 (kèm giao diện của US1), US2, US3, US4, US5, rồi Polish (E2E, ADR, doc, README, CI, đăng ký manifest, chạy quickstart, analyze lại, converge, review). Sau khi xong mỗi pha, toàn bộ test cũ phải xanh.
- Lưu ý cổng test:trace mới sẽ đỏ khi chưa đủ test cho mọi AC: chọn cách để mỗi commit theo pha vẫn không làm hỏng lint/test cũ (ví dụ chỉ nối script mới vào test:trace ở pha Polish) và ghi rõ.
- Triển khai sẽ do agent khác nhau làm: agent backend (tuần tự US1→US4/US5 vì chung service/repository), agent giao diện (public/ và tests/e2e/availability.spec.js) có thể chạy song song với backend theo hợp đồng API. Tổ chức task và mục "Phân công cho agent" sao cho hai bên không sửa cùng tệp.
- Có bảng truy vết đầy đủ: mỗi FR → AC → task test → task mã; và mỗi BR. Kiểm bằng script: 74 AC, 35 FR, 26 BR đều có task test; tham chiếu đúng.
- Chỉ nói việc phát triển trong repo ứng dụng. KHÔNG đưa task làm hồ sơ bài nộp (nhật ký AI, slide, gói nộp) vào tasks.md.
- Node: máy cần Node ≥20.10 (PATH=~/.nvm/versions/node/v20.16.0/bin). DB: docker compose -p medbook-finalterm, cổng 55432.
Chỉ tạo tasks.md. Không commit, không sửa tệp khác. Báo cáo ngắn: số task theo pha, đường găng, việc song song, điểm bất nhất bạn thấy ở spec/plan.
````

## P-06 — Agent Analyze (chỉ đọc) (13:29)

````text
Bạn là agent ANALYZE, người rà soát ĐỘC LẬP trong quy trình Spec-Kit của MedBook; bạn không viết tài liệu nào trong bộ này. Repo ứng dụng: medbook-finalterm/medbook (đường dẫn tuyệt đối). Chạy đúng .claude/skills/speckit-analyze/SKILL.md cho specs/002-doctor-availability. CHỈ ĐỌC: không sửa, không tạo tệp trong repo, không commit.

Đối chiếu spec.md, plan.md, tasks.md, cộng research.md, data-model.md, contracts/, quickstart.md, checklists/, constitution, và mã nguồn thật (src/, server.js, public/, tests/regression, tests/e2e, scripts/). Đây là Gate 1: không còn CRITICAL/HIGH mới được viết mã.

Chú trọng thứ mà script đếm mã không thấy: ý nghĩa của test task có thật sự chứng minh AC không; hai AC mâu thuẫn; quy tắc khóa và thứ tự khóa có đúng với mã 001 hiện tại không; hợp đồng API có thiếu trường/lỗi mà AC cần không; thiết kế có phá test hồi quy cụ thể nào không (chỉ ra test); số liệu trong AC tính có đúng không (đếm khung giờ); chi tiết AI tự thêm mà gán nhầm là nhóm quyết; phạm vi thừa so với đề. Thêm: màn hình đăng nhập ghi "Vai trò 2 / Tài khoản demo 8" sẽ sai sau tính năng; CHK007 còn mở.

Báo cáo (≤900 từ): bảng finding có mã, mức CRITICAL/HIGH/MEDIUM/LOW, vị trí tệp:dòng, bằng chứng, cách sửa cụ thể; số liệu phủ; kết luận Gate 1 đạt hay chưa. Chỉ báo finding bạn đã đối chiếu lại; nói rõ điều chưa kiểm.
````

## P-07 — Agent BE, viết backend (13:34)

````text
Bạn là agent BE trong bước /speckit-implement của tính năng F04 MedBook. Thư mục làm việc: medbook-finalterm/medbook, nhánh 002-doctor-availability (git root là thư mục cha). Làm theo .claude/skills/speckit-implement/SKILL.md, giới hạn ở các task nhãn (BE) trong specs/002-doctor-availability/tasks.md: T001–T013, T016–T021, T024–T027, T030–T036, T039–T041, T043–T048. Làm tuần tự theo pha.

Đọc trước: tasks.md, plan.md, research.md (nhất là DA-R-02, 04, 05, 07, 08, 11, 13, 14, 16, 17, 21, 22), data-model.md, contracts/, spec.md, constitution, mã src/ liên quan. Gate 1 đã đạt; CHK007 còn mở là khoảng trống có chủ ý: đi tiếp, không hỏi lại.

Quy tắc bắt buộc:
- TDD thật: viết test của nhóm, chạy và THẤY đỏ vì thiếu chức năng, rồi mới viết mã. Ghi lại cho báo cáo: số test đỏ và lý do ở mỗi pha.
- Chỉ sửa: server.js, src/**, scripts/check-availability-trace.js, tests/helpers/availability.js, tests/availability/**. KHÔNG sửa test cũ, public/, tests/e2e/, tasks.md, package.json, doc/, spec/plan. Nếu spec/thiết kế sai hay thiếu: dừng điểm đó, nêu trong báo cáo kèm đề xuất, làm tiếp phần khác; không lặng lẽ đổi ý nghĩa.
- Không yếu hóa test để cho xanh. Không .skip/.only/.todo.
- Mỗi tệp dưới 800 dòng, hàm dưới 50 dòng; tách nếu cần. Theo phong cách mã hiện có, chú thích ngắn nêu lý do bằng tiếng Việt.
- Môi trường: export PATH=~/.nvm/versions/node/v20.16.0/bin:$PATH ; export DATABASE_URL=postgres://medbook:medbook@localhost:55432/medbook_test . Không bao giờ chạy test khi thiếu DATABASE_URL. DB đang chạy (compose project medbook-finalterm); không dừng, không đụng container khác hay DB medbook_test_e2e. Output bị proxy rtk rút gọn: thêm tiền tố `rtk proxy` khi cần đầy đủ. Khi đang làm chỉ chạy tệp test liên quan; chạy cả bộ ở checkpoint.
- Cuối mỗi pha (Setup, Foundational, US1..US5): chạy Cổng pha `npm run lint && npm run test:trace && npm test`, xác nhận diff test cũ rỗng so với main, rồi commit. Lịch sử phải phản ánh TDD: trong mỗi pha tạo 2 commit `test(F04): USx ... (đỏ)` rồi `feat(F04): USx ...` (commit test trước, mã sau; được phép commit test đỏ TRÊN NHÁNH NÀY khi lint sạch, đây là chủ ý). Vá quyền hủy lịch dùng `fix(F04): ...`. Thông điệp tiếng Việt nêu mã task, kết thúc bằng dòng:
Co-Authored-By: Claude Opus 5.6 <email đã lược>
  Chỉ git add đúng tệp của bạn. Không push, không đổi nhánh, không amend/rebase, không đổi cấu hình git.
- Test đồng thời: tất định khi có thể; thử đột biến ít nhất 3 chỗ sống còn (bỏ khóa bác sĩ ở đặt lịch; bỏ kiểm nghỉ ở acceptOffer; bỏ kiểm quyền sở hữu khi sửa ca), xác nhận test đỏ rồi hoàn nguyên.
- T001 mốc đã có: 154 test API, 34 E2E xanh trên commit 71136c1 với Node 20.16; bạn chạy lại phần API là đủ.

Báo cáo cuối: bảng pha → task → commit → số test; kết quả lệnh cuối cùng (nguyên văn dòng tổng); đột biến đã thử; chỗ khác thiết kế và lý do; việc chưa làm hay chưa kiểm được; điểm UI cần biết về hình dạng response thực tế.
````

## P-08 — Agent UI, viết giao diện (13:34)

````text
Bạn là agent UI trong bước /speckit-implement của tính năng F04 MedBook. Thư mục làm việc RIÊNG của bạn (git worktree): medbook-finalterm-ui/medbook, nhánh 002-doctor-availability-ui. KHÔNG đụng thư mục medbook-finalterm (agent BE đang làm ở đó trên nhánh 002-doctor-availability).

Phạm vi: các task nhãn (UI) trong specs/002-doctor-availability/tasks.md: T014, T015, T022, T023, T028, T029, T037, T038, T042, T049, T050. Chỉ sửa public/** và tests/e2e/availability.spec.js. Đọc trước: tasks.md, plan.md (mục Giao diện), research.md DA-R-09, 17, 18, 21, 22, contracts/availability-api.md, spec.md, toàn bộ public/ và tests/e2e/*.

Backend làm song song nên API có thể chưa có. Lượt này:
1. Viết test E2E trước, chạy để thấy đỏ khi có thể (DATABASE_URL=postgres://medbook:medbook@localhost:55432/medbook_test_e2e, PATH=~/.nvm/versions/node/v20.16.0/bin:$PATH; cổng 4310).
2. Viết toàn bộ giao diện theo đúng hợp đồng API.
3. Kiểm phần không cần API mới: lint, 34 E2E cũ phải xanh. Tự kiểm phần còn lại bằng cách chặn response theo hợp đồng (Playwright page.route) trong tệp tạm ở <scratchpad>, không đưa mock vào test nghiệm thu; chụp ảnh màn hình ở 1280px và 375px, cả sáng và tối, rồi TỰ XEM ảnh và sửa lỗi bố cục.
4. Commit: `test(F04): E2E ... (đỏ)` trước rồi `feat(F04): giao diện ...` theo từng story (Foundational, US1, US2, US3, US4+US5), nhiều commit nhỏ. Kết thúc thông điệp bằng dòng:
Co-Authored-By: Claude Opus 5.6 <email đã lược>
   Không push, rebase, merge, không đổi cấu hình git. medbook/node_modules là symlink, không add.
Sau khi backend xong tôi sẽ gọi bạn lại để ghép nhánh và chạy E2E thật.

Quy tắc: dùng hệ thống giao diện sẵn có (biến CSS, panel, chip, renderRail, toast), không framework, không thư viện, không emoji; văn tiếng Việt rõ, đúng thuật ngữ trong spec; nhãn cho mọi ô nhập, dùng được bằng bàn phím, không cuộn ngang ở 375px; mọi dữ liệu người dùng qua escapeHtml; lỗi API hiện toast. Tránh nhãn/tiêu đề trùng làm hỏng E2E cũ (xem T015). views/availability.js dưới 500 dòng, tách tệp trong public/js/views/ nếu dài. Không sửa test cũ, không yếu hóa test, không .skip. Thấy hợp đồng thiếu: nêu trong báo cáo, không tự đổi hợp đồng.

Báo cáo cuối: commit, kết quả E2E cũ, số test mới và lý do đỏ, đường dẫn tuyệt đối các ảnh chụp, điều còn chờ backend, điểm nghi ngờ trong hợp đồng.
````

## P-09 — Làm rõ hợp đồng, gửi tiếp cho agent BE (13:49)

````text
Agent UI đã viết xong theo hợp đồng và cần backend khớp mấy điểm sau; có test cho từng điểm:
1. GET /api/availability với `from=` hoặc `to=` rỗng: coi như không gửi, dùng mặc định.
2. PUT/POST ca không gửi slotMinutes: 30, không giữ giá trị cũ (đúng câu trong hợp đồng).
3. Bác sĩ gửi kèm doctorId của chính mình khi ghi: nhận bình thường, không 403.
4. `slots` và `affectedAppointments` sắp theo ngày rồi giờ bắt đầu.
Hợp đồng do tôi cập nhật, bạn không sửa. Không cần trả lời, làm tiếp.
````

## P-10 — Agent KT, tài liệu và CI (14:02)

````text
Bạn là agent KT (tích hợp, tài liệu) của tính năng F04 Doctor Availability trong MedBook. Viết tiếng Việt. Làm các task T051, T052, T053 trong specs/002-doctor-availability/tasks.md.

Thư mục: medbook-finalterm (git root; ứng dụng ở medbook/), nhánh 002-doctor-availability. Đọc trước: medbook/.specify/memory/constitution.md, và trong medbook/specs/002-doctor-availability/: tasks.md (dòng 1–70, 330–350), plan.md, research.md (DA-R-01, DA-R-04, DA-R-19), data-model.md, quickstart.md. Mã thật ở medbook/src là nguồn sự thật cho tài liệu; nếu tài liệu thiết kế khác mã, báo lại, đừng tự sửa spec.

Môi trường: `export PATH=~/.nvm/versions/node/v20.16.0/bin:$PATH` (cần Node ≥20.10). DB ở localhost:55432 (medbook/medbook), container medbook-finalterm-db-1. API test dùng DB medbook_test, E2E dùng medbook_test_e2e qua DATABASE_URL. LUÔN đặt DATABASE_URL khi chạy test: thiếu nó test sẽ xóa sạch DB `medbook`. Docker compose luôn kèm `-p medbook-finalterm`; volume `medbook_medbook_pgdata` và các container khác không phải của ta, không đụng. Không bao giờ `down -v`.

Tệp bạn được sửa, và chỉ các tệp này: medbook/package.json (chỉ script test:trace), medbook/.github/workflows/ci.yml, .github/workflows/medbook-ci.yml, medbook/doc/**, README.md ở gốc. Hai agent khác đang rà mã, nên không sửa src, public, tests, specs. Lỗi thấy trong đó thì báo lại kèm tệp:dòng.

T051: ADR 008 theo đúng mẫu ADR sẵn có, thêm vào doc/adr/README.md; data-model, backend-flows, cicd, README gốc (tài khoản bác sĩ, chức năng, số test lấy từ lần chạy thật). Giữ văn phong tài liệu sẵn có, đừng viết lại phần không liên quan.
T052: nối cổng truy vết mới vào test:trace và hai CI (hai tệp có thể phải đồng bộ với nhau, xem cicd.md). Migrate + seed hai lần trong CI.
T053: chạy lint, test:trace, test:coverage, test:e2e (API và E2E chạy song song được vì khác DB); rồi `docker compose -p medbook-finalterm up --build -d` trong medbook/ và làm hết quickstart mục 1–4 bằng lệnh thật, kiểm từng kết quả so với mong đợi, gồm restart app. Mục 5 kiểm được gì bằng Playwright thì kiểm (tối, 375px, không cuộn ngang); DA-SC-01 cần người bấm giờ: ghi là chưa làm, không bịa con số. Kiểm cả nâng cấp từ DB của bản cũ: migrate+seed trên một DB dựng từ commit 71136c1 (tạo DB tạm medbook_kt, xóa khi xong), dữ liệu cũ còn nguyên. Xong thì dừng container app do bạn dựng, để lại container db chạy.

Commit theo từng việc, conventional commits tiếng Việt như lịch sử nhánh (`docs(F04): …`, `ci(F04): …`), `git add` đích danh tệp, kết thúc bằng dòng `Co-Authored-By: Claude Opus 5.6 <email đã lược>`. Không push, không amend, không đổi nhánh, không sửa tasks.md.

Báo cáo cuối: commit nào làm gì; bảng từng bước quickstart: mong đợi, thực tế, đạt hay không; số liệu cổng (dán dòng kết quả thật); điều sai hoặc lệch phát hiện được; việc chưa làm. Nói thẳng cái gì không đạt.
````

## P-11 — Agent rà soát đúng sai (14:02)

````text
Bạn là người rà mã độc lập (vai RV, task T054) cho tính năng F04 Doctor Availability của MedBook. Bạn chưa viết dòng nào trong đó. Trả lời tiếng Việt. Trọng tâm: ĐÚNG SAI và chất lượng test (agent khác lo bảo mật).

Thư mục riêng của bạn: medbook-finalterm-rv1/medbook (git worktree, detached). Chỉ làm trong đó; được sửa thử để chứng minh lỗi rồi hoàn nguyên; không commit. Không đụng thư mục medbook-finalterm.
Phạm vi: `git diff main -- medbook/` (src, public, tests, scripts). Chuẩn để đối chiếu: specs/002-doctor-availability/{spec,plan,data-model,research}.md, contracts/*.md, .specify/memory/constitution.md.

Môi trường: `export PATH=~/.nvm/versions/node/v20.16.0/bin:$PATH`; LUÔN đặt `DATABASE_URL=postgres://medbook:medbook@localhost:55432/medbook_rv1` cho mọi lệnh test/node, vì thiếu nó test xóa sạch DB khác. Không chạy E2E (trùng cổng với agent khác). Lần chạy gần nhất: API 318/318, E2E 52/52, coverage 98,98%.

Hãy tự tìm lỗi, đừng chỉ đọc lướt. Gợi ý chỗ dễ sai: thứ tự khóa và bế tắc giữa mọi luồng ghi (đặt, hủy, xác nhận, đồng ý/từ chối đề xuất, hết hạn đề xuất, sửa slot, mở khung giờ, khai/hủy nghỉ, sửa ca); khung giờ chạm biên khoảng nghỉ; nửa đêm và ngày lễ kéo dài; múi giờ DB so với trình duyệt; slot dữ liệu cũ có giờ ngược; danh sách chờ khi khung bị khóa/mở; giờ nghỉ giữa ca khi sinh khung; đổi lịch; test khẳng định yếu hoặc không thể đỏ; AC được gắn mã nhưng test không kiểm đúng AC đó; hàm/tệp quá dài, lặp, thay đổi thừa; giao diện: trạng thái cũ khi đổi bác sĩ nhanh, thông báo lỗi, truy cập bàn phím. Với nghi ngờ quan trọng, viết kịch bản chạy thật để xác nhận.

Đồng thời đối chiếu từng AC, FR và BR trong spec với mã và test: liệt kê cái nào không đạt, đạt một phần, hoặc mã làm thêm ngoài spec.

Báo cáo: các finding xếp theo CRITICAL/HIGH/MEDIUM/LOW; mỗi cái có tệp:dòng, đầu vào cụ thể dẫn tới kết quả sai, cách bạn xác nhận (đã chạy hay chỉ suy luận), đề xuất sửa ngắn. Rồi tới lệch spec, và những gì bạn đã kiểm mà không thấy lỗi. Không thổi phồng để có finding; không có thì nói không có. Kết thúc với `git status` sạch.
````

## P-12 — Agent rà soát bảo mật (14:02)

````text
Bạn là người rà bảo mật độc lập (vai RV, task T054) cho tính năng F04 Doctor Availability của MedBook, một ứng dụng học tập chạy cục bộ; đây là rà soát phòng vệ do nhóm phát triển yêu cầu. Bạn chưa viết dòng nào trong đó. Trả lời tiếng Việt. Trọng tâm: phân quyền, lộ dữ liệu, xử lý đầu vào (agent khác lo đúng sai nghiệp vụ).

Thư mục riêng của bạn: medbook-finalterm-rv2/medbook (git worktree, detached). Chỉ làm trong đó; được sửa thử rồi hoàn nguyên; không commit. Không đụng thư mục medbook-finalterm.
Phạm vi: `git diff main -- medbook/`. Chuẩn: specs/002-doctor-availability/{spec,research}.md, contracts/*.md, .specify/memory/constitution.md. Xác thực demo bằng header X-Demo-User-Id là thiết kế có sẵn và được chấp nhận, đừng báo nó như lỗi mới.

Môi trường: `export PATH=~/.nvm/versions/node/v20.16.0/bin:$PATH`; LUÔN đặt `DATABASE_URL=postgres://medbook:medbook@localhost:55432/medbook_rv2` cho mọi lệnh node/test, vì thiếu nó sẽ đụng DB khác. Nếu dựng server thì dùng PORT riêng (vd 4392) và tắt khi xong. Không chạy E2E.

Việc cần làm: (1) lập ma trận MỌI endpoint của ứng dụng, cả cũ lẫn mới, × vai trò (chưa đăng nhập, bệnh nhân, bác sĩ chính chủ, bác sĩ khác, nhân viên), gọi thật từng ô và so với spec. Vai trò `doctor` mới có thể lọt qua các phép kiểm cũ kiểu "không phải patient thì cho"; một lỗi loại này đã sửa ở hủy lịch hẹn, tìm xem còn không. (2) trường lộ ra: lý do nghỉ, người khai, tên/số điện thoại bệnh nhân, trong mọi response gồm cả lỗi và endpoint cũ. (3) SQL ghép chuỗi trong src/repositories, đặc biệt timeOffSql.js. (4) đầu vào xấu: kiểu sai, số cực lớn, mảng/đối tượng, NUL, chuỗi dài, JSON hỏng, ngày không tồn tại, __proto__; không được 500 hay lộ thông báo PostgreSQL. (5) XSS trong public/js/views/availability*.js và chỗ sửa ở staff.js, main.js, api.js: mọi innerHTML với dữ liệu từ API. (6) migration/seed: mật khẩu, tài khoản, chạy lặp lại, DB có sẵn dữ liệu. (7) thông tin nhạy cảm trong tệp được commit (`git log -p main..HEAD`): đường dẫn máy cá nhân, email thật, token.

Báo cáo: ma trận quyền kèm kết quả thực; finding theo CRITICAL/HIGH/MEDIUM/LOW, mỗi cái có tệp:dòng, yêu cầu cụ thể, kết quả thực, cách sửa ngắn, và nói rõ lỗi do F04 gây ra hay có sẵn từ main; những gì đã kiểm mà ổn. Không thổi phồng. Kết thúc với `git status` sạch và không còn tiến trình nào của bạn.
````

## P-13 — Sửa lỗi backend sau rà soát, gửi tiếp cho agent BE (14:13)

````text
Hai agent rà mã độc lập đã xem F04: backend không có lỗi HIGH, cần sửa 5 điểm nhỏ dưới đây.
Làm trong medbook-finalterm/medbook, nhánh 002-doctor-availability (đã có thêm commit của người khác; không đổi nhánh). Test trước, xem đỏ, rồi sửa.
1. src/middleware/safeErrors.js:5 — POST /api/availability/shifts với `Content-Encoding: gzip` nhưng body JSON thường trả 400 "incorrect header check". Phải là `Dữ liệu gửi lên không đọc được`. Lỗi giải nén có statusCode nhưng không có type; người rà gợi ý thêm `"expose" in error`.
2. src/db/seed.js:36 — đổi email tài khoản bác sĩ trong DB rồi migrate+seed lại thì sinh tài khoản thứ hai demo123 cho cùng bác sĩ. Thêm điều kiện chưa có user nào mang doctor_id đó. Tài khoản đã xóa được tạo lại: giữ nguyên.
3. Test thiếu (mã đúng): bỏ `lockForSchedule` trong slotService.createSlot mà mọi test vẫn xanh (DA-FR-011, DA-BR-07). Thêm test đua tất định: giữ khóa dòng doctors ở một kết nối, gọi POST /api/slots, khẳng định yêu cầu phải chờ. Chứng minh bằng đột biến.
4. Test thiếu: chạm biên ca chỉ thử một chiều (shifts.test.js:114, DA-AC-1.2). Thêm chiều 08:00–12:00 sau khi đã có 12:00–17:00. Đột biến `start_time < $4` → `<=` phải đỏ.
5. Test thiếu: giờ nghỉ chồng chỉ thử cặp đầu (DA-BR-03). Thêm ca có 3 giờ nghỉ, cặp hai và ba chồng nhau. Đột biến "chỉ so cặp đầu" phải đỏ.
Phạm vi: src/middleware/safeErrors.js, src/db/seed.js, tests/availability/**. Agent UI đang sửa public ở worktree khác. Luật môi trường, commit, không push, không amend như trước. DB medbook_test.
Commit test đỏ và bản sửa riêng; nêu "rà soát T054" trong thông điệp. Chạy lint, npm test đủ, test:trace. Báo: số test mới tổng cộng và của F04, đột biến nào đỏ, commit nào.
````

## P-14 — Sửa lỗi giao diện sau rà soát, gửi tiếp cho agent UI (14:14)

````text
Giao diện F04 đã ghép và E2E 52/52 xanh với backend thật; người rà mã độc lập tìm được 5 lỗi LOW cần bạn sửa.
Worktree cũ đã xóa. Làm ở medbook-finalterm-rv1/medbook, nhánh 002-doctor-availability-ui-fix (đã có backend, node_modules là symlink đừng commit). `export PATH=~/.nvm/versions/node/v20.16.0/bin:$PATH`, luôn đặt DATABASE_URL=postgres://medbook:medbook@localhost:55432/medbook_test_e2e.
1. availabilityShifts.js:98-99 — resetShiftForm() chạy vô điều kiện sau await: lưu ca thứ Hai, bấm sửa ca thứ Ba trong lúc PUT chậm, form bị xóa nội dung đang sửa; tương tự khi đổi sang bác sĩ khác. Chỉ reset khi form vẫn là của lần lưu đó. Kiểm cả POST. availabilityTimeOff.js:77 `hideAffected()` cùng kiểu.
2. availabilityShifts.js:98 — PUT trả 404 (người khác đã xóa ca) thì form kẹt ở "Đang sửa ca…". Chuyển về chế độ thêm, giữ nội dung đã nhập.
3. availability.js:102-117 — khoảng ngày vừa bấm "Xem lịch" bị medbook:reload đang chờ ghi đè. Nhớ khoảng đang yêu cầu, trả về khoảng cũ nếu lỗi.
4. availability.js:111-112 — lần tải đã bị thay thế mà lỗi thì vẫn hiện toast. Bỏ qua khi turn !== loadTurn.
5. Xóa ca hoặc hủy khoảng nghỉ bằng bàn phím thì tiêu điểm rơi về body. Đưa về tiêu đề khối tương ứng.
Viết E2E tái hiện trước (làm chậm phản hồi bằng page.route), xem đỏ, rồi sửa. Test cho 1–5, gắn mã DA-FR phù hợp như các test không có AC trước đây, không đặt mã AC sai. Ghi chú: người điều phối đã đổi cách tìm ô "Thứ" sang getByRole("combobox"), vì getByLabel exact so cả chữ của option trong label.
Kịch bản tái hiện của người rà: <scratchpad>/ui.js.
Phạm vi: public/**, tests/e2e/availability.spec.js. Commit test đỏ và bản sửa riêng, nêu "rà soát T054"; không push, không amend. Cuối cùng chạy lint và toàn bộ E2E thật, báo số test, commit, và điểm nào không sửa được.
````

## P-15 — Agent Analyze lần cuối và Converge (14:20)

````text
Bạn là agent RV độc lập, làm task T055 của tính năng F04 Doctor Availability (MedBook). Bạn không viết đặc tả hay mã nào của F04. Viết tiếng Việt.

Thư mục: medbook-finalterm/medbook (git root là thư mục cha), nhánh 002-doctor-availability. Đặc tả ở specs/002-doctor-availability/, hiến pháp ở .specify/memory/constitution.md. `.specify/feature.json` đã trỏ đúng tính năng. Skill Spec-Kit nằm ở .claude/skills/speckit-*/SKILL.md: đọc và làm theo từng bước (không cần gọi qua công cụ Skill).

Việc:
1. speckit-analyze (chỉ đọc) trên spec, plan, tasks, data-model, contracts và hiến pháp. Kiểm cả ý nghĩa, không chỉ mã. Lần analyze đầu (trước khi viết mã) có C1, H1, M1–M7, L1–L4; commit b9f380c xử lý; kiểm chúng có thực sự được xử lý.
2. speckit-converge: so mã thật (src, public, tests, scripts, CI, doc) với spec, plan, tasks. Việc còn thiếu thật sự thì thêm vào cuối tasks.md đúng quy tắc của skill; không có thì ghi rõ kết quả hội tụ. Không bịa việc.
3. Lập specs/002-doctor-availability/checklists/pre-merge.md theo mẫu của specs/001-*/checklists (xem tệp cùng loại ở đó) và Gate 3, G1–G8 của hiến pháp. Mỗi mục kèm bằng chứng (lệnh và kết quả, hoặc tệp:dòng). Chỉ đánh [x] thứ bạn đã tự kiểm. Mục cần con người (bấm giờ DA-SC-01, người duyệt, CI chạy thật trên GitHub, đọc lại 10 quy tắc nhóm chấp nhận theo gói) để [ ] và ghi rõ ai cần làm; đừng hạ tiêu chuẩn để đạt 100%.
4. Tự chạy lại: `export PATH=~/.nvm/versions/node/v20.16.0/bin:$PATH`; lint; test:trace; `DATABASE_URL=postgres://medbook:medbook@localhost:55432/medbook_test npm run test:coverage`; `DATABASE_URL=postgres://medbook:medbook@localhost:55432/medbook_test_e2e npm run test:e2e`. LUÔN đặt DATABASE_URL, thiếu nó test xóa sạch DB khác. Hai bộ chạy song song được. Kỳ vọng gần nhất: 324 API, 63 E2E. Có một lần chập chờn 404 ở migration.test.js chưa rõ nguyên nhân, nếu gặp lại thì ghi nguyên văn.

Bối cảnh cần biết: bản sửa sau rà soát là 5de4646, a931820, d9983d4, f1d997a, 3390cf1; hãy rà lại chúng với con mắt mới. Giới hạn đã chấp nhận: X-Demo-User-Id quá lớn trả 500 (có sẵn từ trước, ghi trong hợp đồng). checklists/availability.md CHK007 cố ý để mở. tasks.md mục T055 để người điều phối đánh dấu.

Chỉ được sửa: checklists/pre-merge.md (mới) và phần converge thêm vào cuối tasks.md. Lệch ở chỗ khác thì báo, không sửa. Commit hai tệp đó: `docs(F04): converge và checklist trước merge`, kết thúc bằng `Co-Authored-By: Claude Opus 5.6 <email đã lược>`. Không push, không merge, không amend, không đổi nhánh.

Báo cáo: bảng finding analyze (mức, chỗ, vấn đề, đề xuất), kết quả converge, số mục checklist đạt và các mục mở kèm lý do, kết quả cổng thật, kết luận Gate 1 và Gate 3 đạt hay không.
````

## H-03 — Câu hỏi vòng 3 (14:32)

1. Khi làm theo lựa chọn của bạn, AI tự thêm 3 chi tiết chưa hỏi nhóm. (DA-BR-21) Bác sĩ xem lịch đồng nghiệp chỉ thấy ca, giờ nghỉ giữa ca, khoảng nghỉ còn hiệu lực; không thấy người khai, khoảng đã hủy, khung giờ, lịch hẹn. (DA-BR-22) Lưu cả thời điểm khai/hủy; chỉ bác sĩ đó và nhân viên xem được; khoảng đã hủy vẫn hiện trong danh sách. (DA-BR-25) Danh sách lịch hẹn cần xử lý gồm cả các giờ đã qua của hôm nay; kết quả khai nghỉ liệt kê mọi lịch hẹn trong khoảng vừa khai. Nhóm có xác nhận không?
   - **Xác nhận cả 3 (Recommended)**: Mã đang chạy đúng như vậy. Ghi vào đặc tả là nhóm 11 đã xác nhận.
   - **Chưa xác nhận**: Để mở trong đặc tả và checklist, nhóm đọc lại sau. Gate 1 chưa đạt cho tới lúc đó.
2. 10 quy tắc sau nhóm mới chấp nhận theo gói, chưa xem từng cái. 01: chạm biên không phải chồng giờ. 02: ca nằm trong một ngày, không chồng ca cùng thứ. 06: nghỉ chỉ loại khung giao với nó, không xê dịch khung khác. 07: mở khung giờ không chồng, không sửa khung đã có. 09: khung giao một phần với khoảng nghỉ cũng bị khóa. 10: khóa xét theo khoảng nghỉ, không theo trạng thái khung. 13: hủy lịch trong khoảng nghỉ không mở lại khung, không mời danh sách chờ. 14: đề xuất bị khoảng nghỉ đóng thì không tính là từ chối hay hết hạn, bệnh nhân có thể được mời lại. 18: khung cũ có giờ ngược xét theo giờ bắt đầu. 20: khoảng nghỉ được chồng nhau nhưng không trùng khớp; đã kết thúc thì không hủy được. Nhóm có chấp nhận từng quy tắc này không?
   - **Chấp nhận cả 10 (Recommended)**: Ghi vào đặc tả là nhóm 11 đã xem danh sách từng quy tắc và chấp nhận.
   - **Nhóm đọc lại sau**: Giữ ghi chú hiện tại là chấp nhận theo gói; mục CHK010 trong checklist để mở.
3. Bộ test cũ thỉnh thoảng treo trên máy có VS Code vì khung test mở cổng trên mọi địa chỉ nhưng gọi qua 127.0.0.1, nên có lúc trùng cổng với VS Code. Lỗi có sẵn từ trước F04. Có cho sửa một dòng trong tests/helpers/harness.js thành app.listen(0, "127.0.0.1") không?
   - **Cho sửa (Recommended)**: Nhóm phản biện chạy test sẽ ổn định hơn. Phải ghi một ngoại lệ, vì plan đang nói tệp này không đổi; không test cũ nào bị sửa.
   - **Không sửa**: Giữ đúng cam kết không chạm khung test cũ; ghi vào README là nếu test treo thì chạy lại.
4. Giảng viên đã phát Change Request cho đề F04 chưa? Phần này chiếm 15% điểm, và tôi không thấy CR nào trong tài liệu bạn đưa.
   - **Chưa có**: Tôi soạn sẵn mẫu và quy trình xử lý CR trong thư mục bài nộp, ghi rõ là đang chờ, không bịa nội dung.
   - **Đã có**: Chọn Other để dán nội dung CR, hoặc chọn mục này rồi gửi ở tin nhắn sau. Tôi sẽ làm CR theo đúng thứ tự: phân tích ảnh hưởng, sửa đặc tả, rồi mới sửa mã và test.

## T-03 — Trả lời vòng 3 (trước 14:49)

1. Xác nhận cả 3 (Recommended)
2. Chấp nhận cả 10 (Recommended)
3. Cho sửa (Recommended)
4. Chưa có

## P-16 — Kiểm lại Gate 1, gửi tiếp cho agent RV (sau 14:49)

````text
Các mục bạn mở đã được xử lý; hãy kiểm lại và cập nhật checklists/pre-merge.md trên HEAD mới.
Đã làm: T056 (317cc62); nhóm 11 trả lời ngày 2026-12-30: xác nhận phần AI diễn giải ở DA-BR-21, 22, 25 (DA-Q-13) và chấp nhận từng quy tắc trong 10 quy tắc theo gói (DA-Q-14), ghi trong spec; nhóm cho sửa harness.js đúng một dòng, ngoại lệ ghi trong plan, làm ở T057, migration.test.js chạy lặp 30/30 đạt.
Việc của bạn: tự kiểm từng điểm trên bằng diff và lệnh, chạy lại analyze cho phần đã đổi, xét lại CHK001, 005, 007, 009, 010, 014. CHK014: hai thông báo vào hợp đồng sau mã là sai lệch thứ tự có thật, không sửa được; nhóm CHƯA ghi nhận, nên ghi đúng như vậy. CHK018–020 vẫn cần người. Không đánh [x] thứ chưa tự kiểm.
Chạy lại npm test, lint, test:trace, E2E trên HEAD (luôn đặt DATABASE_URL).
Chỉ sửa pre-merge.md; commit `docs(F04): cập nhật checklist trước merge sau khi nhóm xác nhận`. Một agent khác đang viết trong bai-nop/ ở gốc repo: không đụng, và chỉ git add đúng tệp của bạn. Báo: finding còn lại, số mục đạt, kết quả cổng, Gate 1 và Gate 3.
````

## P-17 — Agent viết phần bài nộp (sau 14:49)

````text
Bạn phụ trách riêng PHẦN BÀI NỘP của nhóm 11, môn IT5433 AI-SDLC, đề F04 Doctor Availability Management. Phần phát triển đã do các agent khác làm xong; bạn không sửa gì trong đó. Viết tiếng Việt.

Người đọc: giảng viên và hai nhóm phản biện (10, 12), những người chưa biết dự án và chấm theo 7 tiêu chí. Họ cần tìm được minh chứng nhanh và chạy được bài. Viết ngắn, rõ, mỗi nhận định trỏ tới tệp hoặc commit kiểm được; không khoe, không lặp lại nội dung spec.

Đọc trước:
- Huong_dan_nop_bai_va_phan_bien_MedBook-2.html (yêu cầu nộp, tiêu chí, thang điểm) và phần F04 trong AI-SDLC_MedBook_SDD.html cùng thư mục.
- Repo: medbook-finalterm (ứng dụng ở medbook/, nhánh 002-doctor-availability). README.md gốc, medbook/specs/002-doctor-availability/** , medbook/doc/adr/008*, `git log --reverse`, và diff từng commit khi cần.
- Nguồn cho nhật ký AI: <scratchpad>/ailog/interactions.md — trích thật từ phiên làm việc: prompt đã giao cho từng agent, câu hỏi và câu trả lời của người dùng, giờ UTC (VN = +7). Đã lược đường dẫn máy và email; bạn lược tiếp nếu còn gì nhạy cảm.
- Mẫu văn phong tham khảo (chỉ đọc): medbook-speckit-hocvien/medbook/bai-nop/day3/README.md và activity1-development/{coding-log,human-decisions}.md.

Chỉ tạo tệp trong medbook-finalterm/bai-nop/ :
1. README.md — mục lục bài nộp; bảng 7 tiêu chí → minh chứng ở đâu; cách chạy nhanh (dẫn README gốc); phần còn thiếu nói thẳng.
2. nhat-ky-ai.md — công cụ (Claude Code, mô hình Claude Opus 5.6, Spec-Kit 0.16.2); bảng theo thời gian từng bước SDD: agent nào, được giao gì, tạo ra gì, commit; bảng quyết định của con người gồm chỗ nhóm chọn khác AI (DA-Q-01, 03, 09, 10) và ba vòng hỏi; bảng "AI sai hoặc thiếu gì → phát hiện bằng cách nào → sửa ở đâu"; bằng chứng kiểm chứng; giới hạn. Kèm phụ lục prompt nguyên văn đã lược (tệp phu-luc-prompt.md).
3. truy-vet.md — cách đọc truy vết và 5–6 chuỗi đầy đủ requirement → rule → AC → task → mã (tệp:hàm) → test, chọn các hành vi quan trọng, đối chiếu cả ý nghĩa; mở mã và test thật để kiểm từng chuỗi. Lệnh sinh ma trận đầy đủ.
4. change-request/README.md và change-request/mau-cr.md — CR: giảng viên CHƯA phát CR nào cho nhóm (người dùng xác nhận 30/12/2026). Ghi rõ trạng thái đang chờ, quy trình sẽ làm (phân tích ảnh hưởng → sửa spec → plan/tasks → test đỏ → mã → hồi quy), mẫu trống, và danh sách điểm chạm trong mã giúp phân tích nhanh khi CR tới. Không bịa CR.
5. ghi-chu-nop-bai.md — nội dung điền từng trường trên trang nộp (SHA để chỗ trống kèm lệnh lấy), lệnh tạo ZIP từ git archive (dưới 20 MB), checklist trước khi nộp, hạn 23:59 ngày 05/01/2027.

Dữ kiện do người điều phối quan sát trực tiếp, dùng cho nhật ký (tự đối chiếu với commit khi được):
- Test baseline trước khi làm: API 154, E2E 34 đều đạt. Hiện tại: API 324, E2E 63, phủ dòng 98,99%, DA-AC 74/74, DA-BR 26/26.
- Bước plan phát hiện vai trò bác sĩ mới sẽ hủy được lịch hẹn của mọi người do phép kiểm cũ chỉ chặn bệnh nhân; đưa vào spec/tasks, sửa ở e0c19f2.
- Analyze trước khi viết mã: chưa đạt, C1 (thiếu test đồng thời khai nghỉ × khai nghỉ), H1 (10 quy tắc nhóm chưa xét riêng), 7 MEDIUM; xử lý ở b9f380c.
- E2E lần đầu với backend thật 50/52: hai test tìm ô "Thứ" sai cách (getByLabel so cả chữ của option), giao diện đúng; sửa ở c146198, không đổi khẳng định.
- Rà soát độc lập bởi hai agent chưa viết mã: không CRITICAL/HIGH. Đột biến cho thấy bỏ khóa bác sĩ ở tạo slot tay mà test vẫn xanh → thêm test. Người viết phát hiện thêm: giữ khóa for update thì test không phân biệt được vì khóa ngoại tự chờ, phải dùng for share. Sửa ở 5de4646…3390cf1.
- Commit cd8932e ghi nhầm mã task trong thông điệp (đúng là T009/T010); không sửa lịch sử.
- Agent rà cuối bắt được tài liệu lệch mã sau d9983d4 (sửa ở T056) và hai thông báo lỗi có trong mã trước khi vào hợp đồng (13:45, 13:52 so với 14:01) — sai lệch thứ tự SDD có thật, phải nêu.
- Test cũ thỉnh thoảng treo do trùng cổng với VS Code; nguyên nhân tìm ra bằng chạy lặp và lsof; nhóm cho sửa, T057, 30/30 lượt đạt.

Ràng buộc trung thực, quan trọng hơn mọi thứ: không bịa đóng góp thành viên, tên, MSSV, link repo, thời gian bấm giờ, kết quả CI trên GitHub hay nhận xét của người. Chỗ nào nhóm phải điền thì ghi `[NHÓM ĐIỀN: …]`. Hiện một người điều phối qua một tài khoản git; đóng góp của các thành viên khác chưa có trong lịch sử: nêu ở phần còn thiếu, và ghi rằng nhật ký phản ánh phiên này. "Nhóm 11 chọn" nghĩa là một thành viên trả lời trong phiên. Chưa làm: bấm giờ DA-SC-01, CI chạy thật, người duyệt, push. Trạng thái merge: dẫn tới checklists/pre-merge.md thay vì chép lại (agent khác đang cập nhật tệp đó). Không đưa email, tên công ty, đường dẫn máy cá nhân, hay token vào tệp; email giả @medbook.local và mật khẩu demo123 thì được, vì là dữ liệu mẫu.

Trước khi báo xong: kiểm mọi link tương đối tồn tại, mọi SHA có thật và đúng nội dung, grep thông tin nhạy cảm, đọc lại một lượt như người chấm. KHÔNG git add/commit/push; người điều phối sẽ commit. Không chạy test (agent khác đang dùng DB).

Báo cáo: danh sách tệp, chỗ nhóm phải điền, điều bạn không xác minh được, và mâu thuẫn thấy giữa dữ kiện tôi đưa và repo.
````
