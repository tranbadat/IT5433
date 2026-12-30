# Feature Specification: Quản lý lịch làm việc và thời gian nghỉ của bác sĩ

**Feature Branch**: `002-doctor-availability`

**Created**: 2026-12-30

**Status**: Draft

**Input**: User description: "F04 Doctor Availability Management — Cho phép bác sĩ thiết lập lịch làm việc, thời gian nghỉ, ngày nghỉ và các khung giờ có thể đặt khám."

**Bối cảnh**: [yeu-cau-F04-doctor-availability.md](../../context/yeu-cau-F04-doctor-availability.md)

## Quy ước

**Mã.** `DA-US` là user story, `DA-AC` là tiêu chí nghiệm thu, `DA-FR` là yêu cầu chức năng, `DA-BR`
là quy tắc nghiệp vụ, `DA-SC` là tiêu chí thành công, `DA-Q` là câu hỏi chờ nhóm quyết định. Mã của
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

## User Scenarios & Testing *(mandatory)*

### User Story 1 - DA-US-1: Bác sĩ thiết lập lịch làm việc hằng tuần (Priority: P1)

Bác sĩ khai các ca làm việc của mình theo thứ trong tuần, kèm giờ nghỉ giữa ca và độ dài mỗi lượt
khám. Lịch này là khuôn để mở khung giờ; bản thân nó chưa tạo ra khung giờ nào.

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

---

### User Story 2 - DA-US-2: Bác sĩ mở khung giờ có thể đặt khám từ lịch làm việc (Priority: P1)

Bác sĩ chọn một khoảng ngày và yêu cầu mở khung giờ. Hệ thống chia các ca trong khoảng ngày đó thành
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

---

### User Story 3 - DA-US-3: Bác sĩ khai ngày nghỉ và thời gian nghỉ theo ngày (Priority: P2)

Bác sĩ báo nghỉ trọn ngày, nghỉ nhiều ngày liền, hoặc nghỉ vài giờ trong một ngày. Ngay sau đó, bệnh
nhân không còn thấy và không đặt được các khung giờ rơi vào khoảng nghỉ. Khi kế hoạch thay đổi, bác
sĩ hủy khoảng nghỉ và các khung giờ còn trống đặt được trở lại.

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
6. **DA-AC-3.6** — **Given** trong khoảng nghỉ định khai đã có lịch hẹn đang hoạt động, **When** bác sĩ
   gửi khai báo, **Then** hệ thống trả về đủ danh sách các lịch hẹn bị ảnh hưởng và xử lý khai báo theo
   phương án được chọn ở DA-Q-02; không lịch hẹn nào bị đổi mà không được báo. *(DA-FR-019, DA-BR-12)*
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

---

### User Story 4 - DA-US-4: Khoảng nghỉ được giữ vững trước các chức năng đang có (Priority: P2)

Hiện nay hủy lịch luôn làm khung giờ trống trở lại rồi mời người trong danh sách chờ. Nếu bác sĩ nghỉ
đúng giờ đó, hệ thống sẽ mời bệnh nhân đến khám khi không có bác sĩ. Story này bảo đảm hủy lịch, mở
lại khung giờ, đặt lịch, danh sách chờ và việc khởi động lại đều tôn trọng khoảng nghỉ, trong khi kết
quả của các chức năng cũ vẫn như trước.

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
4. **DA-AC-4.4** — **Given** một khoảng nghỉ còn hiệu lực, **When** nhân viên mở lại một khung giờ hoặc
   tạo tay một khung giờ nằm trong khoảng nghỉ đó, **Then** kết quả theo đúng phương án được chọn ở
   DA-Q-03, và bản thân khoảng nghỉ không bị sửa hay xóa. *(DA-FR-024, DA-BR-19)*
5. **DA-AC-4.5** — **Given** một khoảng nghỉ trùm lên khung giờ thuộc dữ liệu mẫu, **When** ứng dụng
   khởi động lại và nạp lại dữ liệu mẫu, **Then** khoảng nghỉ vẫn còn và mọi khung giờ giao với nó vẫn
   không đặt được. *(DA-FR-025, DA-BR-10)*
6. **DA-AC-4.6** — **Given** một bác sĩ chưa có ca làm việc và chưa có khoảng nghỉ nào, **When** bệnh
   nhân và nhân viên dùng các chức năng cũ với bác sĩ đó, **Then** mọi kết quả và mã lỗi giống hệt
   trước khi có tính năng này. *(DA-FR-029)*
7. **DA-AC-4.7** — **Given** bác sĩ A nghỉ 09:00–10:00, **When** bệnh nhân đặt khung giờ 09:00–09:30
   của bác sĩ B, **Then** đặt được bình thường. *(DA-FR-018)*
8. **DA-AC-4.8** — **Given** bác sĩ thao tác bằng tài khoản riêng của bác sĩ (nếu DA-Q-01 chọn hướng
   này), **When** bác sĩ đặt, xác nhận hoặc hủy lịch hẹn, hay dùng chức năng dành riêng cho nhân viên,
   **Then** hệ thống từ chối vì không đủ quyền và dữ liệu không đổi. *(DA-FR-003, DA-BR-16)*

---

### User Story 5 - DA-US-5: Xem tổng hợp lịch của bác sĩ và lịch hẹn cần xử lý (Priority: P3)

Bác sĩ xem trên một màn hình các ca, giờ nghỉ, khoảng nghỉ và tình trạng từng khung giờ của mình. Nhân
viên xem được thông tin này của mọi bác sĩ và biết lịch hẹn nào rơi vào khoảng nghỉ để liên hệ bệnh
nhân.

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
- Nhân viên sửa giờ của một khung giờ khiến nó đi vào hoặc ra khỏi khoảng nghỉ: hệ thống xét theo giờ
  mới của khung giờ (DA-BR-10).
- Việc mở khung giờ gặp lỗi giữa chừng: không khung giờ nào của lần đó được giữ lại (DA-FR-014).
- Hủy khoảng nghỉ không làm phát sinh đề xuất cho danh sách chờ; các khung giờ trống trở lại được đặt
  trực tiếp (DA-BR-15).

## Requirements *(mandatory)*

### Functional Requirements

**Người thao tác và quyền**

- **DA-FR-001**: Hệ thống MUST cho phép thiết lập ca làm việc, giờ nghỉ giữa ca, khoảng nghỉ và khung
  giờ có thể đặt cho từng bác sĩ. [NEEDS CLARIFICATION: DA-Q-01 — ai thao tác, khi hiện nay bác sĩ
  chưa có tài khoản: bác sĩ tự làm bằng tài khoản riêng, bác sĩ và nhân viên cùng làm được, hay chỉ
  nhân viên làm thay?]
- **DA-FR-002**: Bác sĩ MUST chỉ thay đổi được lịch của chính mình. Hệ thống MUST từ chối mọi yêu cầu
  thay đổi lịch của bác sĩ khác và mọi yêu cầu từ bệnh nhân, bất kể yêu cầu đến từ màn hình nào.
- **DA-FR-003**: Nếu có tài khoản bác sĩ, tài khoản đó MUST không có thêm quyền nào trên chức năng cũ
  dành cho bệnh nhân và nhân viên, đặc biệt là quyền đặt, xác nhận và hủy lịch hẹn. Danh sách tài khoản
  demo hiện có MUST giữ đúng 8 tài khoản bệnh nhân và nhân viên.

**Lịch làm việc hằng tuần**

- **DA-FR-004**: Hệ thống MUST cho phép thêm, sửa, xóa và xem ca làm việc. Mỗi ca gồm thứ trong tuần,
  giờ bắt đầu, giờ kết thúc và độ dài một lượt khám. Một thứ có thể có nhiều ca.
- **DA-FR-005**: Hệ thống MUST từ chối ca có giờ kết thúc không sau giờ bắt đầu, ca chồng giờ với ca
  khác cùng thứ của cùng bác sĩ, và độ dài lượt khám ngoài giới hạn.
- **DA-FR-006**: Hệ thống MUST cho phép thêm, sửa và xóa giờ nghỉ giữa ca, và MUST từ chối giờ nghỉ nằm
  ngoài ca dù chỉ một phần, có giờ kết thúc không sau giờ bắt đầu, hoặc chồng với giờ nghỉ khác trong
  ca.
- **DA-FR-007**: Sửa hoặc xóa ca và giờ nghỉ giữa ca MUST không làm thay đổi khung giờ đã mở và lịch
  hẹn đã có.
- **DA-FR-008**: Khi nhiều yêu cầu thay đổi lịch của cùng một bác sĩ đến đồng thời, hệ thống MUST bảo
  đảm kết quả cuối cùng không có hai ca chồng giờ.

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
  khung giờ đã tạo, số bị bỏ qua và lý do bỏ qua; nếu khoảng ngày không có ca làm việc thì nói rõ.
- **DA-FR-015**: Khi nhiều lần mở khung giờ cho cùng một bác sĩ diễn ra đồng thời, hệ thống MUST không
  tạo khung giờ trùng hoặc chồng nhau.

**Khoảng nghỉ**

- **DA-FR-016**: Hệ thống MUST cho phép khai khoảng nghỉ trọn ngày cho một hoặc nhiều ngày liền nhau
  (tính cả ngày đầu và ngày cuối), hoặc khoảng nghỉ theo giờ trong một ngày, kèm lý do không bắt buộc
  dài tối đa 200 ký tự.
- **DA-FR-017**: Hệ thống MUST từ chối khoảng nghỉ có ngày hoặc giờ bị đảo ngược, đã trôi qua hoàn toàn,
  hoặc trùng khớp với một khoảng nghỉ còn hiệu lực của cùng bác sĩ.
- **DA-FR-018**: Mọi khung giờ của bác sĩ giao với khoảng nghỉ còn hiệu lực, kể cả khung giờ do nhân viên
  tạo tay, MUST không hiện trong danh sách khung giờ trống, không được tính vào số giờ trống và không
  đặt được. Khi bệnh nhân vẫn cố đặt, hệ thống MUST từ chối giống hệt trường hợp khung giờ đã được đặt.
- **DA-FR-019**: Khi khoảng nghỉ giao với khung giờ có lịch hẹn đang hoạt động, hệ thống MUST liệt kê đầy
  đủ các lịch hẹn đó cho người khai. [NEEDS CLARIFICATION: DA-Q-02 — hệ thống từ chối khai nghỉ cho đến
  khi các lịch hẹn được hủy, nhận khai nghỉ và giữ lịch hẹn để nhân viên xử lý, hay nhận khai nghỉ và tự
  hủy các lịch hẹn?]
- **DA-FR-020**: Khi khai nghỉ xảy ra đồng thời với đặt lịch hoặc đồng ý đề xuất trên cùng khung giờ, hệ
  thống MUST bảo đảm lịch hẹn hoặc được tính vào danh sách bị ảnh hưởng, hoặc bị từ chối tạo.
- **DA-FR-021**: Hệ thống MUST cho phép hủy khoảng nghỉ chưa kết thúc. Sau khi hủy, mỗi khung giờ trở về
  đúng tình trạng của nó nếu không có khoảng nghỉ đó: khung còn trống đặt được lại, khung bị chặn vẫn bị
  chặn, khung có lịch hẹn vẫn giữ lịch hẹn, khung còn bị khoảng nghỉ khác trùm lên vẫn bị khóa.

**Tương tác với chức năng đang có**

- **DA-FR-022**: Hủy một lịch hẹn nằm trong khoảng nghỉ MUST thành công với kết quả trả về như hiện nay,
  nhưng khung giờ MUST không đặt được khi khoảng nghỉ còn hiệu lực.
- **DA-FR-023**: Hệ thống MUST không tạo đề xuất danh sách chờ cho khung giờ bị khóa do nghỉ, dù việc xét
  khung giờ do hủy lịch, mở lại khung giờ, từ chối hay hết hạn đề xuất gây ra. Đề xuất đang chờ phản hồi
  cho khung giờ vừa bị khóa MUST chuyển ngay sang "không còn hiệu lực". Mở khung giờ mới và hủy khoảng
  nghỉ MUST không kích hoạt danh sách chờ.
- **DA-FR-024**: Hệ thống MUST xử lý nhất quán việc nhân viên mở lại hoặc tạo tay khung giờ nằm trong
  khoảng nghỉ. [NEEDS CLARIFICATION: DA-Q-03 — nhân viên thao tác thành công như cũ nhưng khung giờ vẫn
  bị khóa, bị từ chối, hay được quyền mở khung giờ bất chấp khoảng nghỉ?]
- **DA-FR-025**: Ca làm việc, khoảng nghỉ và hiệu lực của khoảng nghỉ MUST còn nguyên sau khi ứng dụng
  khởi động lại, kể cả khi dữ liệu mẫu được nạp lại.

**Xem thông tin**

- **DA-FR-026**: Bác sĩ MUST xem được ca, giờ nghỉ giữa ca, khoảng nghỉ và khung giờ của mình trong một
  khoảng ngày, và phân biệt được khung giờ còn trống, đã có lịch hẹn, bị nhân viên chặn và bị khóa do
  nghỉ.
- **DA-FR-027**: Nhân viên MUST xem được lịch làm việc và khoảng nghỉ của mọi bác sĩ, kèm danh sách lịch
  hẹn đang hoạt động nằm trong khoảng nghỉ và thông tin liên hệ của bệnh nhân.
- **DA-FR-028**: Bệnh nhân MUST chỉ thấy khung giờ đặt được; hệ thống MUST không cho bệnh nhân xem khoảng
  nghỉ và lý do nghỉ của bác sĩ.

**Tương thích và thông báo lỗi**

- **DA-FR-029**: 16 chức năng giao tiếp cũ MUST giữ nguyên dữ liệu gửi lên, dữ liệu trả về và mã lỗi. Kết
  quả cũ MUST không xuất hiện trạng thái khung giờ mới ngoài "còn trống" và "đã đặt". Với bác sĩ không có
  khoảng nghỉ, hành vi MUST giống hệt trước đây, kể cả việc nhân viên tạo được khung giờ chồng nhau, giờ
  ngược hoặc ở ngày đã qua.
- **DA-FR-030**: Mọi yêu cầu bị từ chối MUST kèm thông báo tiếng Việt ngắn, nêu đúng lý do và không lộ chi
  tiết kỹ thuật, kể cả khi ngày hoặc giờ gửi lên sai định dạng.

### Business Rules

Cột **Nguồn quyết định** dùng ba nhãn. **Đề**: suy trực tiếp từ đề F04. **Đã chốt**: quyết định hoặc ràng
buộc có sẵn trong repo. **[CẦN XÁC NHẬN]**: AI đề xuất ngày 2026-12-30, chờ nhóm 11 xác nhận; chưa phải
quyết định.

| Mã | Quy tắc | Nguồn quyết định |
| --- | --- | --- |
| **DA-BR-01** | Khoảng giờ gồm giờ bắt đầu và không gồm giờ kết thúc. Hai khoảng chồng nhau khi có phần chung; chỉ chạm biên thì không chồng. | [CẦN XÁC NHẬN] AI đề xuất |
| **DA-BR-02** | Ca nằm gọn trong một ngày, giờ kết thúc sau giờ bắt đầu. Các ca cùng thứ của một bác sĩ không chồng nhau. | [CẦN XÁC NHẬN] AI đề xuất |
| **DA-BR-03** | Giờ nghỉ giữa ca nằm trọn trong ca, được chạm biên ca, và không chồng giờ nghỉ khác. Không được sửa ca khiến giờ nghỉ rơi ra ngoài. | Đề (thời gian nghỉ); cách diễn giải [CẦN XÁC NHẬN], DA-Q-05 |
| **DA-BR-04** | Độ dài lượt khám là số nguyên từ 10 đến 120 phút, mặc định 30 phút, không dài hơn ca. | [CẦN XÁC NHẬN] AI đề xuất, DA-Q-08; mặc định 30 phút theo dữ liệu mẫu hiện có |
| **DA-BR-05** | Khung giờ được chia từ đầu mỗi đoạn làm việc liên tục, là phần ca còn lại sau khi trừ giờ nghỉ giữa ca. Phần dư cuối đoạn bị bỏ. | [CẦN XÁC NHẬN] AI đề xuất, DA-Q-08 |
| **DA-BR-06** | Khoảng nghỉ chỉ loại bỏ khung giờ giao với nó, không làm xê dịch giờ của các khung còn lại. Khai nghỉ trước hay sau khi mở khung giờ đều cho cùng một tập khung giờ đặt được. | [CẦN XÁC NHẬN] AI đề xuất |
| **DA-BR-07** | Mở khung giờ không tạo khung giờ chồng với khung giờ đã có và không sửa khung giờ đã có. Khung giờ nhân viên tạo tay được giữ nguyên. | [CẦN XÁC NHẬN] AI đề xuất |
| **DA-BR-08** | Chỉ mở khung giờ từ hôm nay trở đi, mỗi lần tối đa 31 ngày (tính cả ngày đầu và ngày cuối). | [CẦN XÁC NHẬN] AI đề xuất, DA-Q-08 |
| **DA-BR-09** | Khung giờ giao với khoảng nghỉ, dù chỉ một phần, thì không đặt được. | Đề (ngày nghỉ, thời gian nghỉ); áp dụng cho phần giao một phần [CẦN XÁC NHẬN] |
| **DA-BR-10** | Khung giờ bị khóa hay không được xét theo các khoảng nghỉ còn hiệu lực và giờ hiện tại của khung giờ, không phụ thuộc trạng thái trống hay đã đặt. | [CẦN XÁC NHẬN] AI đề xuất; lý do: hủy lịch và nạp dữ liệu mẫu đều tự đổi trạng thái khung giờ |
| **DA-BR-11** | Ca làm việc là khuôn để mở khung giờ, không phải bộ lọc đặt lịch. Khung giờ ngoài ca vẫn đặt được. Đổi ca không đổi khung giờ đã mở. | [CẦN XÁC NHẬN] AI đề xuất, DA-Q-04 |
| **DA-BR-12** | Cách xử lý lịch hẹn đang hoạt động nằm trong khoảng nghỉ định khai. | [CẦN XÁC NHẬN] DA-Q-02 |
| **DA-BR-13** | Hủy lịch hẹn trong khoảng nghỉ không làm khung giờ đặt được trở lại và không kích hoạt danh sách chờ. | Đề (bác sĩ nghỉ thì không nhận khám); ngoại lệ mới của 001/FR-006 [CẦN XÁC NHẬN] |
| **DA-BR-14** | Đề xuất bị khoảng nghỉ vô hiệu mang trạng thái "không còn hiệu lực", không tính là từ chối hay hết hạn. Bệnh nhân vẫn có thể được mời lại vào khung giờ đó về sau. | Đã chốt: 001/FR-013 và 001/FR-015; áp dụng cho khoảng nghỉ [CẦN XÁC NHẬN] |
| **DA-BR-15** | Mở khung giờ mới và hủy khoảng nghỉ không kích hoạt danh sách chờ. | Khung giờ mới: đã chốt ở 001/FR-006. Hủy khoảng nghỉ: [CẦN XÁC NHẬN] DA-Q-06 |
| **DA-BR-16** | Bác sĩ chỉ thay đổi lịch của mình và không có quyền trên lịch hẹn. Phạm vi quyền của nhân viên theo DA-Q-01. | Đã chốt: constitution, ràng buộc kiểm quyền sở hữu. Phạm vi vai trò: [CẦN XÁC NHẬN] DA-Q-01 |
| **DA-BR-17** | "Hôm nay" và "bây giờ" lấy theo cùng đồng hồ mà chức năng xem khung giờ và danh sách chờ đang dùng. | [CẦN XÁC NHẬN] DA-Q-07; liên quan HT-GAP-23 |
| **DA-BR-18** | Khung giờ cũ có giờ kết thúc không sau giờ bắt đầu được xét theo giờ bắt đầu: nó giao với một khoảng nếu giờ bắt đầu nằm trong khoảng đó. | [CẦN XÁC NHẬN] AI đề xuất; liên quan HT-GAP-05 |
| **DA-BR-19** | Quyền của nhân viên với khung giờ nằm trong khoảng nghỉ. | [CẦN XÁC NHẬN] DA-Q-03 |
| **DA-BR-20** | Các khoảng nghỉ của một bác sĩ được chồng nhau nhưng không được trùng khớp. Khoảng nghỉ đã kết thúc được giữ làm lịch sử, không hủy được. | [CẦN XÁC NHẬN] AI đề xuất |

### Key Entities

- **Ca làm việc**: thuộc về một bác sĩ; gồm thứ trong tuần, giờ bắt đầu, giờ kết thúc, độ dài lượt khám.
  Có thể có nhiều giờ nghỉ giữa ca.
- **Giờ nghỉ giữa ca**: thuộc về một ca; gồm giờ bắt đầu và giờ kết thúc.
- **Khoảng nghỉ**: thuộc về một bác sĩ; gồm ngày đầu, ngày cuối, giờ bắt đầu và kết thúc nếu nghỉ theo
  giờ, lý do (không bắt buộc) và tình trạng (còn hiệu lực hoặc đã hủy).
- **Bác sĩ, Khung giờ, Lịch hẹn, Đề xuất danh sách chờ, Tài khoản**: đã có trong hệ thống. Tính năng này
  tạo thêm khung giờ và đóng đề xuất theo quy tắc trên, không định nghĩa lại các thực thể đó.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **DA-SC-01**: Bác sĩ khai một tuần làm việc 5 ngày và mở khung giờ cho 4 tuần trong dưới 5 phút, không
  phải nhập từng khung giờ.
- **DA-SC-02**: 100% khung giờ giao với khoảng nghỉ không đặt được, kiểm qua đủ bốn đường: đặt trực tiếp,
  đặt sau khi có người hủy lịch, đồng ý đề xuất, và đặt sau khi ứng dụng khởi động lại. Kết quả của đường
  nhân viên mở lại khung giờ theo DA-Q-03.
- **DA-SC-03**: Không có cặp khung giờ chồng nhau nào do chức năng mở khung giờ tạo ra, kể cả khi mở nhiều
  lần hoặc đồng thời.
- **DA-SC-04**: 100% lịch hẹn đang hoạt động nằm trong khoảng nghỉ được liệt kê cho người khai; trong 20 lần
  thử đặt lịch và khai nghỉ đồng thời, không lần nào có lịch hẹn bị bỏ sót.
- **DA-SC-05**: Không có đề xuất danh sách chờ nào được tạo hoặc được chấp nhận cho khung giờ bị khóa do
  nghỉ.
- **DA-SC-06**: 14 kiểm thử tích hợp cũ và toàn bộ kiểm thử hồi quy hiện có vẫn đạt mà không bị sửa.
- **DA-SC-07**: Không có thao tác nào của một bác sĩ làm thay đổi được lịch của bác sĩ khác.

## Assumptions

Các giả định dưới đây do **AI đề xuất, chờ nhóm xác nhận**.

- **Lịch lặp theo tuần, không có ngày hiệu lực.** Mỗi bác sĩ có một lịch tuần hiện hành. Ngày làm việc bất
  thường vẫn do nhân viên tạo khung giờ bằng chức năng cũ.
- **"Thời gian nghỉ" gồm hai dạng**: giờ nghỉ giữa ca lặp hằng tuần và khoảng nghỉ vài giờ trong một ngày cụ
  thể. "Ngày nghỉ" là khoảng nghỉ trọn ngày.
- **Bác sĩ chủ động bấm mở khung giờ.** Hệ thống không tự mở thêm khung giờ theo thời gian.
- **Muốn đóng một khung giờ lẻ**, bác sĩ khai khoảng nghỉ đúng giờ đó; không có thao tác riêng.
- **Khoảng nghỉ không sửa được.** Muốn đổi thì hủy và khai lại.
- **Giờ trong lịch là giờ làm việc tại phòng khám.** Theo DA-BR-17, khi máy chủ chạy UTC và người dùng ở Việt
  Nam, "bây giờ" của hệ thống chậm 7 giờ. Hệ quả là một khung giờ đã qua tối đa 7 giờ vẫn có thể được coi là
  sắp tới. Không có trường hợp ngày hợp lệ bị từ chối nhầm. Lệch này đã có trong chức năng hiện tại.
- **Bác sĩ chỉ thấy khung giờ đã có lịch hẹn hay chưa**, không thấy số điện thoại bệnh nhân. Nhân viên là
  người liên hệ bệnh nhân.
- **Nếu có tài khoản bác sĩ**, mỗi tài khoản gắn với đúng một bác sĩ và đăng nhập bằng email, mật khẩu demo như
  các tài khoản khác. Tài khoản này không xuất hiện trong danh sách chọn nhanh cũ.
- **Danh sách chờ vẫn chỉ coi là trùng lịch khi hai lịch hẹn cùng ngày và cùng giờ bắt đầu** (001/FR-008). Khi độ
  dài lượt khám khác nhau, hai lịch hẹn có thể giao nhau mà không cùng giờ bắt đầu; đặc tả này không đổi quy tắc
  đó.

### Câu hỏi chờ nhóm quyết định

Người trả lời: nhóm 11. Ba câu đầu có dấu làm rõ trong phần yêu cầu và phải được trả lời trước khi lập kế hoạch.
Các câu còn lại đã có giá trị đề xuất trong đặc tả.

| Mã | Còn thiếu | Vì sao quan trọng | Nơi ảnh hưởng |
| --- | --- | --- | --- |
| **DA-Q-01** | Ai thao tác lịch của bác sĩ | Quyết định có thêm vai trò và màn hình mới hay không, và toàn bộ kiểm quyền | DA-FR-001 đến 003, DA-BR-16 |
| **DA-Q-02** | Xử lý lịch hẹn đã có khi bác sĩ khai nghỉ | Quyết định bệnh nhân có mất lịch hẹn không và ai phải liên hệ họ | DA-FR-019, DA-BR-12 |
| **DA-Q-03** | Nhân viên mở lại hoặc tạo khung giờ trong khoảng nghỉ | Chạm vào hai chức năng cũ phải giữ nguyên hợp đồng | DA-FR-024, DA-BR-19 |
| **DA-Q-04** | Đổi ca có tác động lên khung giờ đã mở không | Khung giờ trống ngoài ca mới vẫn đặt được | DA-FR-007, DA-BR-11 |
| **DA-Q-05** | "Thời gian nghỉ" là nghỉ giữa ca, nghỉ theo ngày cụ thể, hay cả hai | Quyết định phạm vi của DA-US-1 và DA-US-3 | DA-FR-006, DA-FR-016 |
| **DA-Q-06** | Hủy khoảng nghỉ có mời danh sách chờ không | Có thể mở rộng quy tắc đã chốt ở 001/FR-006 | DA-FR-023, DA-BR-15 |
| **DA-Q-07** | Múi giờ chuẩn để xét "hôm nay" và "bây giờ" | Lệch 7 giờ khi xét khung giờ đã qua | DA-FR-012, DA-FR-013, DA-BR-17 |
| **DA-Q-08** | Các con số: lượt khám 10–120 phút, mỗi lần mở tối đa 31 ngày, bỏ phần dư cuối đoạn | Giới hạn người dùng nhìn thấy và số khung giờ tạo ra | DA-BR-04, DA-BR-05, DA-BR-08 |

## Out of Scope

- Đồng bộ với lịch bên ngoài; gửi email, SMS hoặc thông báo đẩy.
- Quy trình duyệt đơn nghỉ, tính số ngày phép, lịch nghỉ lễ chung của bệnh viện.
- Đổi lịch hẹn sang khung giờ hoặc bác sĩ khác; phân công bác sĩ thay thế.
- Lịch làm việc theo tuần chẵn/lẻ, theo mùa, ca qua đêm; quản lý phòng khám.
- Thêm, sửa, xóa hồ sơ bác sĩ; đăng ký tài khoản; thay cơ chế đăng nhập demo.
- Sửa các hạn chế đã biết của chức năng cũ (HT-GAP-*), gồm việc nhân viên tạo được khung giờ chồng nhau và cách
  nạp dữ liệu mẫu. Tính năng này chỉ bảo đảm khoảng nghỉ vẫn đúng khi các hạn chế đó còn tồn tại.
