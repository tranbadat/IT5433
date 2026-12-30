# Availability Requirements Quality Checklist: Quản lý lịch làm việc và thời gian nghỉ của bác sĩ

**Purpose**: Kiểm chất lượng của **yêu cầu** (đủ, rõ, nhất quán, đo được) về lịch làm việc, mở khung giờ, khoảng nghỉ, đồng thời, phân quyền và tương thích. Không kiểm mã nguồn.
**Created**: 2026-12-30
**Feature**: [spec.md](../spec.md)
**Mức độ và người dùng**: mức tiêu chuẩn; người rà soát dùng trước `/speckit-tasks` và `/speckit-implement`

**Cách đánh dấu**: `[x]` khi đọc spec thấy đã đạt. `[ ]` khi spec chưa đạt, kèm lý do và cách thiết kế đang tạm xử lý. Việc thiết kế
có phương án tạm **không** được tính là spec đã đạt.

## Requirement Completeness

- [x] CHK001 Ba dạng nghỉ (giữa ca hằng tuần, vài giờ trong ngày, trọn một hay nhiều ngày) có được định nghĩa riêng không? [Completeness, Spec §Thuật ngữ, §DA-FR-006, §DA-FR-016] — Có, phân biệt rõ ở bảng thuật ngữ.
- [x] CHK002 Mọi đường có thể làm khung giờ đặt được trở lại có được liệt kê không? [Completeness, Spec §DA-SC-02] — Năm đường: đặt trực tiếp, sau hủy lịch, đồng ý đề xuất, sau khởi động lại, sau khi nhân viên thử mở lại hoặc tạo tay.
- [x] CHK003 Yêu cầu về kết quả của một lần mở khung giờ có nêu đủ số tạo, số bỏ qua, lý do và trường hợp không có ca không? [Completeness, Spec §DA-FR-014] — Có.
- [x] CHK004 Có yêu cầu về việc giữ dữ liệu khi khởi động lại và nạp lại dữ liệu mẫu không? [Completeness, Spec §DA-FR-025, §DA-AC-4.5] — Có.
- [x] CHK005 Có yêu cầu nào nói người dùng biết tài khoản bác sĩ bằng cách nào không? [Completeness, Spec §DA-FR-035, §DA-AC-5.9] — Có, bổ sung ở vòng 2: email ghi ở màn hình đăng nhập.
- [x] CHK006 Việc lưu ai khai và ai hủy khoảng nghỉ có được yêu cầu hoặc loại khỏi phạm vi một cách rõ ràng không? [Completeness, Spec §DA-FR-033, §DA-FR-034, §DA-BR-22] — Có, bổ sung ở vòng 2: lưu và hiển thị (DA-Q-10).
- [ ] CHK007 Có yêu cầu về khả năng truy cập và màn hình nhỏ cho màn hình mới không? [Gap, Non-Functional, Spec §Assumptions] — Chưa. Nhóm chốt "theo hệ thống giao diện sẵn có" (DA-Q-12 (k)) và spec nói rõ không đặt tiêu chí riêng, nên vẫn không có gì để đo. Không chặn bước tasks; quickstart mục 5 có bước thử tay cửa sổ hẹp.

## Requirement Clarity

- [x] CHK008 "Chồng giờ" và "chạm biên" có một định nghĩa dùng chung cho ca, giờ nghỉ, khoảng nghỉ và khung giờ không? [Clarity, Spec §DA-BR-01] — Có.
- [x] CHK009 Các giới hạn 10–120 phút, 31 ngày, 200 ký tự có nêu rõ biên và cách đếm không? [Clarity, Spec §DA-BR-04, §DA-BR-08, §DA-FR-016] — Có; 31 ngày tính cả hai đầu.
- [x] CHK010 "Hôm nay" và "bây giờ" có nêu rõ đồng hồ và hệ quả lệch múi giờ không? [Clarity, Spec §DA-BR-17, §Assumptions] — Có, kèm hệ quả lệch 7 giờ.
- [x] CHK011 Cách xét khung giờ ngược giờ có đủ rõ để hai người đọc ra cùng kết quả không? [Clarity, Spec §DA-BR-18, §DA-AC-3.12] — Có, hai ví dụ ở hai phía của biên.
- [x] CHK012 Khi một khung giờ dự kiến có nhiều lý do bỏ qua, spec có nêu lý do nào được báo không? [Clarity, Spec §DA-FR-014, §DA-BR-24, §DA-AC-2.15] — Có, bổ sung ở vòng 2: đã qua giờ, rồi nghỉ, rồi chồng; tiêu chí có số cụ thể (5, 2, 1).
- [x] CHK013 Khi khung giờ thuộc nhiều tình trạng (có lịch hẹn và nằm trong khoảng nghỉ), spec có nêu tình trạng nào được hiện không? [Clarity, Spec §DA-FR-026, §DA-BR-23, §DA-AC-5.7] — Có, bổ sung ở vòng 2.
- [x] CHK014 DA-FR-031 có nêu rõ nhân viên phải nêu bác sĩ cả khi sửa hoặc hủy một mục đã xác định được bác sĩ không? [Clarity, Spec §DA-FR-031, §DA-AC-1.14, §DA-AC-3.17] — Có, bổ sung ở vòng 2: mọi yêu cầu, gồm cả khi xem.

## Requirement Consistency

- [x] CHK015 Cách xử lý khoảng nghỉ khi mở khung giờ từ ca (bỏ qua) và khi tạo tay (từ chối) có được phân biệt rõ để không mâu thuẫn không? [Consistency, Spec §DA-AC-2.13, §DA-AC-4.9, §Edge Cases] — Có.
- [x] CHK016 Quy tắc hủy lịch trong khoảng nghỉ có khớp với quy tắc kích hoạt của danh sách chờ không? [Consistency, Spec §DA-BR-13, 001/FR-006] — Có, ghi rõ là ngoại lệ mới của 001/FR-006.
- [x] CHK017 Quyền của bác sĩ và nhân viên có nhất quán giữa Clarifications, yêu cầu, quy tắc và tiêu chí không? [Consistency, Spec §DA-Q-01, §DA-FR-001–003, §DA-BR-16] — Có.
- [x] CHK018 DA-FR-030 (mọi yêu cầu bị từ chối có thông báo tiếng Việt, kể cả ngày giờ sai định dạng) có tương thích với DA-FR-029 (chức năng cũ giữ nguyên lỗi) không? [Consistency, Spec §DA-FR-029, §DA-FR-030, §DA-AC-4.17] — Có, đã hết mâu thuẫn ở vòng 2: DA-FR-030 chỉ áp cho chức năng mới và lần từ chối mới ở DA-FR-024.
- [x] CHK019 DA-AC-4.13 (chỉ sửa giờ thì kết quả như hiện nay) có khớp với DA-FR-023 (đề xuất trên khung giờ vừa bị khóa phải hết hiệu lực) khi khung giờ bị dời đang có đề xuất không? [Consistency, Spec §DA-FR-023, §DA-BR-14, §DA-AC-4.15] — Có, bổ sung ở vòng 2: đóng đề xuất ngay (DA-Q-11).

## Acceptance Criteria Quality

- [x] CHK020 Mỗi yêu cầu chức năng có ít nhất một tiêu chí nghiệm thu trỏ tới không? [Traceability, Spec §DA-FR-001–031] — Có; `requirements.md` ghi đã kiểm bằng script.
- [x] CHK021 Các tiêu chí mở khung giờ có nêu số khung giờ cụ thể để đối chiếu không? [Measurability, Spec §DA-AC-2.1–2.6] — Có: 8, 7, 0, 6 và 6 khung.
- [x] CHK022 Tiêu chí thành công có con số kiểm được không? [Measurability, Spec §DA-SC-01–07] — Có. DA-SC-01 cần người thao tác và bấm giờ.
- [x] CHK023 "Từ chối giống hệt khi khung giờ đã có người đặt" có thể kiểm khách quan không? [Measurability, Spec §DA-FR-018] — Có: cùng mã lỗi và cùng thông báo.

## Scenario Coverage

- [x] CHK024 Các cặp thao tác đồng thời quan trọng (hai ca, hai lần mở, đặt lịch và khai nghỉ, đồng ý đề xuất và khai nghỉ) có nêu tập kết quả được phép không? [Coverage, Spec §DA-AC-1.9, §2.10, §3.7, §4.3] — Có, nêu rõ "không có kết quả thứ ba".
- [x] CHK025 Nhân viên mở lại hoặc tạo tay khung giờ đúng lúc khai nghỉ có được quy định không? [Coverage, Spec §Edge Cases] — Có.
- [x] CHK026 Việc quay lại sau khi hủy khoảng nghỉ có quy định cho từng tình trạng khung giờ, gồm hai khoảng nghỉ chồng nhau không? [Coverage, Recovery, Spec §DA-AC-3.8, §3.9] — Có.
- [x] CHK027 Lỗi giữa chừng khi mở khung giờ có quy định không? [Coverage, Exception Flow, Spec §DA-FR-014] — Có: không giữ lại khung nào.
- [x] CHK028 Hai người cùng sửa một ca, người sau ghi đè người trước: kết quả mong đợi có được nêu không? [Coverage, Spec §DA-FR-008, §DA-BR-26, §DA-AC-1.13] — Có, bổ sung ở vòng 2: người gửi sau thắng, không cảnh báo.
- [x] CHK029 Nhân viên dời giờ một khung đang có lịch hẹn vào khoảng nghỉ đã khai: việc báo lịch hẹn đó có được nêu không? [Coverage, Spec §DA-BR-25, §DA-AC-4.16] — Có, bổ sung ở vòng 2: không báo riêng, chỉ hiện ở tổng quan.

## Edge Case Coverage

- [x] CHK030 Thứ tự ưu tiên giữa lỗi cũ và lỗi "bác sĩ nghỉ" có được xác định đầy đủ không? [Edge Case, Spec §DA-BR-19, §DA-AC-4.11, §4.12] — Có.
- [x] CHK031 Khai nghỉ hôm nay khi đã qua giờ bắt đầu nhưng chưa hết có được quy định không? [Edge Case, Spec §Edge Cases] — Có: được nhận.
- [x] CHK032 Danh sách lịch hẹn bị ảnh hưởng phủ khoảng ngày nào, có gồm lịch hẹn đã qua không? [Clarity, Spec §DA-FR-027, §DA-BR-25, §DA-AC-5.8] — Có, bổ sung ở vòng 2: từ hôm nay trở đi, không phụ thuộc khoảng ngày đang xem.
- [x] CHK033 Ca hoặc khoảng nghỉ kết thúc đúng 24:00, và độ dài tối đa của một khoảng nghỉ, có được nêu không? [Completeness, Spec §DA-BR-02, §DA-BR-20, §DA-AC-1.15, §DA-AC-3.18] — Có, bổ sung ở vòng 2: muộn nhất 23:59, không giới hạn số ngày nghỉ.

## Security & Privacy

- [x] CHK034 Từ chối thay đổi lịch của người khác có được nêu cho cả ba nhóm thao tác (ca, mở khung giờ, khoảng nghỉ) không? [Coverage, Spec §DA-AC-1.10, §2.12, §3.11] — Có.
- [x] CHK035 Quyền của vai trò mới trên chức năng cũ, đặc biệt là hủy lịch hẹn, có được nêu không? [Completeness, Spec §DA-FR-003, §DA-AC-4.8] — Có.
- [x] CHK036 Thông tin bệnh nhân mà bác sĩ và nhân viên được thấy có được phân biệt rõ không? [Clarity, Spec §Assumptions, §DA-FR-027] — Có: bác sĩ chỉ thấy ngày và giờ.
- [x] CHK037 Quyền xem lịch và lý do nghỉ của bác sĩ khác đã được nhóm xác nhận chưa? [Assumption, Spec §DA-Q-09, §DA-FR-032, §DA-BR-21] — Rồi: xem được, ẩn lý do nghỉ. Danh sách các phần khác bị ẩn là AI diễn giải, spec ghi rõ ở cột nguồn.

## Dependencies & Assumptions

- [x] CHK038 Ngoại lệ với nguyên tắc I có ghi người quyết định, lý do, phạm vi và phương án đã bỏ không? [Assumption, Spec §Ngoại lệ với nguyên tắc I] — Có, và nói rõ phần lý do là do AI ghi lại.
- [x] CHK039 Mỗi quy tắc có ghi ai quyết định và phân biệt phần nhóm chọn với phần AI đề xuất không? [Traceability, Spec §Business Rules] — Có, ở cột Nguồn quyết định.
- [x] CHK040 Các hạn chế cũ không sửa trong phạm vi này có được nêu không? [Dependency, Spec §Out of Scope] — Có, trỏ tới HT-GAP-*.

## Notes

**Lần 1, ngày 2026-12-30 (sau plan)**: 27 đạt, 13 chưa đạt.

**Lần 2, ngày 2026-12-30 (sau clarify vòng 2)**: 39 đạt, 1 chưa đạt. Mười hai mục chuyển sang đạt vì **spec** đã được bổ sung theo câu
trả lời DA-Q-09 đến DA-Q-12 của nhóm 11, không phải vì thiết kế có phương án tạm. 27 mục đã đạt được rà lại theo spec mới và vẫn đạt.

Mục còn chưa đạt: **CHK007**. Nhóm đã chọn không đặt tiêu chí riêng, nên đây là khoảng trống được chấp nhận, không phải câu hỏi còn mở.

Ba quy tắc có phần chi tiết do AI diễn giải từ câu trả lời, nhóm nên đọc lại: DA-BR-21 (đồng nghiệp không thấy những gì), DA-BR-22
(ai thấy người khai và người hủy; danh sách có khoảng nghỉ đã hủy) và DA-BR-25 (kết quả khai nghỉ vẫn liệt kê mọi lịch hẹn trong
khoảng vừa khai).

Người rà là chính agent viết spec vòng 2 và plan. Cần một người hoặc agent khác rà lại độc lập.
