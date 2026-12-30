# Specification Quality Checklist: Quản lý lịch làm việc và thời gian nghỉ của bác sĩ

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-30
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

**Rà soát lần 1, ngày 2026-12-30 (sau specify)**: 12 mục đạt, 4 mục chưa đạt, do ba câu hỏi DA-Q-01, DA-Q-02 và
DA-Q-03 chưa có câu trả lời.

**Rà soát lần 2, ngày 2026-12-30 (sau clarify)**: 16/16 mục đạt. Bốn mục mới đạt:

- *No [NEEDS CLARIFICATION] markers remain*: cả ba dấu đã được thay bằng câu trả lời của thành viên nhóm 11.
- *Requirements are testable and unambiguous*: DA-FR-001, DA-FR-019 và DA-FR-024 đã có kết quả cụ thể.
- *All acceptance scenarios are defined*: DA-AC-3.6, DA-AC-4.4 và DA-AC-4.8 không còn phụ thuộc câu hỏi mở; thêm 12
  tiêu chí cho nhân viên làm thay và cho việc từ chối khung giờ trong khoảng nghỉ.
- *All functional requirements have clear acceptance criteria*: đã kiểm bằng script, cả 31 yêu cầu và 20 quy tắc đều
  có tiêu chí nghiệm thu trỏ tới; không có mã trùng hay mã chưa định nghĩa.

Điểm cần lưu ý khi lập kế hoạch:

- DA-FR-024 là ngoại lệ có chủ ý của nguyên tắc I trong constitution. Lý do, phương án đã bỏ và phạm vi nằm ở mục
  "Ngoại lệ với nguyên tắc I của constitution" của đặc tả; bước plan cần ghi lại trong Constitution Check.
- Mã 409 và đồng hồ UTC xuất hiện trong đặc tả vì là nội dung nhóm đã chọn và là hành vi nhìn thấy được, không phải
  lựa chọn cách làm.
- Tại thời điểm rà lần 2 còn một giả định gắn `[CẦN XÁC NHẬN]` về việc bác sĩ xem lịch của bác sĩ khác. Đã được trả lời ở vòng 2.

**Rà soát lần 3, ngày 2026-12-30 (sau clarify vòng 2)**: 16/16 mục vẫn đạt với spec mới. Thêm 16 tiêu chí, 4 yêu cầu, 6 quy tắc và 1 tiêu
chí thành công từ DA-Q-09 đến DA-Q-12; không còn dấu `[CẦN XÁC NHẬN]`. Script kiểm cho kết quả: 74 tiêu chí, 35 yêu cầu, 26 quy tắc,
8 tiêu chí thành công, 12 câu hỏi; không mã trùng, không mã lạ, mọi yêu cầu và quy tắc đều có tiêu chí trỏ tới.
