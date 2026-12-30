// Định nghĩa DUY NHẤT của "khung giờ bị khóa do bác sĩ nghỉ" (DA-R-02). Mọi câu SQL cần biết điều này
// phải ghép từ đây, không tự viết lại điều kiện.
//
// Tham số `a` là bí danh bảng viết sẵn trong mã, KHÔNG BAO GIỜ là giá trị người dùng (nguyên tắc IV).
// Bảng mang bí danh đó cần có các cột doctor_id, date, start_time, end_time.

const slotStart = (a) => `(${a}.date + ${a}.start_time)`;

// Khung giờ có giờ kết thúc không sau giờ bắt đầu được xét như một điểm tại giờ bắt đầu (DA-BR-18).
const effectiveEnd = (a) => `greatest(${a}.date + ${a}.end_time, ${slotStart(a)} + interval '1 microsecond')`;

/** Điều kiện khoảng nghỉ `o` (bí danh của time_off) còn hiệu lực và giao với khung giờ. */
const overlapsTimeOff = (a) => `
  o.doctor_id = ${a}.doctor_id and o.status = 'active'
  and o.starts_at < ${effectiveEnd(a)} and o.ends_at > ${slotStart(a)}`;

const blockedByTimeOff = (a) => `exists (select 1 from time_off o where ${overlapsTimeOff(a)})`;

/** Khung giờ bệnh nhân thấy và đặt được: còn trống, từ hôm nay, không bị khóa do bác sĩ nghỉ. */
const bookable = (a) => `${a}.status = 'available' and ${a}.date >= current_date and not ${blockedByTimeOff(a)}`;

module.exports = { slotStart, effectiveEnd, overlapsTimeOff, blockedByTimeOff, bookable };
