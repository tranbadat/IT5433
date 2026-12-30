// Hàm thuần về ngày, giờ và chia ca thành khung giờ. Không đọc đồng hồ, không dùng cơ sở dữ liệu:
// "hôm nay" và "bây giờ" luôn lấy từ PostgreSQL (DA-BR-17).
// Giờ dạng "HH:MM" nên so sánh chuỗi cho kết quả đúng như so sánh giờ.

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function parseTime(text) {
  return typeof text === "string" && TIME_PATTERN.test(text) ? text : null;
}

function toUtcMs(date) {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

// Không dùng toISOString().slice(): năm 10000 trở đi có dạng "+010000-01-01".
function formatDate(utcMs) {
  const date = new Date(utcMs);
  const pad = (number, length) => String(number).padStart(length, "0");
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1, 2)}-${pad(date.getUTCDate(), 2)}`;
}

/** Trả lại ngày nếu có thật; "2027-02-30" trả null vì Date.UTC sẽ đẩy nó sang tháng sau. */
function parseDate(text) {
  if (typeof text !== "string" || !DATE_PATTERN.test(text)) return null;
  return formatDate(toUtcMs(text)) === text ? text : null;
}

function addDays(date, days) {
  return formatDate(toUtcMs(date) + days * DAY_MS);
}

/** Số ngày từ `from` đến `to`; âm khi `to` đứng trước. */
function daysBetween(from, to) {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS);
}

/** 1 = thứ Hai … 7 = Chủ nhật. */
function isoWeekday(date) {
  return new Date(toUtcMs(date)).getUTCDay() || 7;
}

function toMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function toTime(minutes) {
  const pad = (number) => String(number).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** Các đoạn làm việc liên tục của ca sau khi trừ giờ nghỉ giữa ca. */
function workingSegments({ startTime, endTime, breaks }) {
  const sorted = [...breaks].sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));
  const starts = [toMinutes(startTime), ...sorted.map((item) => toMinutes(item.endTime))];
  const ends = [...sorted.map((item) => toMinutes(item.startTime)), toMinutes(endTime)];
  return starts.map((start, index) => ({ start, end: ends[index] }));
}

/** Chia một đoạn thành các lượt khám liền nhau; phần dư cuối đoạn bị bỏ (DA-BR-05). */
function splitSegment({ start, end }, slotMinutes) {
  const count = Math.max(0, Math.floor((end - start) / slotMinutes));
  return Array.from({ length: count }, (_, index) => ({
    startTime: toTime(start + index * slotMinutes),
    endTime: toTime(start + (index + 1) * slotMinutes),
  }));
}

function splitShift(shift) {
  return workingSegments(shift).flatMap((segment) => splitSegment(segment, shift.slotMinutes));
}

/**
 * Khung giờ dự kiến của các ca trong khoảng ngày, sắp theo ngày rồi giờ.
 * Không biết tới khoảng nghỉ hay khung giờ đã có: phần đó do câu SQL chèn loại ra (DA-BR-06).
 */
function planSlots({ from, to, shifts }) {
  const dates = Array.from({ length: Math.max(0, daysBetween(from, to) + 1) }, (_, index) => addDays(from, index));
  return dates.flatMap((date) => {
    const weekday = isoWeekday(date);
    return shifts
      .filter((shift) => shift.weekday === weekday)
      .flatMap(splitShift)
      .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))
      .map((slot) => ({ date, ...slot }));
  });
}

module.exports = { parseTime, parseDate, addDays, daysBetween, isoWeekday, toMinutes, planSlots };
