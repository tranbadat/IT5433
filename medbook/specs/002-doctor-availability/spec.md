# Feature Specification: Quản lý lịch làm việc và thời gian nghỉ của bác sĩ

**Feature Branch**: `002-doctor-availability`

**Created**: 2026-12-30

**Status**: Draft

**Input**: User description: "F04 Doctor Availability Management — Cho phép bác sĩ thiết lập lịch làm việc, thời gian nghỉ, ngày nghỉ và các khung giờ có thể đặt khám."

**Bối cảnh**: [yeu-cau-F04-doctor-availability.md](../../context/yeu-cau-F04-doctor-availability.md)

## Quy ước

**Mã.** `DA-US` là user story, `DA-AC` là tiêu chí nghiệm thu, `DA-FR` là yêu cầu chức năng, `DA-BR`
là quy tắc nghiệp vụ, `DA-SC` là tiêu chí thành công, `DA-Q` là câu hỏi đã hỏi nhóm 11. Mã của
đặc tả danh sách chờ được viết kèm số đặc tả, ví dụ `001/FR-006`. Mã `HT-*` thuộc bộ hiện trạng.

**Thuật ngữ.**

| Từ dùng trong đặc tả | Nghĩa |
| --- | --- |
| Ca làm việc | Khoảng giờ làm việc lặp lại hằng tuần vào một thứ nhất định, ví dụ thứ Hai 08:00–12:00 |
| Giờ nghỉ giữa ca | Khoảng nghỉ lặp lại hằng tuần, nằm trong một ca, ví dụ 10:00–10:15 |
| Khoảng nghỉ | Khai báo nghỉ theo ngày cụ thể: nghỉ trọn một hay nhiều ngày, hoặc nghỉ vài giờ trong một ngày |
| Mở khung giờ | Tạo các khung giờ bệnh nhân đặt được, dựa trên ca làm việc, cho một khoảng ngày |
| Khung giờ bị khóa do nghỉ | Khung giờ giao với ít nhất một khoảng nghỉ còn hiệu lực, nên không đặt được |
| Lịch hẹn đang hoạt động | Lịch hẹn đã đặt hoặc đã xác nhận, chưa bị hủy |
| Khoảng nghỉ còn hiệu lực | Khoảng nghỉ chưa bị hủy. Khoảng nghỉ đã qua vẫn khóa các khung giờ nằm trong nó, chỉ là không hủy được nữa |
| Mở lại khung giờ | Nhân viên đặt trạng thái một khung giờ về "còn trống" bằng chức năng cũ; khác với "mở khung giờ" ở trên |
| Người khai, người hủy | Tài khoản đã khai hoặc đã hủy một khoảng nghỉ; có thể là bác sĩ đó hoặc một nhân viên |
| Đồng nghiệp | Bác sĩ khác với bác sĩ có lịch đang được xem |

**Người thao tác.** Bác sĩ thao tác trên lịch của chính mình; nhân viên thao tác thay trên lịch của mọi bác
sĩ (DA-Q-01). Tiêu chí nghiệm thu viết "bác sĩ" mô tả trường hợp bác sĩ tự làm. Khi nhân viên làm thay, quy tắc
kiểm dữ liệu và tác động lên lịch giống hệt; chỉ khác là nhân viên thấy thêm thông tin liên hệ của bệnh nhân.

## Clarifications

### Session 2026-12-30

Thành viên nhóm 11 trả lời bằng cách chọn trong các phương án AI nêu.

- Q: DA-Q-01 — Ai được thiết lập lịch của bác sĩ, khi hiện nay bác sĩ chưa có tài khoản? → A: Bác sĩ và nhân
  viên. Bác sĩ có tài khoản riêng và chỉ sửa lịch của mình; nhân viên xem và sửa thay lịch của mọi bác sĩ.
  (AI đề xuất chỉ bác sĩ; nhóm chọn khác.)
- Q: DA-Q-02 — Khi khai nghỉ mà trong khoảng đó đã có lịch hẹn của bệnh nhân thì xử lý thế nào? → A: Nhận nghỉ,
  giữ lịch hẹn. Khung giờ bị khóa ngay, lịch hẹn giữ nguyên và được liệt kê cho người khai và nhân viên xử lý.
  (Theo đề xuất của AI.)
- Q: DA-Q-03 — Nhân viên mở lại hoặc tạo tay một khung giờ nằm trong khoảng nghỉ của bác sĩ thì sao? → A: Từ
  chối với mã 409. (AI đề xuất cho thao tác thành công nhưng khung giờ vẫn khóa; nhóm chọn khác.)
- Q: DA-Q-04 đến DA-Q-08 — Có chấp nhận bộ quy tắc AI đề xuất không?
  → A: Chấp nhận cả 5. (04) Đổi ca không ảnh hưởng khung giờ đã mở. (05) Hỗ trợ cả nghỉ giữa ca hằng tuần và nghỉ
  vài giờ theo ngày. (06) Hủy khoảng nghỉ không mời danh sách chờ. (07) Dùng cùng đồng hồ UTC của hệ thống hiện
  tại. (08) Lượt khám 10–120 phút, mặc định 30 phút; mỗi lần mở tối đa 31 ngày; bỏ phần dư.
  Nguyên văn mô tả của lựa chọn này: "Ghi vào đặc tả là quyết định của nhóm, kèm các giả định nhỏ khác trong
  spec.md." Câu hỏi **không liệt kê** từng giả định nhỏ. Vì vậy DA-BR-01, 02, 06, 07, 09, 10, 13, 14, 18, 20 được chấp
  nhận theo gói. Nhóm xem riêng từng quy tắc sau đó, ở DA-Q-14.

### Session 2026-12-30 (vòng 2, sau khi rà checklist)

Rà [checklists/availability.md](./checklists/availability.md) còn 13 mục chưa đạt. Thành viên nhóm 11 trả lời bằng cách chọn trong
các phương án AI nêu.

- Q: DA-Q-09 (CHK037) — Bác sĩ có được xem lịch làm việc, khoảng nghỉ và lý do nghỉ của bác sĩ khác không? → A: Xem
  được, ẩn lý do nghỉ. (AI đề xuất không cho xem; nhóm chọn khác.) Phần chi tiết là **AI diễn giải từ câu trả lời** theo
  nghĩa hẹp nhất: chỉ thấy ca, giờ nghỉ giữa ca và khoảng nghỉ còn hiệu lực; không thấy lý do, người khai, người hủy, khung
  giờ và lịch hẹn; không thay đổi được gì.
- Q: DA-Q-10 (CHK006) — Có cần lưu lại ai đã khai và ai đã hủy khoảng nghỉ không? → A: Có lưu và hiển thị. (AI đề xuất
  không lưu; nhóm chọn khác.) Phần chi tiết là **AI diễn giải từ câu trả lời**: lưu cả thời điểm; người xem được là chính bác
  sĩ đó và nhân viên; danh sách có thêm khoảng nghỉ đã hủy, vì nếu không thì không có chỗ hiện người hủy.
- Q: DA-Q-11 (CHK019) — Nhân viên sửa giờ một khung đang có đề xuất chờ phản hồi, khiến khung đó rơi vào khoảng nghỉ thì
  xử lý đề xuất thế nào? → A: Đóng đề xuất ngay. (Theo đề xuất của AI.)
- Q: DA-Q-12 — Có chấp nhận các chi tiết còn lại do AI đề xuất không? → A: Chấp nhận tất cả.
  - (a) Khung giờ có nhiều tình trạng hiện theo thứ tự: đã có lịch hẹn → khóa do nghỉ → bị chặn → trống.
  - (b) Lý do bỏ qua khi mở khung giờ xét theo thứ tự: đã qua giờ → nghỉ → chồng giờ.
  - (c) Lỗi cũ của chức năng tạo và sửa khung giờ giữ nguyên; yêu cầu thông báo tiếng Việt chỉ áp cho chức năng mới.
  - (d) Lịch hẹn cần xử lý tính từ hôm nay.
  - (e) Nhân viên luôn phải nêu bác sĩ.
  - (f) Hai người cùng sửa một ca thì người gửi sau thắng.
  - (g) Giờ muộn nhất là 23:59; không giới hạn số ngày của một khoảng nghỉ.
  - (h) Email các tài khoản bác sĩ được ghi ở màn hình đăng nhập.
  - (i) Lịch hẹn bị dời vào khoảng nghỉ chỉ hiện ở phần tổng quan, không có thông báo riêng.
  - (k) Giao diện theo hệ thống sẵn có.

### Session 2026-12-30 (vòng 3, sau khi viết mã)

Lần analyze cuối (T055) báo hai nhóm quy tắc chưa được nhóm xét riêng. Mã đã chạy theo các quy tắc này trước khi hỏi; câu trả lời
không làm đổi hành vi nào.

- Q: DA-Q-13 — Phần chi tiết do AI diễn giải ở DA-BR-21, DA-BR-22 và DA-BR-25 có đúng ý nhóm không? → A: Xác nhận cả 3.
- Q: DA-Q-14 — Nhóm có chấp nhận từng quy tắc DA-BR-01, 02, 06, 07, 09, 10, 13, 14, 18, 20 không, khi mỗi quy tắc được nêu tóm tắt
  trong câu hỏi? → A: Chấp nhận cả 10.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - DA-US-1: Bác sĩ thiết lập lịch làm việc hằng tuần (Priority: P1)

Bác sĩ khai các ca làm việc của mình theo thứ trong tuần, kèm giờ nghỉ giữa ca và độ dài mỗi lượt
khám. Lịch này là khuôn để mở khung giờ; bản thân nó chưa tạo ra khung giờ nào. Nhân viên làm thay được
cho bất kỳ bác sĩ nào.

**Why this priority**: Hai vế "lịch làm việc" và "thời gian nghỉ" của đề bắt đầu từ đây. Không có
lịch thì không có căn cứ để mở khung giờ hàng loạt.

**Independent Test**: Khai một ca có giờ nghỉ giữa ca, xem lại lịch và thấy đúng dữ liệu vừa khai.
Không cần khung giờ hay lịch hẹn nào.

**Acceptance Scenarios**:

1. **DA-AC-1.1** — **Given** bác sĩ chưa có ca nào vào thứ Hai, **When** bác sĩ thêm ca thứ Hai
   08:00–12:00 với độ dài lượt khám 30 phút, **Then** ca được lưu và hiện đúng khi xem lại lịch.
   *(DA-FR-001, DA-FR-004)*
2. **DA-AC-1.2** — **Given** đã có ca thứ Hai 08:00–12:00, **When** bác sĩ thêm ca thứ Hai
   12:00–17:00, **Then** hệ thống chấp nhận vì hai ca chỉ chạm nhau ở biên. *(DA-FR-005, DA-BR-01,
   DA-BR-02)*
3. **DA-AC-1.3** — **Given** đã có ca thứ Hai 08:00–12:00, **When** bác sĩ thêm ca thứ Hai
   11:30–14:00, **Then** hệ thống từ chối, nêu rõ ca bị chồng giờ, và lịch cũ không đổi.
   *(DA-FR-005, DA-BR-02)*
4. **DA-AC-1.4** — **Given** bác sĩ đang thêm ca, **When** giờ kết thúc bằng hoặc sớm hơn giờ bắt
   đầu (09:00–09:00, 10:00–09:00), hoặc giờ sai định dạng (25:99), **Then** hệ thống từ chối bằng thông
   báo tiếng Việt nêu đúng lý do, không lộ chi tiết kỹ thuật, và không lưu gì. *(DA-FR-005, DA-FR-030,
   DA-BR-02)*
5. **DA-AC-1.5** — **Given** ca thứ Hai 08:00–12:00, **When** bác sĩ thêm giờ nghỉ 10:00–10:15 và
   giờ nghỉ 11:30–12:00, **Then** cả hai được lưu; giờ nghỉ được phép chạm biên của ca. *(DA-FR-006,
   DA-BR-03)*
6. **DA-AC-1.6** — **Given** ca thứ Hai 08:00–12:00 có giờ nghỉ 10:00–10:15, **When** bác sĩ thêm giờ
   nghỉ 11:45–12:15 (vượt ra ngoài ca) hoặc 10:10–10:30 (chồng giờ nghỉ đã có), **Then** hệ thống từ
   chối và lịch cũ không đổi. *(DA-FR-006, DA-BR-03)*
7. **DA-AC-1.7** — **Given** ca thứ Hai 08:00–12:00, **When** bác sĩ nhập độ dài lượt khám không hợp
   lệ (0 phút, 7 phút, 150 phút, hoặc dài hơn chính ca đó), **Then** hệ thống từ chối và nêu giới hạn
   cho phép. *(DA-FR-005, DA-BR-04)*
8. **DA-AC-1.8** — **Given** ca thứ Hai 08:00–12:00 đã được dùng để mở khung giờ và có khung giờ đã
   được đặt, **When** bác sĩ sửa ca thành 08:00–10:00 hoặc xóa ca, **Then** các khung giờ đã mở và
   lịch hẹn giữ nguyên; thay đổi chỉ áp dụng cho lần mở khung giờ sau. *(DA-FR-007, DA-BR-11)*
9. **DA-AC-1.9** — **Given** thứ Ba chưa có ca nào, **When** hai yêu cầu thêm ca 08:00–12:00 và
   10:00–14:00 cho cùng bác sĩ đến gần như đồng thời, **Then** đúng một ca được lưu, yêu cầu còn lại
   bị từ chối vì chồng giờ. *(DA-FR-008, DA-BR-02)*
10. **DA-AC-1.10** — **Given** bác sĩ A đã đăng nhập, **When** bác sĩ A thêm, sửa hoặc xóa ca của bác
    sĩ B, **Then** hệ thống từ chối vì không đủ quyền và lịch của bác sĩ B không đổi. Bệnh nhân làm
    việc này cũng bị từ chối. *(DA-FR-002, DA-BR-16)*
11. **DA-AC-1.11** — **Given** nhân viên đã đăng nhập, **When** nhân viên thêm, sửa rồi xóa một ca kèm giờ
    nghỉ giữa ca cho bác sĩ B, **Then** từng thay đổi được lưu vào lịch của bác sĩ B và bác sĩ B thấy đúng
    như vậy khi xem lịch của mình; lịch của các bác sĩ khác không đổi. *(DA-FR-001, DA-FR-002, DA-BR-16)*
12. **DA-AC-1.12** — **Given** nhân viên đang thêm ca, **When** nhân viên không nêu bác sĩ nào, hoặc nêu một
    bác sĩ không tồn tại, **Then** hệ thống từ chối, báo thiếu bác sĩ hoặc không tìm thấy bác sĩ tương ứng, và
    không lưu gì. *(DA-FR-031, DA-FR-030, DA-BR-16)*
13. **DA-AC-1.13** — **Given** bác sĩ B và nhân viên cùng đang mở ca thứ Hai 08:00–12:00 không có giờ nghỉ, **When** bác sĩ B
    lưu ca với giờ nghỉ 10:00–10:15, sau đó nhân viên lưu ca thành 08:00–11:00 không có giờ nghỉ, **Then** cả hai lần lưu
    đều thành công và lịch cuối cùng đúng như nhân viên gửi: 08:00–11:00, không có giờ nghỉ. *(DA-FR-008, DA-BR-26)*
14. **DA-AC-1.14** — **Given** bác sĩ B đã có một ca, **When** nhân viên sửa hoặc xóa ca đó mà không nêu bác sĩ, hoặc nêu bác
    sĩ khác, **Then** hệ thống từ chối, báo thiếu bác sĩ hoặc không tìm thấy ca tương ứng, và ca không đổi. *(DA-FR-031,
    DA-BR-16)*
15. **DA-AC-1.15** — **Given** thứ Hai chưa có ca nào, **When** bác sĩ thêm ca 18:00–24:00, **Then** hệ thống từ chối vì giờ
    không hợp lệ; **When** bác sĩ thêm ca 18:00–23:59, **Then** ca được lưu. *(DA-FR-005, DA-BR-02)*

---

### User Story 2 - DA-US-2: Bác sĩ mở khung giờ có thể đặt khám từ lịch làm việc (Priority: P1)

Bác sĩ, hoặc nhân viên làm thay, chọn một khoảng ngày và yêu cầu mở khung giờ. Hệ thống chia các ca trong khoảng ngày đó thành
từng khung giờ, bỏ qua giờ nghỉ, khoảng nghỉ và các khung giờ đã có. Bệnh nhân thấy và đặt các khung
giờ này bằng đúng chức năng đặt lịch hiện tại.

**Why this priority**: Đây là vế "các khung giờ có thể đặt khám" và là giá trị bệnh nhân nhìn thấy
được. Hiện nhân viên phải tạo tay từng khung giờ và không được cảnh báo khi giờ bị chồng.

**Independent Test**: Với một bác sĩ đã có ca thứ Hai, mở khung giờ cho một ngày thứ Hai, rồi đăng
nhập bằng bệnh nhân để xem và đặt một khung giờ vừa mở.

**Acceptance Scenarios**:

1. **DA-AC-2.1** — **Given** ca thứ Hai 08:00–12:00, lượt khám 30 phút, không có giờ nghỉ, **When**
   bác sĩ mở khung giờ cho một ngày thứ Hai sắp tới, **Then** có đúng 8 khung giờ còn trống từ 08:00
   đến 12:00, bệnh nhân thấy chúng và đặt được như mọi khung giờ khác. *(DA-FR-009, DA-FR-010)*
2. **DA-AC-2.2** — **Given** cùng ca trên nhưng có giờ nghỉ 10:00–10:15, **When** bác sĩ mở khung giờ
   cho ngày đó, **Then** có đúng 7 khung giờ: bốn khung từ 08:00 đến 10:00 và ba khung từ 10:15 đến
   11:45. Mười lăm phút cuối ca không đủ một lượt khám nên không tạo khung giờ. *(DA-FR-010,
   DA-BR-05)*
3. **DA-AC-2.3** — **Given** khung giờ của ngày đó đã được mở, **When** bác sĩ mở lại đúng khoảng
   ngày đó, **Then** không khung giờ nào được tạo thêm, các khung giờ và lịch hẹn cũ không đổi, và
   kết quả báo số khung giờ bị bỏ qua. *(DA-FR-011, DA-FR-014, DA-BR-07)*
4. **DA-AC-2.4** — **Given** nhân viên đã tạo tay khung giờ 09:15–09:45 trong ngày đó, **When** bác sĩ
   mở khung giờ theo ca 08:00–12:00 không có giờ nghỉ, **Then** hai khung 09:00–09:30 và 09:30–10:00
   bị bỏ qua, sáu khung còn lại được tạo, khung của nhân viên giữ nguyên. *(DA-FR-011, DA-BR-07)*
5. **DA-AC-2.5** — **Given** đã có khung giờ 08:00–08:30, **When** bác sĩ mở khung giờ theo ca
   08:00–12:00, **Then** khung 08:30–09:00 vẫn được tạo vì hai khung chỉ chạm nhau ở biên.
   *(DA-FR-011, DA-BR-01)*
6. **DA-AC-2.6** — **Given** khoảng ngày cần mở gồm hai ngày thứ Hai, ngày đầu bác sĩ nghỉ trọn ngày,
   ngày sau bác sĩ nghỉ 09:00–10:00, **When** bác sĩ mở khung giờ, **Then** ngày đầu không có khung
   giờ nào, ngày sau có đúng 6 khung và không khung nào giao với 09:00–10:00. *(DA-FR-012, DA-BR-06,
   DA-BR-09)*
7. **DA-AC-2.7** — **Given** hôm nay là ngày làm việc và một phần ca đã trôi qua, **When** bác sĩ mở
   khung giờ cho hôm nay, **Then** chỉ những khung giờ chưa tới giờ bắt đầu được tạo. Nếu khoảng ngày
   bắt đầu trước hôm nay, hệ thống từ chối cả yêu cầu. *(DA-FR-012, DA-FR-013, DA-BR-08, DA-BR-17)*
8. **DA-AC-2.8** — **Given** bác sĩ đã có ca làm việc, **When** bác sĩ mở khung giờ cho khoảng ngày
   có ngày cuối trước ngày đầu, hoặc dài hơn 31 ngày, **Then** hệ thống từ chối và không tạo khung giờ
   nào. *(DA-FR-013, DA-BR-08)*
9. **DA-AC-2.9** — **Given** khoảng ngày đã chọn không có ngày nào trùng với ca làm việc, **When** bác
   sĩ mở khung giờ, **Then** không khung giờ nào được tạo và hệ thống báo rõ khoảng ngày này không có
   ca làm việc. *(DA-FR-014)*
10. **DA-AC-2.10** — **Given** ngày đó chưa có khung giờ nào, **When** hai yêu cầu mở khung giờ cho
    cùng bác sĩ và cùng khoảng ngày đến gần như đồng thời, **Then** kết quả cuối cùng giống như chỉ
    mở một lần, không có khung giờ trùng hay chồng nhau. *(DA-FR-015, DA-BR-07)*
11. **DA-AC-2.11** — **Given** có bệnh nhân trong danh sách chờ phù hợp với bác sĩ, **When** bác sĩ mở
    khung giờ mới, **Then** hệ thống không gửi đề xuất nào, giống quy tắc hiện có với khung giờ mới
    tạo. *(DA-FR-023, DA-BR-15, 001/FR-006)*
12. **DA-AC-2.12** — **Given** bác sĩ A đã đăng nhập, **When** bác sĩ A mở khung giờ cho bác sĩ B,
    **Then** hệ thống từ chối vì không đủ quyền và không khung giờ nào được tạo. *(DA-FR-002,
    DA-BR-16)*
13. **DA-AC-2.13** — **Given** bác sĩ B có ca thứ Hai 08:00–12:00, lượt khám 30 phút, và nghỉ 09:00–10:00 vào
    một ngày thứ Hai sắp tới, **When** nhân viên mở khung giờ cho bác sĩ B vào ngày đó, **Then** có đúng 6 khung
    giờ của bác sĩ B, các khung giao với khoảng nghỉ bị bỏ qua chứ không làm cả yêu cầu bị từ chối, và kết quả
    giống như bác sĩ B tự mở. *(DA-FR-001, DA-FR-009, DA-FR-012, DA-BR-06, DA-BR-16)*
14. **DA-AC-2.14** — **Given** nhân viên đang mở khung giờ, **When** nhân viên không nêu bác sĩ nào, hoặc nêu
    một bác sĩ không tồn tại, **Then** hệ thống từ chối, nêu đúng lý do, và không tạo khung giờ nào.
    *(DA-FR-031, DA-FR-030, DA-BR-16)*
15. **DA-AC-2.15** — **Given** ca thứ Hai 08:00–12:00, lượt khám 30 phút, bác sĩ nghỉ 09:00–10:00 vào một ngày thứ Hai sắp
    tới và nhân viên đã tạo tay khung giờ 09:30–10:30 trong ngày đó trước khi có khoảng nghỉ, **When** bác sĩ mở khung giờ cho
    ngày đó, **Then** kết quả báo tạo 5 khung, bỏ qua 2 khung vì nghỉ và 1 khung vì chồng giờ; khung 09:30–10:00 có cả hai lý
    do nhưng chỉ tính là nghỉ. Với hôm nay, khung đã qua giờ mà cũng nằm trong khoảng nghỉ chỉ tính là đã qua giờ.
    *(DA-FR-014, DA-BR-24)*

---

### User Story 3 - DA-US-3: Bác sĩ khai ngày nghỉ và thời gian nghỉ theo ngày (Priority: P2)

Bác sĩ báo nghỉ trọn ngày, nghỉ nhiều ngày liền, hoặc nghỉ vài giờ trong một ngày. Ngay sau đó, bệnh
nhân không còn thấy và không đặt được các khung giờ rơi vào khoảng nghỉ. Khi kế hoạch thay đổi, bác
sĩ hủy khoảng nghỉ và các khung giờ còn trống đặt được trở lại. Nhân viên khai và hủy khoảng nghỉ thay được
cho bất kỳ bác sĩ nào.

**Why this priority**: Vế "ngày nghỉ" và phần còn lại của "thời gian nghỉ" nằm ở đây. Story này có
giá trị ngay cả khi bác sĩ chưa lập lịch hằng tuần, vì nó áp dụng cho cả khung giờ nhân viên tạo tay.

**Independent Test**: Dùng các khung giờ nhân viên tạo tay, khai một khoảng nghỉ, rồi kiểm tra bằng
tài khoản bệnh nhân rằng đúng những khung giờ giao với khoảng nghỉ không đặt được nữa.

**Acceptance Scenarios**:

1. **DA-AC-3.1** — **Given** bác sĩ có 8 khung giờ trống vào một ngày, **When** bác sĩ khai nghỉ trọn
   ngày đó, **Then** cả 8 khung giờ biến mất khỏi danh sách bệnh nhân xem, số giờ trống của bác sĩ
   giảm tương ứng, và bệnh nhân đặt thẳng một trong các khung giờ đó bị từ chối giống hệt khi khung
   giờ đã có người đặt. *(DA-FR-016, DA-FR-018, DA-BR-09)*
2. **DA-AC-3.2** — **Given** các khung giờ trống 08:30–09:00, 09:00–09:30, 09:30–10:00 và 10:00–10:30,
   **When** bác sĩ khai nghỉ 09:00–10:00, **Then** hai khung ở giữa không đặt được, hai khung chạm
   biên vẫn đặt được. *(DA-FR-018, DA-BR-01)*
3. **DA-AC-3.3** — **Given** một khung giờ trống 08:45–09:15, **When** bác sĩ khai nghỉ 09:00–10:00,
   **Then** khung giờ đó không đặt được vì có phần giao với khoảng nghỉ. *(DA-FR-018, DA-BR-09)*
4. **DA-AC-3.4** — **Given** bác sĩ có khung giờ trống ở ba ngày liên tiếp và ngày thứ tư, **When**
   bác sĩ khai nghỉ từ ngày thứ nhất đến hết ngày thứ ba, **Then** khung giờ của cả ba ngày, gồm ngày
   đầu và ngày cuối, không đặt được; ngày thứ tư không bị ảnh hưởng. *(DA-FR-016, DA-FR-018)*
5. **DA-AC-3.5** — **Given** bác sĩ đang khai khoảng nghỉ, **When** ngày cuối trước ngày đầu, giờ kết
   thúc không sau giờ bắt đầu, khoảng nghỉ đã trôi qua hoàn toàn, hoặc trùng khớp một khoảng nghỉ còn
   hiệu lực, **Then** hệ thống từ chối, nêu lý do, và không lưu gì. *(DA-FR-017, DA-BR-20)*
6. **DA-AC-3.6** — **Given** bác sĩ có bốn khung giờ trong khoảng nghỉ định khai: hai khung trống, một khung có
   lịch hẹn đã đặt và một khung có lịch hẹn đã xác nhận, **When** bác sĩ gửi khai báo, **Then** khoảng nghỉ được
   lưu; hai khung trống không đặt được nữa; hai lịch hẹn giữ nguyên trạng thái và bệnh nhân vẫn thấy chúng; kết
   quả liệt kê đúng hai lịch hẹn đó, kèm ngày và giờ khám. *(DA-FR-019, DA-BR-12)*
7. **DA-AC-3.7** — **Given** một khung giờ trống, **When** một bệnh nhân đặt khung giờ đó đúng lúc bác
   sĩ khai nghỉ trùm lên nó, **Then** chỉ có hai kết quả: bệnh nhân đặt được và lịch hẹn nằm trong danh
   sách bị ảnh hưởng, hoặc bệnh nhân bị từ chối. Không có lịch hẹn nào lọt vào khoảng nghỉ mà bác sĩ
   không được báo. *(DA-FR-020, DA-BR-09)*
8. **DA-AC-3.8** — **Given** một khoảng nghỉ trùm lên ba khung giờ: một còn trống, một nhân viên đã
   chặn từ trước, một có lịch hẹn đang hoạt động, **When** bác sĩ hủy khoảng nghỉ, **Then** khung thứ
   nhất đặt được trở lại, khung thứ hai vẫn bị chặn, khung thứ ba vẫn thuộc về lịch hẹn cũ.
   *(DA-FR-021, DA-BR-10)*
9. **DA-AC-3.9** — **Given** hai khoảng nghỉ chồng nhau cùng trùm lên một khung giờ, **When** bác sĩ
   hủy một trong hai, **Then** khung giờ vẫn bị khóa cho đến khi khoảng nghỉ còn lại cũng bị hủy.
   *(DA-FR-021, DA-BR-10, DA-BR-20)*
10. **DA-AC-3.10** — **Given** một khoảng nghỉ đã bị hủy hoặc đã kết thúc, **When** bác sĩ hủy khoảng
    nghỉ đó, **Then** hệ thống từ chối và nêu lý do. *(DA-FR-021, DA-BR-20)*
11. **DA-AC-3.11** — **Given** bác sĩ A đã đăng nhập, **When** bác sĩ A khai nghỉ cho bác sĩ B hoặc
    hủy khoảng nghỉ của bác sĩ B, **Then** hệ thống từ chối vì không đủ quyền và lịch của bác sĩ B
    không đổi. *(DA-FR-002, DA-BR-16)*
12. **DA-AC-3.12** — **Given** nhân viên đã tạo hai khung giờ bị ngược giờ là 09:30–09:00 và 10:00–09:00
    (chức năng cũ cho phép), **When** bác sĩ khai nghỉ 09:00–10:00, **Then** khung bắt đầu lúc 09:30
    không đặt được, khung bắt đầu lúc 10:00 không bị khoảng nghỉ này ảnh hưởng. *(DA-FR-018, DA-BR-18)*
13. **DA-AC-3.13** — **Given** bác sĩ B có một khung giờ trống và một lịch hẹn đang hoạt động trong cùng ngày,
    **When** nhân viên khai nghỉ trọn ngày đó cho bác sĩ B, **Then** khung trống không đặt được, lịch hẹn giữ
    nguyên và được liệt kê cho nhân viên kèm tên và số điện thoại bệnh nhân, bác sĩ B thấy khoảng nghỉ trong lịch
    của mình. Sau đó nhân viên hoặc bác sĩ B đều hủy được khoảng nghỉ này. *(DA-FR-001, DA-FR-019, DA-FR-021,
    DA-BR-12, DA-BR-16)*
14. **DA-AC-3.14** — **Given** nhân viên đang khai nghỉ, **When** nhân viên không nêu bác sĩ nào, hoặc nêu một
    bác sĩ không tồn tại, **Then** hệ thống từ chối, nêu đúng lý do, và không lưu gì. *(DA-FR-031, DA-FR-030,
    DA-BR-16)*
15. **DA-AC-3.15** — **Given** nhân viên Mai đã đăng nhập, **When** Mai khai nghỉ cho bác sĩ B, kể cả khi yêu cầu cố ghi tên
    người khác là người khai, **Then** khoảng nghỉ được lưu với người khai là Mai và thời điểm khai; bác sĩ B và nhân viên đều
    thấy hai thông tin này trong danh sách khoảng nghỉ. *(DA-FR-033, DA-FR-034, DA-BR-22)*
16. **DA-AC-3.16** — **Given** khoảng nghỉ do Mai khai cho bác sĩ B, **When** bác sĩ B hủy khoảng nghỉ đó rồi nhân viên thử hủy
    lại lần nữa, **Then** lần hủy thứ hai bị từ chối; khi xem khoảng ngày có khoảng nghỉ này, danh sách vẫn hiện nó với tình
    trạng đã hủy, người khai là Mai, người hủy là bác sĩ B và thời điểm của lần hủy thứ nhất; các khung giờ không còn bị nó
    khóa. *(DA-FR-033, DA-FR-034, DA-FR-021, DA-BR-22)*
17. **DA-AC-3.17** — **Given** bác sĩ B có một khoảng nghỉ còn hiệu lực, **When** nhân viên hủy khoảng nghỉ đó mà không nêu bác
    sĩ, hoặc nêu bác sĩ khác, **Then** hệ thống từ chối, báo thiếu bác sĩ hoặc không tìm thấy khoảng nghỉ tương ứng, và khoảng
    nghỉ vẫn còn hiệu lực. *(DA-FR-031, DA-BR-16)*
18. **DA-AC-3.18** — **Given** bác sĩ có khung giờ trống vào ngày thứ 100 kể từ ngày mai, **When** bác sĩ khai nghỉ trọn 100 ngày
    liền từ ngày mai, **Then** khoảng nghỉ được lưu và khung giờ đó không đặt được. *(DA-FR-016, DA-BR-20)*

---

### User Story 4 - DA-US-4: Khoảng nghỉ được giữ vững trước các chức năng đang có (Priority: P2)

Hiện nay hủy lịch luôn làm khung giờ trống trở lại rồi mời người trong danh sách chờ. Nếu bác sĩ nghỉ
đúng giờ đó, hệ thống sẽ mời bệnh nhân đến khám khi không có bác sĩ. Story này bảo đảm hủy lịch, mở
lại khung giờ, đặt lịch, danh sách chờ và việc khởi động lại đều tôn trọng khoảng nghỉ. Kết quả của các chức
năng cũ vẫn như trước, trừ một ngoại lệ nhóm đã chọn: nhân viên không mở lại hay tạo tay được khung giờ nằm
trong khoảng nghỉ (DA-Q-03).

**Why this priority**: Thiếu story này, DA-US-3 chỉ đúng tại thời điểm khai nghỉ và sai ngay khi có
người hủy lịch. Story phụ thuộc vào việc đã có khoảng nghỉ.

**Independent Test**: Tạo sẵn một khoảng nghỉ, một lịch hẹn nằm trong đó và một bệnh nhân đang chờ
phù hợp. Hủy lịch hẹn, rồi kiểm tra khung giờ không đặt được và bệnh nhân đang chờ không nhận đề xuất.

**Acceptance Scenarios**:

1. **DA-AC-4.1** — **Given** một lịch hẹn đang hoạt động nằm trong khoảng nghỉ và có bệnh nhân phù hợp
   trong danh sách chờ, **When** bệnh nhân hoặc nhân viên hủy lịch hẹn đó, **Then** việc hủy thành công
   với kết quả trả về như hiện nay, khung giờ không đặt được, và không đề xuất nào được gửi.
   *(DA-FR-022, DA-FR-023, DA-BR-13)*
2. **DA-AC-4.2** — **Given** một khung giờ đang có đề xuất chờ phản hồi, **When** bác sĩ khai nghỉ trùm
   lên khung giờ đó, **Then** đề xuất chuyển sang "không còn hiệu lực", bệnh nhân bấm đồng ý bị từ
   chối, không lịch hẹn nào được tạo và không ai khác được mời vào khung giờ đó. *(DA-FR-023, DA-BR-14)*
3. **DA-AC-4.3** — **Given** một khung giờ đang có đề xuất chờ phản hồi, **When** bệnh nhân đồng ý đúng
   lúc bác sĩ khai nghỉ, **Then** hoặc lịch hẹn được tạo và nằm trong danh sách bị ảnh hưởng, hoặc bệnh
   nhân bị từ chối; không có kết quả thứ ba. *(DA-FR-020, DA-FR-023)*
4. **DA-AC-4.4** — **Given** một khung giờ không có lịch hẹn đang hoạt động (bị nhân viên chặn, hoặc vừa trống do
   hủy lịch) giao với một khoảng nghỉ còn hiệu lực của bác sĩ đó, **When** nhân viên mở lại khung giờ, **Then** hệ
   thống từ chối với mã 409 và báo bác sĩ nghỉ trong khoảng giờ này; khung giờ và khoảng nghỉ không đổi, không đề
   xuất nào được gửi. *(DA-FR-024, DA-FR-023, DA-BR-19)*
5. **DA-AC-4.5** — **Given** một khoảng nghỉ trùm lên khung giờ thuộc dữ liệu mẫu, **When** ứng dụng
   khởi động lại và nạp lại dữ liệu mẫu, **Then** khoảng nghỉ vẫn còn và mọi khung giờ giao với nó vẫn
   không đặt được. *(DA-FR-025, DA-BR-10)*
6. **DA-AC-4.6** — **Given** một bác sĩ chưa có ca làm việc và chưa có khoảng nghỉ nào, **When** bệnh
   nhân và nhân viên dùng các chức năng cũ với bác sĩ đó, **Then** mọi kết quả và mã lỗi giống hệt
   trước khi có tính năng này, gồm cả việc nhân viên tạo tay và mở lại khung giờ. *(DA-FR-029, DA-BR-19)*
7. **DA-AC-4.7** — **Given** bác sĩ A nghỉ 09:00–10:00, **When** bệnh nhân đặt khung giờ 09:00–09:30
   của bác sĩ B, **Then** đặt được bình thường. *(DA-FR-018)*
8. **DA-AC-4.8** — **Given** bác sĩ đã đăng nhập bằng tài khoản riêng, **When** bác sĩ đặt, xác nhận hoặc hủy
   lịch hẹn, kể cả lịch hẹn với chính mình, hay dùng chức năng dành riêng cho nhân viên, **Then** hệ thống từ chối
   vì không đủ quyền và dữ liệu không đổi. *(DA-FR-003, DA-BR-16)*
9. **DA-AC-4.9** — **Given** bác sĩ nghỉ 09:00–10:00, **When** nhân viên tạo tay khung giờ 09:30–10:00 hoặc
   09:45–10:15 cho bác sĩ đó trong ngày nghỉ, **Then** hệ thống từ chối với mã 409, báo bác sĩ nghỉ trong khoảng
   giờ này, và không tạo khung giờ nào. *(DA-FR-024, DA-BR-19, DA-BR-09)*
10. **DA-AC-4.10** — **Given** cùng khoảng nghỉ 09:00–10:00, **When** nhân viên tạo tay khung giờ 10:00–10:30 cho
    bác sĩ đó (chỉ chạm biên), hoặc khung giờ 09:30–10:00 cho bác sĩ khác không nghỉ, **Then** khung giờ được tạo
    với kết quả như hiện nay. *(DA-FR-024, DA-FR-029, DA-BR-01, DA-BR-19)*
11. **DA-AC-4.11** — **Given** một khung giờ có lịch hẹn đang hoạt động nằm trong khoảng nghỉ, **When** nhân viên
    mở lại khung giờ đó, **Then** nhân viên nhận đúng thông báo lỗi cũ về khung giờ đang có lịch hẹn, không phải
    thông báo bác sĩ nghỉ. *(DA-FR-024, DA-FR-029, DA-BR-19)*
12. **DA-AC-4.12** — **Given** bác sĩ có khoảng nghỉ còn hiệu lực, **When** nhân viên tạo tay khung giờ mà thiếu
    một trường bắt buộc, mở lại một khung giờ không tồn tại, hoặc gửi trạng thái không hợp lệ, **Then** nhân viên
    nhận đúng lỗi cũ của từng trường hợp. *(DA-FR-024, DA-FR-029, DA-BR-19)*
13. **DA-AC-4.13** — **Given** bác sĩ có khoảng nghỉ còn hiệu lực, **When** nhân viên chặn một khung giờ trong
    khoảng nghỉ, hoặc chỉ sửa giờ một khung giờ trống khiến nó rơi vào khoảng nghỉ, **Then** thao tác thành công với
    kết quả như hiện nay; khung giờ bị dời vào khoảng nghỉ không đặt được. *(DA-FR-024, DA-FR-029, DA-BR-10,
    DA-BR-19)*
14. **DA-AC-4.14** — **Given** nhân viên vừa bị từ chối vì bác sĩ nghỉ, **When** khoảng nghỉ bị hủy và nhân viên
    thực hiện lại đúng thao tác đó, **Then** thao tác thành công với kết quả như hiện nay. *(DA-FR-024, DA-FR-021,
    DA-BR-19)*
15. **DA-AC-4.15** — **Given** một khung giờ nằm ngoài khoảng nghỉ và đang có đề xuất chờ phản hồi, **When** nhân viên chỉ sửa
    giờ khiến khung giờ rơi vào khoảng nghỉ, **Then** thao tác thành công với kết quả như hiện nay, đề xuất chuyển ngay sang
    "không còn hiệu lực", bệnh nhân bấm đồng ý bị từ chối và không ai khác được mời vào khung giờ đó. *(DA-FR-023, DA-FR-024,
    DA-BR-14)*
16. **DA-AC-4.16** — **Given** một khung giờ có lịch hẹn đang hoạt động nằm ngoài khoảng nghỉ, **When** nhân viên chỉ sửa giờ
    khiến khung giờ rơi vào khoảng nghỉ sắp tới, **Then** thao tác thành công với kết quả như hiện nay, lịch hẹn giữ nguyên
    trạng thái, và lịch hẹn xuất hiện trong danh sách cần xử lý khi xem tổng quan lịch của bác sĩ. *(DA-FR-024, DA-FR-027,
    DA-BR-25)*
17. **DA-AC-4.17** — **Given** bác sĩ có khoảng nghỉ còn hiệu lực, **When** nhân viên tạo tay hoặc sửa một khung giờ với ngày
    hoặc giờ sai định dạng, **Then** nhân viên nhận đúng lỗi như trước khi có tính năng này. *(DA-FR-029, DA-FR-030, DA-BR-19)*

---

### User Story 5 - DA-US-5: Xem tổng hợp lịch của bác sĩ và lịch hẹn cần xử lý (Priority: P3)

Bác sĩ xem trên một màn hình các ca, giờ nghỉ, khoảng nghỉ và tình trạng từng khung giờ của mình. Nhân
viên xem được thông tin này của mọi bác sĩ và biết lịch hẹn nào rơi vào khoảng nghỉ để liên hệ bệnh
nhân. Bác sĩ cũng xem được ca và khoảng nghỉ của đồng nghiệp để phối hợp, nhưng không thấy lý do nghỉ (DA-Q-09).

**Why this priority**: Phần này giúp vận hành rõ ràng hơn nhưng không quyết định tính đúng đắn của các
story trước.

**Independent Test**: Chuẩn bị sẵn ca, khoảng nghỉ, khung giờ và lịch hẹn; đăng nhập lần lượt bằng bác
sĩ, nhân viên và bệnh nhân rồi đối chiếu những gì mỗi người thấy.

**Acceptance Scenarios**:

1. **DA-AC-5.1** — **Given** trong khoảng ngày đang xem có khung giờ trống, khung giờ đã có lịch hẹn,
   khung giờ bị nhân viên chặn và khung giờ bị khóa do nghỉ, **When** bác sĩ xem lịch của mình, **Then**
   bác sĩ thấy ca, giờ nghỉ giữa ca, khoảng nghỉ và phân biệt được bốn tình trạng khung giờ đó.
   *(DA-FR-026)*
2. **DA-AC-5.2** — **Given** có lịch hẹn đang hoạt động nằm trong khoảng nghỉ của một bác sĩ, **When**
   nhân viên xem lịch của bác sĩ đó, **Then** nhân viên thấy khoảng nghỉ và danh sách lịch hẹn bị ảnh
   hưởng, kèm tên và số điện thoại bệnh nhân. *(DA-FR-027)*
3. **DA-AC-5.3** — **Given** một lịch hẹn đang nằm trong danh sách bị ảnh hưởng, **When** lịch hẹn đó
   bị hủy hoặc khoảng nghỉ bị hủy, **Then** lịch hẹn không còn trong danh sách. *(DA-FR-027)*
4. **DA-AC-5.4** — **Given** bác sĩ đã khai nghỉ kèm lý do, **When** bệnh nhân tìm khung giờ hoặc cố
   xem lịch làm việc của bác sĩ, **Then** bệnh nhân chỉ thấy các khung giờ đặt được, không thấy khoảng
   nghỉ hay lý do nghỉ. *(DA-FR-028)*
5. **DA-AC-5.5** — **Given** bác sĩ B có ca kèm giờ nghỉ giữa ca, một khoảng nghỉ còn hiệu lực có lý do, một khoảng nghỉ đã
   hủy, khung giờ và một lịch hẹn nằm trong khoảng nghỉ, **When** bác sĩ A xem lịch của bác sĩ B, **Then** bác sĩ A thấy ca,
   giờ nghỉ giữa ca, ngày và giờ của khoảng nghỉ còn hiệu lực; bác sĩ A không nhận được lý do nghỉ, người khai, người hủy,
   khoảng nghỉ đã hủy, khung giờ hay lịch hẹn cần xử lý. *(DA-FR-032, DA-BR-21)*
6. **DA-AC-5.6** — **Given** bác sĩ A đang xem lịch của bác sĩ B, **When** bác sĩ A tìm cách thêm, sửa, xóa ca, mở khung giờ, khai
   hoặc hủy nghỉ cho bác sĩ B, **Then** màn hình không có thao tác nào để làm việc đó, và yêu cầu gửi thẳng tới hệ thống bị từ
   chối vì không đủ quyền; lịch của bác sĩ B không đổi. *(DA-FR-002, DA-FR-032, DA-BR-16, DA-BR-21)*
7. **DA-AC-5.7** — **Given** một khoảng nghỉ trùm lên ba khung giờ: một có lịch hẹn đang hoạt động, một bị nhân viên chặn và một
   còn trống, **When** bác sĩ hoặc nhân viên xem tổng quan, **Then** khung thứ nhất hiện "đã có lịch hẹn" kèm dấu hiệu nằm trong
   khoảng nghỉ, hai khung còn lại hiện "khóa do nghỉ". *(DA-FR-026, DA-BR-23)*
8. **DA-AC-5.8** — **Given** một khoảng nghỉ còn hiệu lực trùm lên hai lịch hẹn đang hoạt động, một vào hôm qua và một ở ngày sắp
   tới nằm ngoài khoảng ngày đang xem, **When** nhân viên xem tổng quan, **Then** danh sách cần xử lý có lịch hẹn sắp tới và
   không có lịch hẹn hôm qua. *(DA-FR-027, DA-BR-25)*
9. **DA-AC-5.9** — **Given** người dùng chưa đăng nhập, **When** người dùng mở màn hình đăng nhập, **Then** màn hình ghi email của
   các tài khoản bác sĩ mẫu, đăng nhập được bằng các email đó, và danh sách chọn nhanh vẫn có đúng 8 tài khoản cũ.
   *(DA-FR-035, DA-FR-003)*

---

### Edge Cases

- Hai khoảng giờ chỉ chạm nhau ở biên (kết thúc của khoảng này bằng bắt đầu của khoảng kia) không phải
  là chồng giờ; quy tắc này dùng chung cho ca, giờ nghỉ, khoảng nghỉ và khung giờ (DA-AC-1.2,
  DA-AC-2.5, DA-AC-3.2).
- Giờ nghỉ giữa ca nằm ngoài ca, dù chỉ một phần, bị từ chối (DA-AC-1.6). Sửa ca khiến một giờ nghỉ
  rơi ra ngoài cũng bị từ chối cho tới khi giờ nghỉ được sửa hoặc xóa (DA-BR-03).
- Khoảng nghỉ theo giờ nằm ngoài ca làm việc vẫn được nhận, vì nhân viên có thể đã tạo tay khung giờ
  ngoài ca (DA-BR-11).
- Giờ nghỉ giữa ca chiếm hết ca, hoặc phần còn lại ngắn hơn một lượt khám: ca vẫn hợp lệ nhưng không
  tạo khung giờ ở phần đó (DA-BR-05).
- Khai nghỉ cho hôm nay khi đã qua giờ bắt đầu nghỉ nhưng chưa hết giờ nghỉ: được nhận (DA-BR-20).
- Khung giờ cũ có giờ kết thúc không sau giờ bắt đầu (HT-GAP-05): được coi là thuộc khoảng thời gian
  chứa giờ bắt đầu của nó (DA-AC-3.12, DA-BR-18).
- Nhân viên chỉ sửa giờ của một khung giờ khiến nó đi vào hoặc ra khỏi khoảng nghỉ: thao tác được nhận, và hệ
  thống xét khóa theo giờ mới của khung giờ (DA-AC-4.13, DA-BR-10).
- Nhân viên vừa sửa giờ vừa mở lại khung giờ trong cùng một yêu cầu: hệ thống xét theo giờ sau khi sửa. Giờ mới
  giao với khoảng nghỉ thì cả yêu cầu bị từ chối; giờ mới nằm ngoài thì được nhận (DA-BR-10, DA-BR-19).
- Nhân viên đặt về "còn trống" một khung giờ vốn đang trống nhưng bị khóa do nghỉ: vẫn bị từ chối, vì yêu cầu
  là đặt trạng thái về "còn trống" (DA-BR-19).
- Nhân viên tạo tay hoặc mở lại khung giờ đúng lúc khoảng nghỉ được khai: hoặc nhân viên bị từ chối, hoặc thao tác
  thành công nhưng khung giờ bị khóa. Cả hai trường hợp khung giờ đều không đặt được (DA-BR-10).
- Mở khung giờ từ ca làm việc thì bỏ qua phần giao với khoảng nghỉ; tạo tay một khung giờ trong khoảng nghỉ thì bị
  từ chối (DA-AC-2.13, DA-AC-4.9).
- Bác sĩ và nhân viên cùng thay đổi lịch của một bác sĩ một lúc: các quy tắc chống chồng ca, chống khung giờ trùng
  và chống khoảng nghỉ trùng khớp áp dụng như khi một người thao tác (DA-FR-008, DA-FR-015, DA-BR-20).
- Việc mở khung giờ gặp lỗi giữa chừng: không khung giờ nào của lần đó được giữ lại (DA-FR-014).
- Hủy khoảng nghỉ không làm phát sinh đề xuất cho danh sách chờ; các khung giờ trống trở lại được đặt
  trực tiếp (DA-BR-15).
- Hai người cùng sửa một ca: lần gửi sau thay toàn bộ ca, gồm cả giờ nghỉ giữa ca; không có cảnh báo (DA-AC-1.13). Nếu lần
  trước là xóa ca thì lần sửa sau bị từ chối vì không tìm thấy ca (DA-BR-26).
- Ca và khoảng nghỉ theo giờ kết thúc muộn nhất lúc 23:59. Muốn nghỉ tới hết ngày thì khai nghỉ trọn ngày (DA-AC-1.15, DA-BR-02,
  DA-BR-20).
- Khung giờ dự kiến có nhiều lý do bỏ qua chỉ được tính một lần (DA-AC-2.15, DA-BR-24).
- Nhân viên dời một khung giờ đang có lịch hẹn vào khoảng nghỉ: người khai nghỉ không được báo lúc đó; lịch hẹn hiện ở danh sách
  cần xử lý trong phần tổng quan (DA-AC-4.16, DA-BR-25).
- Khai nghỉ, hủy, rồi khai lại đúng khoảng đó: được nhận. Danh sách hiện cả hai lần, mỗi lần có người khai riêng (DA-BR-20,
  DA-BR-22).
- Hai người cùng hủy một khoảng nghỉ một lúc: chỉ một lần thành công, và người hủy được ghi là người của lần đó (DA-AC-3.16,
  DA-BR-22).
- Bác sĩ xem lịch của một bác sĩ không tồn tại: bị từ chối vì không tìm thấy bác sĩ (DA-FR-032).

## Requirements *(mandatory)*

### Functional Requirements

**Người thao tác và quyền**

- **DA-FR-001**: Hệ thống MUST cho phép thiết lập ca làm việc, giờ nghỉ giữa ca, khoảng nghỉ và khung
  giờ có thể đặt cho từng bác sĩ. Bác sĩ tự làm bằng tài khoản riêng; nhân viên làm thay được cho mọi bác
  sĩ, với cùng quy tắc kiểm dữ liệu và cùng tác động lên lịch.
- **DA-FR-002**: Bác sĩ MUST chỉ thay đổi được lịch của chính mình. Hệ thống MUST từ chối yêu cầu của một bác
  sĩ nhằm thay đổi lịch của bác sĩ khác và mọi yêu cầu thay đổi lịch từ bệnh nhân, bất kể yêu cầu đến từ màn
  hình nào. Quyền xem lịch của đồng nghiệp (DA-FR-032) MUST không kèm quyền thay đổi nào.
- **DA-FR-003**: Tài khoản bác sĩ MUST không có thêm quyền nào trên chức năng cũ dành cho bệnh nhân và nhân
  viên, đặc biệt là quyền đặt, xác nhận và hủy lịch hẹn. Danh sách tài khoản demo hiện có MUST giữ đúng 8 tài
  khoản bệnh nhân và nhân viên.
- **DA-FR-031**: Mọi yêu cầu của nhân viên trên lịch của bác sĩ MUST nêu rõ bác sĩ nào, gồm cả khi xem, sửa ca hay hủy một
  khoảng nghỉ đã có. Hệ thống MUST từ chối yêu cầu thiếu bác sĩ, nêu bác sĩ không tồn tại, hoặc nêu bác sĩ không phải chủ
  của ca hay khoảng nghỉ đó, và MUST không tự chọn bác sĩ thay cho nhân viên.
- **DA-FR-035**: Màn hình đăng nhập MUST ghi email của các tài khoản bác sĩ mẫu để người dùng thử biết cách đăng nhập. Danh sách
  chọn nhanh cũ không đổi (DA-FR-003). Số vai trò và số tài khoản demo ghi trên màn hình này MUST đúng với thực tế: 3 vai trò, 14
  tài khoản.

**Lịch làm việc hằng tuần**

- **DA-FR-004**: Hệ thống MUST cho phép thêm, sửa, xóa và xem ca làm việc. Mỗi ca gồm thứ trong tuần,
  giờ bắt đầu, giờ kết thúc và độ dài một lượt khám. Một thứ có thể có nhiều ca.
- **DA-FR-005**: Hệ thống MUST từ chối ca có giờ kết thúc không sau giờ bắt đầu, ca chồng giờ với ca
  khác cùng thứ của cùng bác sĩ, giờ muộn hơn 23:59, và độ dài lượt khám ngoài giới hạn.
- **DA-FR-006**: Hệ thống MUST cho phép thêm, sửa và xóa giờ nghỉ giữa ca, và MUST từ chối giờ nghỉ nằm
  ngoài ca dù chỉ một phần, có giờ kết thúc không sau giờ bắt đầu, hoặc chồng với giờ nghỉ khác trong
  ca.
- **DA-FR-007**: Sửa hoặc xóa ca và giờ nghỉ giữa ca MUST không làm thay đổi khung giờ đã mở và lịch
  hẹn đã có.
- **DA-FR-008**: Khi nhiều yêu cầu thay đổi lịch của cùng một bác sĩ đến đồng thời, hệ thống MUST bảo
  đảm kết quả cuối cùng không có hai ca chồng giờ. Khi hai người cùng sửa một ca, lần gửi sau MUST thay toàn bộ nội dung
  của lần gửi trước.

**Khung giờ có thể đặt khám**

- **DA-FR-009**: Hệ thống MUST cho phép mở khung giờ cho một khoảng ngày, dựa trên các ca làm việc.
  Khung giờ được mở MUST xuất hiện và đặt được qua đúng các chức năng hiện có.
- **DA-FR-010**: Hệ thống MUST chia phần thời gian làm việc của ca, sau khi trừ giờ nghỉ giữa ca, thành
  các khung giờ liền nhau có độ dài bằng một lượt khám. Phần thừa không đủ một lượt khám bị bỏ.
- **DA-FR-011**: Khi mở khung giờ, hệ thống MUST bỏ qua khung giờ nào chồng giờ với một khung giờ đã có
  của cùng bác sĩ, dù khung giờ đã có đang trống, đã đặt hay bị chặn, và MUST không sửa khung giờ đã có.
- **DA-FR-012**: Khi mở khung giờ, hệ thống MUST bỏ qua khung giờ giao với khoảng nghỉ còn hiệu lực và
  khung giờ đã tới hoặc đã qua giờ bắt đầu.
- **DA-FR-013**: Hệ thống MUST từ chối khoảng ngày bắt đầu trước hôm nay, có ngày cuối trước ngày đầu,
  hoặc dài hơn 31 ngày.
- **DA-FR-014**: Một lần mở khung giờ MUST hoặc hoàn tất trọn vẹn hoặc không tạo gì. Kết quả MUST nêu số
  khung giờ đã tạo, số bị bỏ qua và lý do bỏ qua; nếu khoảng ngày không có ca làm việc thì nói rõ. Mỗi khung bị bỏ qua
  MUST chỉ được tính một lần, theo thứ tự lý do ở DA-BR-24.
- **DA-FR-015**: Khi nhiều lần mở khung giờ cho cùng một bác sĩ diễn ra đồng thời, hệ thống MUST không
  tạo khung giờ trùng hoặc chồng nhau.

**Khoảng nghỉ**

- **DA-FR-016**: Hệ thống MUST cho phép khai khoảng nghỉ trọn ngày cho một hoặc nhiều ngày liền nhau
  (tính cả ngày đầu và ngày cuối), hoặc khoảng nghỉ theo giờ trong một ngày, kèm lý do không bắt buộc
  dài tối đa 200 ký tự. Số ngày của một khoảng nghỉ không bị giới hạn. Khoảng nghỉ theo giờ kết thúc muộn nhất lúc 23:59.
- **DA-FR-017**: Hệ thống MUST từ chối khoảng nghỉ có ngày hoặc giờ bị đảo ngược, đã trôi qua hoàn toàn,
  hoặc trùng khớp với một khoảng nghỉ còn hiệu lực của cùng bác sĩ.
- **DA-FR-018**: Mọi khung giờ của bác sĩ giao với khoảng nghỉ còn hiệu lực, kể cả khung giờ do nhân viên
  tạo tay, MUST không hiện trong danh sách khung giờ trống, không được tính vào số giờ trống và không
  đặt được. Khi bệnh nhân vẫn cố đặt, hệ thống MUST từ chối giống hệt trường hợp khung giờ đã được đặt.
  "Danh sách khung giờ trống" và "số giờ trống" ở đây là những gì bệnh nhân thấy. Danh sách quản lý khung giờ cũ của nhân
  viên và chỉ số tính từ nó vẫn hiện trạng thái đang lưu (nguyên tắc I, DA-FR-029); tình trạng khóa do nghỉ xem ở tổng quan
  mới (DA-FR-026).
- **DA-FR-019**: Khi khoảng nghỉ giao với khung giờ có lịch hẹn đang hoạt động, hệ thống MUST vẫn nhận khai
  nghỉ và khóa ngay các khung giờ, MUST giữ nguyên các lịch hẹn đó, và MUST liệt kê đầy đủ chúng cho người khai.
  Nhân viên xử lý tiếp từng lịch hẹn bằng chức năng cũ (DA-FR-027). Hệ thống MUST không tự hủy lịch hẹn nào.
- **DA-FR-020**: Khi khai nghỉ xảy ra đồng thời với đặt lịch hoặc đồng ý đề xuất trên cùng khung giờ, hệ
  thống MUST bảo đảm lịch hẹn hoặc được tính vào danh sách bị ảnh hưởng, hoặc bị từ chối tạo.
- **DA-FR-021**: Hệ thống MUST cho phép hủy khoảng nghỉ chưa kết thúc. Sau khi hủy, mỗi khung giờ trở về
  đúng tình trạng của nó nếu không có khoảng nghỉ đó: khung còn trống đặt được lại, khung bị chặn vẫn bị
  chặn, khung có lịch hẹn vẫn giữ lịch hẹn, khung còn bị khoảng nghỉ khác trùm lên vẫn bị khóa.
- **DA-FR-033**: Hệ thống MUST lưu người khai và thời điểm khai của mỗi khoảng nghỉ, cùng người hủy và thời điểm hủy nếu bị
  hủy. Hai người này MUST được lấy từ tài khoản đang đăng nhập; hệ thống MUST bỏ qua mọi giá trị người khai hay người hủy do
  yêu cầu gửi lên. Thông tin đã lưu MUST không thay đổi về sau.
- **DA-FR-034**: Danh sách khoảng nghỉ MUST hiện người khai, người hủy và các thời điểm tương ứng cho chính bác sĩ đó và cho nhân
  viên. Danh sách MUST gồm cả khoảng nghỉ đã hủy có phần chung với khoảng ngày đang xem, và phân biệt được chúng với khoảng
  nghỉ còn hiệu lực.

**Tương tác với chức năng đang có**

- **DA-FR-022**: Hủy một lịch hẹn nằm trong khoảng nghỉ MUST thành công với kết quả trả về như hiện nay,
  nhưng khung giờ MUST không đặt được khi khoảng nghỉ còn hiệu lực.
- **DA-FR-023**: Hệ thống MUST không tạo đề xuất danh sách chờ cho khung giờ bị khóa do nghỉ, dù việc xét
  khung giờ do hủy lịch, mở lại khung giờ, từ chối hay hết hạn đề xuất gây ra. Đề xuất đang chờ phản hồi
  cho khung giờ vừa bị khóa MUST chuyển ngay sang "không còn hiệu lực", dù khung giờ bị khóa do khai nghỉ hay do nhân viên
  sửa giờ khiến nó rơi vào khoảng nghỉ. Mở khung giờ mới và hủy khoảng
  nghỉ MUST không kích hoạt danh sách chờ.
- **DA-FR-024**: Khi nhân viên tạo tay một khung giờ, hoặc đặt trạng thái một khung giờ về "còn trống", mà khung
  giờ đó giao với khoảng nghỉ còn hiệu lực của chính bác sĩ đó, hệ thống MUST từ chối với mã 409, báo bác sĩ nghỉ
  trong khoảng giờ này, và không đổi dữ liệu. Các điều kiện từ chối cũ MUST được xét trước và giữ nguyên thông
  báo. Mọi thao tác khác của nhân viên trên khung giờ, gồm chặn giờ và chỉ sửa giờ, MUST giữ kết quả trả về như cũ.
- **DA-FR-025**: Ca làm việc, khoảng nghỉ và hiệu lực của khoảng nghỉ MUST còn nguyên sau khi ứng dụng
  khởi động lại, kể cả khi dữ liệu mẫu được nạp lại.

**Xem thông tin**

- **DA-FR-026**: Bác sĩ MUST xem được ca, giờ nghỉ giữa ca, khoảng nghỉ và khung giờ của mình trong một
  khoảng ngày, và phân biệt được khung giờ còn trống, đã có lịch hẹn, bị nhân viên chặn và bị khóa do
  nghỉ. Khung giờ thuộc nhiều tình trạng MUST hiện theo thứ tự ở DA-BR-23; khung giờ có lịch hẹn nằm trong khoảng nghỉ
  MUST có dấu hiệu riêng.
- **DA-FR-027**: Nhân viên MUST xem được lịch làm việc và khoảng nghỉ của mọi bác sĩ, kèm danh sách lịch
  hẹn đang hoạt động nằm trong khoảng nghỉ và thông tin liên hệ của bệnh nhân. Danh sách này MUST gồm mọi lịch hẹn từ hôm
  nay trở đi, không phụ thuộc khoảng ngày đang xem, và phản ánh đúng tình hình tại lúc xem.
- **DA-FR-032**: Bác sĩ MUST xem được ca, giờ nghỉ giữa ca và khoảng nghỉ còn hiệu lực của đồng nghiệp. Hệ thống MUST không cung
  cấp cho đồng nghiệp lý do nghỉ, người khai, người hủy, khoảng nghỉ đã hủy, khung giờ và lịch hẹn cần xử lý.
- **DA-FR-028**: Bệnh nhân MUST chỉ thấy khung giờ đặt được; hệ thống MUST không cho bệnh nhân xem khoảng
  nghỉ và lý do nghỉ của bác sĩ.

**Tương thích và thông báo lỗi**

- **DA-FR-029**: 16 chức năng giao tiếp cũ MUST giữ nguyên dữ liệu gửi lên, dữ liệu trả về và mã lỗi, trừ đúng một
  ngoại lệ là điều kiện từ chối mới ở DA-FR-024. Kết quả cũ MUST không xuất hiện trạng thái khung giờ mới ngoài
  "còn trống" và "đã đặt". Với bác sĩ không có khoảng nghỉ, hành vi MUST giống hệt trước đây, kể cả việc nhân viên
  tạo được khung giờ chồng nhau, giờ ngược hoặc ở ngày đã qua.
- **DA-FR-030**: Mọi yêu cầu bị chức năng mới từ chối MUST kèm thông báo tiếng Việt ngắn, nêu đúng lý do và không lộ chi
  tiết kỹ thuật, kể cả khi ngày hoặc giờ gửi lên sai định dạng. Yêu cầu này áp dụng cho các chức năng mới và cho lần từ
  chối mới ở DA-FR-024; các lỗi khác của chức năng tạo và sửa khung giờ cũ giữ nguyên theo DA-FR-029.

### Ngoại lệ với nguyên tắc I của constitution

Nguyên tắc I yêu cầu 16 chức năng giao tiếp cũ giữ nguyên mã lỗi. DA-FR-024 thêm một điều kiện từ chối vào hai
chức năng cũ của nhân viên: tạo khung giờ và sửa khung giờ. Đây là ngoại lệ có chủ ý.

- **Ai quyết định**: thành viên nhóm 11, ngày 2026-12-30, qua DA-Q-03. AI đã đề xuất phương án khác. Mô tả của phương án
  được chọn có báo trước hệ quả: "thêm điều kiện lỗi mới vào 2 endpoint cũ, đụng nguyên tắc I của constitution".
- **Lý do** (AI ghi lại từ hệ quả của phương án; nhóm chọn phương án mà không nêu lý do riêng): nhân viên biết ngay
  bác sĩ nghỉ, thay vì thấy thao tác thành công trong khi khung giờ vẫn không đặt được.
- **Phương án đơn giản hơn đã bỏ**: cho thao tác thành công như cũ và để khung giờ tiếp tục bị khóa theo DA-BR-10.
  Phương án này không chạm hợp đồng cũ, nhưng nhân viên nhận kết quả "còn trống" cho một khung giờ mà bệnh nhân
  không đặt được.
- **Phạm vi**: chỉ xảy ra khi bác sĩ có khoảng nghỉ còn hiệu lực giao với khung giờ, và yêu cầu là tạo khung giờ
  hoặc đặt trạng thái về "còn trống" (DA-BR-19). Dữ liệu gửi lên và dữ liệu trả về khi thành công không đổi. Các
  kiểm thử cũ không khai khoảng nghỉ nên không bị ảnh hưởng.

### Business Rules

Cột **Nguồn quyết định** dùng các cách ghi sau.

- **Đề**: suy trực tiếp từ đề F04.
- **Đã chốt**: quyết định hoặc ràng buộc có sẵn trong repo.
- **Nhóm 11 chọn**: thành viên nhóm chọn một phương án trong câu hỏi riêng về quy tắc đó.
- **AI đề xuất, nhóm 11 chấp nhận**: AI viết quy tắc, nhóm chấp nhận. Ghi chú "phần giả định nhỏ" nghĩa là quy tắc
  được chấp nhận chung trong gói DA-Q-04…08, rồi được nêu lại từng quy tắc ở DA-Q-14.
- **AI diễn giải từ câu trả lời**: nhóm chọn hướng, AI viết phần chi tiết của quy tắc; phần chi tiết được nhóm xác nhận sau, ở DA-Q-13.

DA-Q-01 đến DA-Q-08 thuộc vòng 1, DA-Q-09 đến DA-Q-12 thuộc vòng 2, DA-Q-13 và DA-Q-14 thuộc vòng 3, cùng ngày 2026-12-30.

| Mã | Quy tắc | Nguồn quyết định |
| --- | --- | --- |
| **DA-BR-01** | Khoảng giờ gồm giờ bắt đầu và không gồm giờ kết thúc. Hai khoảng chồng nhau khi có phần chung; chỉ chạm biên thì không chồng. | AI đề xuất, nhóm 11 chấp nhận 2026-12-30 (gói DA-Q-04…08, phần giả định nhỏ; xem riêng ở DA-Q-14) |
| **DA-BR-02** | Ca nằm gọn trong một ngày, giờ kết thúc sau giờ bắt đầu. Giờ muộn nhất là 23:59. Các ca cùng thứ của một bác sĩ không chồng nhau. | AI đề xuất, nhóm 11 chấp nhận 2026-12-30 (gói DA-Q-04…08, phần giả định nhỏ; xem riêng ở DA-Q-14); giờ muộn nhất: DA-Q-12 (g) |
| **DA-BR-03** | Giờ nghỉ giữa ca nằm trọn trong ca, được chạm biên ca, và không chồng giờ nghỉ khác. Không được sửa ca khiến giờ nghỉ rơi ra ngoài. | Đề (thời gian nghỉ). Cách diễn giải: AI đề xuất, nhóm 11 chấp nhận 2026-12-30, DA-Q-05 |
| **DA-BR-04** | Độ dài lượt khám là số nguyên từ 10 đến 120 phút, mặc định 30 phút, không dài hơn ca. | AI đề xuất, nhóm 11 chấp nhận 2026-12-30, DA-Q-08; mặc định 30 phút theo dữ liệu mẫu hiện có |
| **DA-BR-05** | Khung giờ được chia từ đầu mỗi đoạn làm việc liên tục, là phần ca còn lại sau khi trừ giờ nghỉ giữa ca. Phần dư cuối đoạn bị bỏ. | AI đề xuất, nhóm 11 chấp nhận 2026-12-30, DA-Q-08 |
| **DA-BR-06** | Khoảng nghỉ chỉ loại bỏ khung giờ giao với nó, không làm xê dịch giờ của các khung còn lại. Khai nghỉ trước hay sau khi mở khung giờ đều cho cùng một tập khung giờ đặt được. | AI đề xuất, nhóm 11 chấp nhận 2026-12-30 (gói DA-Q-04…08, phần giả định nhỏ; xem riêng ở DA-Q-14) |
| **DA-BR-07** | Mở khung giờ không tạo khung giờ chồng với khung giờ đã có và không sửa khung giờ đã có. Khung giờ nhân viên tạo tay được giữ nguyên. | AI đề xuất, nhóm 11 chấp nhận 2026-12-30 (gói DA-Q-04…08, phần giả định nhỏ; xem riêng ở DA-Q-14) |
| **DA-BR-08** | Chỉ mở khung giờ từ hôm nay trở đi, mỗi lần tối đa 31 ngày (tính cả ngày đầu và ngày cuối). | AI đề xuất, nhóm 11 chấp nhận 2026-12-30, DA-Q-08 |
| **DA-BR-09** | Khung giờ giao với khoảng nghỉ, dù chỉ một phần, thì không đặt được. | Đề (ngày nghỉ, thời gian nghỉ). Áp dụng cho phần giao một phần: AI đề xuất, nhóm 11 chấp nhận 2026-12-30 (gói DA-Q-04…08, phần giả định nhỏ; xem riêng ở DA-Q-14) |
| **DA-BR-10** | Khung giờ bị khóa hay không được xét theo các khoảng nghỉ còn hiệu lực và giờ hiện tại của khung giờ, không phụ thuộc trạng thái trống hay đã đặt. | AI đề xuất, nhóm 11 chấp nhận 2026-12-30 (gói DA-Q-04…08, phần giả định nhỏ; xem riêng ở DA-Q-14); lý do: hủy lịch và nạp dữ liệu mẫu đều tự đổi trạng thái khung giờ |
| **DA-BR-11** | Ca làm việc là khuôn để mở khung giờ, không phải bộ lọc đặt lịch. Khung giờ ngoài ca vẫn đặt được. Đổi ca không đổi khung giờ đã mở. | AI đề xuất, nhóm 11 chấp nhận 2026-12-30, DA-Q-04 |
| **DA-BR-12** | Khai nghỉ được nhận dù trong khoảng đó có lịch hẹn đang hoạt động. Lịch hẹn giữ nguyên trạng thái, được liệt kê cho người khai và nhân viên. Hệ thống không tự hủy; nhân viên liên hệ bệnh nhân và xử lý. | Nhóm 11 chọn 2026-12-30, DA-Q-02, theo đề xuất của AI |
| **DA-BR-13** | Hủy lịch hẹn trong khoảng nghỉ không làm khung giờ đặt được trở lại và không kích hoạt danh sách chờ. | Đề (bác sĩ nghỉ thì không nhận khám). Ngoại lệ mới của 001/FR-006: AI đề xuất, nhóm 11 chấp nhận 2026-12-30 (gói DA-Q-04…08, phần giả định nhỏ; xem riêng ở DA-Q-14) |
| **DA-BR-14** | Đề xuất bị khoảng nghỉ vô hiệu mang trạng thái "không còn hiệu lực", không tính là từ chối hay hết hạn. Bệnh nhân vẫn có thể được mời lại vào khung giờ đó về sau. Áp dụng cả khi khung giờ bị khóa vì nhân viên sửa giờ. | Đã chốt: 001/FR-013 và 001/FR-015. Áp dụng cho khoảng nghỉ: AI đề xuất, nhóm 11 chấp nhận 2026-12-30 (gói DA-Q-04…08, phần giả định nhỏ; xem riêng ở DA-Q-14). Khi nhân viên sửa giờ: nhóm 11 chọn 2026-12-30, DA-Q-11, theo đề xuất của AI |
| **DA-BR-15** | Mở khung giờ mới và hủy khoảng nghỉ không kích hoạt danh sách chờ. | Khung giờ mới: đã chốt ở 001/FR-006. Hủy khoảng nghỉ: AI đề xuất, nhóm 11 chấp nhận 2026-12-30, DA-Q-06 |
| **DA-BR-16** | Bác sĩ chỉ thay đổi lịch của mình và không có quyền trên lịch hẹn. Nhân viên xem và thay đổi được lịch của mọi bác sĩ, kể cả phần do bác sĩ tự khai, và phải nêu rõ bác sĩ nào trong mọi yêu cầu. Bệnh nhân không thay đổi được lịch của bác sĩ. | Đã chốt: constitution, ràng buộc kiểm quyền sở hữu. Phạm vi vai trò: nhóm 11 chọn 2026-12-30, DA-Q-01, khác đề xuất của AI. Nêu bác sĩ trong mọi yêu cầu: AI đề xuất, nhóm 11 chấp nhận, DA-Q-12 (e) |
| **DA-BR-17** | "Hôm nay" và "bây giờ" lấy theo cùng đồng hồ UTC mà chức năng xem khung giờ và danh sách chờ đang dùng. | AI đề xuất, nhóm 11 chấp nhận 2026-12-30, DA-Q-07; liên quan HT-GAP-23 |
| **DA-BR-18** | Khung giờ cũ có giờ kết thúc không sau giờ bắt đầu được xét theo giờ bắt đầu: nó giao với một khoảng nếu giờ bắt đầu nằm trong khoảng đó. Áp dụng cả khi xét khoảng nghỉ và khi xét chồng giờ lúc mở khung giờ. | AI đề xuất, nhóm 11 chấp nhận 2026-12-30 (gói DA-Q-04…08, phần giả định nhỏ; xem riêng ở DA-Q-14); liên quan HT-GAP-05 |
| **DA-BR-19** | Nhân viên không tạo tay và không đặt về "còn trống" được khung giờ giao với khoảng nghỉ còn hiệu lực của bác sĩ đó. Thứ tự xét: lỗi cũ trước (thiếu trường, trạng thái không hợp lệ, không tìm thấy, đang có lịch hẹn), khoảng nghỉ sau cùng. Chặn giờ và chỉ sửa giờ không bị từ chối. Muốn mở khung giờ thì hủy khoảng nghỉ trước. | Nhóm 11 chọn 2026-12-30, DA-Q-03, khác đề xuất của AI. Thứ tự xét và phạm vi hẹp: suy từ nguyên tắc I của constitution |
| **DA-BR-20** | Các khoảng nghỉ của một bác sĩ được chồng nhau nhưng không được trùng khớp. Khoảng nghỉ đã kết thúc được giữ làm lịch sử, không hủy được. Không giới hạn số ngày; nghỉ theo giờ kết thúc muộn nhất lúc 23:59. | AI đề xuất, nhóm 11 chấp nhận 2026-12-30 (gói DA-Q-04…08, phần giả định nhỏ; xem riêng ở DA-Q-14); hai giới hạn cuối: DA-Q-12 (g) |
| **DA-BR-21** | Bác sĩ xem được ca, giờ nghỉ giữa ca và khoảng nghỉ còn hiệu lực của đồng nghiệp, không thấy lý do nghỉ và không thay đổi được gì. Người khai, người hủy, khoảng nghỉ đã hủy, khung giờ và lịch hẹn cũng không được cung cấp. | Được xem, ẩn lý do: nhóm 11 chọn 2026-12-30, DA-Q-09, khác đề xuất của AI. Các phần không cung cấp khác: AI diễn giải từ câu trả lời theo nghĩa hẹp nhất; nhóm 11 xác nhận 2026-12-30, DA-Q-13 |
| **DA-BR-22** | Mỗi khoảng nghỉ ghi người khai, người hủy và thời điểm tương ứng, lấy từ tài khoản đang đăng nhập, không sửa được về sau. Chỉ chính bác sĩ đó và nhân viên xem được. Khoảng nghỉ đã hủy vẫn nằm trong danh sách của khoảng ngày liên quan. | Lưu và hiển thị: nhóm 11 chọn 2026-12-30, DA-Q-10, khác đề xuất của AI. Thời điểm, người được xem và việc hiện khoảng nghỉ đã hủy: AI diễn giải từ câu trả lời; nhóm 11 xác nhận 2026-12-30, DA-Q-13 |
| **DA-BR-23** | Khung giờ thuộc nhiều tình trạng hiện tình trạng đứng trước trong thứ tự: đã có lịch hẹn, khóa do nghỉ, bị nhân viên chặn, còn trống. | AI đề xuất, nhóm 11 chấp nhận 2026-12-30, DA-Q-12 (a) |
| **DA-BR-24** | Khung giờ dự kiến có nhiều lý do bỏ qua chỉ tính theo lý do đứng trước trong thứ tự: đã tới hoặc đã qua giờ, giao khoảng nghỉ, chồng khung giờ đã có. | AI đề xuất, nhóm 11 chấp nhận 2026-12-30, DA-Q-12 (b) |
| **DA-BR-25** | Danh sách lịch hẹn cần xử lý ở phần tổng quan gồm lịch hẹn đang hoạt động từ hôm nay trở đi, tính cả các giờ đã qua của hôm nay. Lịch hẹn bị dời vào khoảng nghỉ chỉ hiện ở đây, không có thông báo riêng. Kết quả của một lần khai nghỉ vẫn liệt kê mọi lịch hẹn đang hoạt động trong khoảng vừa khai. | AI đề xuất, nhóm 11 chấp nhận 2026-12-30, DA-Q-12 (d) và (i). Các giờ đã qua của hôm nay và kết quả khai nghỉ: AI diễn giải từ câu trả lời, giữ đúng DA-FR-019; nhóm 11 xác nhận 2026-12-30, DA-Q-13 |
| **DA-BR-26** | Hai người cùng sửa một ca thì lần gửi sau thay toàn bộ ca, gồm cả giờ nghỉ giữa ca, và không có cảnh báo. | AI đề xuất, nhóm 11 chấp nhận 2026-12-30, DA-Q-12 (f) |

### Key Entities

- **Ca làm việc**: thuộc về một bác sĩ; gồm thứ trong tuần, giờ bắt đầu, giờ kết thúc, độ dài lượt khám.
  Có thể có nhiều giờ nghỉ giữa ca.
- **Giờ nghỉ giữa ca**: thuộc về một ca; gồm giờ bắt đầu và giờ kết thúc.
- **Khoảng nghỉ**: thuộc về một bác sĩ; gồm ngày đầu, ngày cuối, giờ bắt đầu và kết thúc nếu nghỉ theo
  giờ, lý do (không bắt buộc), tình trạng (còn hiệu lực hoặc đã hủy), người khai, thời điểm khai, người hủy và thời điểm hủy
  (nếu đã hủy).
- **Tài khoản bác sĩ**: loại tài khoản mới, gắn với đúng một bác sĩ.
- **Bác sĩ, Khung giờ, Lịch hẹn, Đề xuất danh sách chờ, Tài khoản bệnh nhân và nhân viên**: đã có trong hệ thống. Tính năng này
  tạo thêm khung giờ và đóng đề xuất theo quy tắc trên, không định nghĩa lại các thực thể đó.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **DA-SC-01**: Bác sĩ khai một tuần làm việc 5 ngày và mở khung giờ cho 4 tuần trong dưới 5 phút, không
  phải nhập từng khung giờ.
- **DA-SC-02**: 100% khung giờ giao với khoảng nghỉ không đặt được, kiểm qua đủ năm đường: đặt trực tiếp,
  đặt sau khi có người hủy lịch, đồng ý đề xuất, đặt sau khi ứng dụng khởi động lại, và đặt sau khi nhân viên
  thử mở lại hoặc tạo tay khung giờ. Ở đường thứ năm, 100% lần thử của nhân viên bị từ chối.
- **DA-SC-03**: Không có cặp khung giờ chồng nhau nào do chức năng mở khung giờ tạo ra, kể cả khi mở nhiều
  lần hoặc đồng thời.
- **DA-SC-04**: 100% lịch hẹn đang hoạt động nằm trong khoảng nghỉ được liệt kê cho người khai; trong 20 lần
  thử đặt lịch và khai nghỉ đồng thời, không lần nào có lịch hẹn bị bỏ sót.
- **DA-SC-05**: Không có đề xuất danh sách chờ nào được tạo hoặc được chấp nhận cho khung giờ bị khóa do
  nghỉ.
- **DA-SC-06**: 14 kiểm thử tích hợp cũ và toàn bộ kiểm thử hồi quy hiện có vẫn đạt mà không bị sửa.
- **DA-SC-07**: Không có thao tác nào của một bác sĩ làm thay đổi được lịch của bác sĩ khác, và không có thao tác
  nào của bệnh nhân làm thay đổi được lịch của bác sĩ.
- **DA-SC-08**: 100% khoảng nghỉ trong danh sách nêu đúng người khai, và 100% khoảng nghỉ đã hủy nêu đúng người hủy, khi người xem
  là bác sĩ đó hoặc nhân viên. Không lần xem nào của đồng nghiệp hay bệnh nhân trả về lý do nghỉ.

## Assumptions

Các giả định dưới đây do **AI đề xuất, nhóm 11 chấp nhận ngày 2026-12-30** trong gói DA-Q-04…08, trừ mục ghi khác.

- **Lịch lặp theo tuần, không có ngày hiệu lực.** Mỗi bác sĩ có một lịch tuần hiện hành. Ngày làm việc bất
  thường vẫn do nhân viên tạo khung giờ bằng chức năng cũ.
- **"Thời gian nghỉ" gồm hai dạng**: giờ nghỉ giữa ca lặp hằng tuần và khoảng nghỉ vài giờ trong một ngày cụ
  thể. "Ngày nghỉ" là khoảng nghỉ trọn ngày.
- **Bác sĩ hoặc nhân viên chủ động bấm mở khung giờ.** Hệ thống không tự mở thêm khung giờ theo thời gian.
- **Muốn đóng một khung giờ lẻ**, bác sĩ khai khoảng nghỉ đúng giờ đó; không có thao tác riêng. Nhân viên vẫn
  chặn giờ được bằng chức năng cũ.
- **Khoảng nghỉ không sửa được.** Muốn đổi thì hủy và khai lại.
- **Giờ trong lịch là giờ làm việc tại phòng khám.** Theo DA-BR-17, khi máy chủ chạy UTC và người dùng ở Việt
  Nam, "bây giờ" của hệ thống chậm 7 giờ. Hệ quả là một khung giờ đã qua tối đa 7 giờ vẫn có thể được coi là
  sắp tới. Không có trường hợp ngày hợp lệ bị từ chối nhầm. Lệch này đã có trong chức năng hiện tại.
- **Bác sĩ chỉ thấy khung giờ đã có lịch hẹn hay chưa**, không thấy số điện thoại bệnh nhân. Vì vậy danh sách
  lịch hẹn bị ảnh hưởng trả cho bác sĩ chỉ gồm ngày và giờ khám, còn danh sách trả cho nhân viên có thêm tên và số
  điện thoại. Nhân viên là người liên hệ bệnh nhân.
- **Bác sĩ xem được lịch của đồng nghiệp để phối hợp, không thấy lý do nghỉ** (nhóm 11 chọn ở DA-Q-09, thay giả định trước đây của
  AI là không cho xem). Phạm vi thông tin ở DA-BR-21 là AI diễn giải theo nghĩa hẹp nhất.
- **Người khai và người hủy hiện bằng tên và vai trò của tài khoản** (AI diễn giải từ DA-Q-10). Các tài khoản không bị xóa trong hệ
  thống hiện tại nên tên luôn tra được.
- **Giao diện mới theo hệ thống giao diện sẵn có** (DA-Q-12 (k)). Đặc tả không đặt tiêu chí riêng về khả năng truy cập hay màn hình
  nhỏ.
- **Tài khoản bác sĩ** (có theo DA-Q-01): mỗi tài khoản gắn với đúng một bác sĩ và đăng nhập bằng email, mật khẩu demo như
  các tài khoản khác. Tài khoản này không xuất hiện trong danh sách chọn nhanh cũ; email được ghi ở màn hình đăng nhập
  (DA-Q-12 (h), DA-FR-035).
- **Danh sách chờ vẫn chỉ coi là trùng lịch khi hai lịch hẹn cùng ngày và cùng giờ bắt đầu** (001/FR-008). Khi độ
  dài lượt khám khác nhau, hai lịch hẹn có thể giao nhau mà không cùng giờ bắt đầu; đặc tả này không đổi quy tắc
  đó.

### Câu hỏi đã được nhóm trả lời

Người trả lời: thành viên nhóm 11, ngày 2026-12-30. Nội dung hỏi đáp nằm ở mục Clarifications.

| Mã | Câu hỏi | Quyết định | So với đề xuất của AI | Nơi áp dụng |
| --- | --- | --- | --- | --- |
| **DA-Q-01** | Ai thao tác lịch của bác sĩ | Bác sĩ (lịch của mình) và nhân viên (mọi bác sĩ) | Khác | DA-FR-001 đến 003, DA-FR-031, DA-BR-16 |
| **DA-Q-02** | Xử lý lịch hẹn đã có khi khai nghỉ | Nhận nghỉ, giữ lịch hẹn, liệt kê để xử lý | Theo | DA-FR-019, DA-BR-12 |
| **DA-Q-03** | Nhân viên mở lại hoặc tạo tay khung giờ trong khoảng nghỉ | Từ chối với mã 409 | Khác | DA-FR-024, DA-FR-029, DA-BR-19 |
| **DA-Q-04** | Đổi ca có tác động lên khung giờ đã mở không | Không | Theo | DA-FR-007, DA-BR-11 |
| **DA-Q-05** | "Thời gian nghỉ" gồm những dạng nào | Cả nghỉ giữa ca hằng tuần và nghỉ vài giờ theo ngày | Theo | DA-FR-006, DA-FR-016, DA-BR-03 |
| **DA-Q-06** | Hủy khoảng nghỉ có mời danh sách chờ không | Không | Theo | DA-FR-023, DA-BR-15 |
| **DA-Q-07** | Đồng hồ để xét "hôm nay" và "bây giờ" | Đồng hồ UTC của hệ thống hiện tại | Theo | DA-FR-012, DA-FR-013, DA-BR-17 |
| **DA-Q-08** | Các con số giới hạn | Lượt khám 10–120 phút, mặc định 30; mỗi lần mở tối đa 31 ngày; bỏ phần dư | Theo | DA-BR-04, DA-BR-05, DA-BR-08 |
| **DA-Q-09** | Bác sĩ xem lịch của bác sĩ khác | Xem được, ẩn lý do nghỉ | Khác | DA-FR-032, DA-BR-21 |
| **DA-Q-10** | Lưu người khai và người hủy khoảng nghỉ | Có lưu và hiển thị | Khác | DA-FR-033, DA-FR-034, DA-BR-22 |
| **DA-Q-11** | Đề xuất trên khung giờ bị nhân viên dời vào khoảng nghỉ | Đóng ngay | Theo | DA-FR-023, DA-BR-14 |
| **DA-Q-12** | Mười chi tiết còn lại, (a) đến (k) | Chấp nhận tất cả | Theo | (a) DA-FR-026, DA-BR-23; (b) DA-FR-014, DA-BR-24; (c) DA-FR-029, DA-FR-030; (d) DA-FR-027, DA-BR-25; (e) DA-FR-031, DA-BR-16; (f) DA-FR-008, DA-BR-26; (g) DA-FR-005, DA-FR-016, DA-BR-02, DA-BR-20; (h) DA-FR-035; (i) DA-BR-25; (k) Assumptions |
| **DA-Q-13** | Chi tiết AI diễn giải ở ba quy tắc | Xác nhận cả 3 | Theo | DA-BR-21, DA-BR-22, DA-BR-25 |
| **DA-Q-14** | Mười quy tắc trước đó nhận theo gói | Chấp nhận cả 10 | Theo | DA-BR-01, 02, 06, 07, 09, 10, 13, 14, 18, 20 |

## Out of Scope

- Đồng bộ với lịch bên ngoài; gửi email, SMS hoặc thông báo đẩy.
- Quy trình duyệt đơn nghỉ, tính số ngày phép, lịch nghỉ lễ chung của bệnh viện.
- Đổi lịch hẹn sang khung giờ hoặc bác sĩ khác; phân công bác sĩ thay thế.
- Lịch làm việc theo tuần chẵn/lẻ, theo mùa, ca qua đêm; quản lý phòng khám.
- Thêm, sửa, xóa hồ sơ bác sĩ; đăng ký tài khoản; thay cơ chế đăng nhập demo.
- Sửa các hạn chế đã biết của chức năng cũ (HT-GAP-*), gồm việc nhân viên tạo được khung giờ chồng nhau và cách
  nạp dữ liệu mẫu. Tính năng này chỉ bảo đảm khoảng nghỉ vẫn đúng khi các hạn chế đó còn tồn tại.
- Lịch sử thay đổi của ca, giờ nghỉ giữa ca và việc mở khung giờ. Chỉ khoảng nghỉ ghi người khai và người hủy (DA-Q-10).
- Cảnh báo khi hai người cùng sửa một ca, và thông báo riêng khi lịch hẹn bị dời vào khoảng nghỉ (DA-Q-12 (f), (i)).
- Khung giờ và lịch hẹn của đồng nghiệp trong màn hình của bác sĩ (DA-BR-21).
