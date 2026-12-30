// F04 — Hàm thuần tính ngày, giờ và chia ca thành khung giờ. Không dùng cơ sở dữ liệu.
// Phần tính toán của các tiêu chí 2.1, 2.2, 2.8 nằm ở đây; test qua API ở open-slots.test.js.

const test = require("node:test");
const assert = require("node:assert/strict");
const { parseTime, parseDate, addDays, daysBetween, isoWeekday, planSlots } = require("../../src/utils/schedule");
const { parseId } = require("../../src/utils/validate");

const MONDAY = "2027-01-04";
const MORNING = Object.freeze({ weekday: 1, startTime: "08:00", endTime: "12:00", slotMinutes: 30, breaks: [] });

const plan = (shifts, from = MONDAY, to = from) => planSlots({ from, to, shifts });
const ranges = (slots) => slots.map((slot) => `${slot.startTime}-${slot.endTime}`);

test("[DA-BR-02] parseTime nhận HH:MM từ 00:00 đến 23:59, trả null khi sai", () => {
  for (const text of ["00:00", "08:05", "23:59"]) assert.equal(parseTime(text), text);
  for (const text of ["25:99", "24:00", "08:60", "8:00", "08:00:00", "", " 08:00", "08h00", null, undefined, 800, ["08:00"]]) {
    assert.equal(parseTime(text), null, String(text));
  }
});

test("[DA-FR-030] parseDate nhận ngày có thật dạng YYYY-MM-DD, trả null khi sai", () => {
  for (const text of ["2027-01-04", "2028-02-29"]) assert.equal(parseDate(text), text);
  for (const text of ["2027-02-30", "2027-02-29", "2027-13-01", "2027-1-4", "04/01/2027", "0000-01-01", "", null, undefined, 20270104]) {
    assert.equal(parseDate(text), null, String(text));
  }
});

test("[DA-BR-08] addDays và daysBetween đúng khi qua tháng, qua năm và năm nhuận", () => {
  assert.equal(addDays("2027-01-31", 1), "2027-02-01");
  assert.equal(addDays("2027-12-31", 1), "2028-01-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(addDays("2027-01-04", 0), "2027-01-04");
  assert.equal(addDays("9999-12-31", 1), "10000-01-01");
  assert.equal(daysBetween("2027-01-04", "2027-01-04"), 0);
  assert.equal(daysBetween("2027-12-31", "2028-01-31"), 31);
  assert.equal(daysBetween("2027-01-05", "2027-01-04"), -1);
});

test("[DA-FR-010] isoWeekday tính thứ Hai là 1, Chủ nhật là 7", () => {
  assert.equal(isoWeekday("2027-01-04"), 1);
  assert.equal(isoWeekday("2027-01-09"), 6);
  assert.equal(isoWeekday("2027-01-10"), 7);
});

test("[DA-FR-010] ca 08:00–12:00, lượt 30 phút, không giờ nghỉ ⇒ 8 khung liền nhau", () => {
  assert.deepEqual(ranges(plan([MORNING])), [
    "08:00-08:30", "08:30-09:00", "09:00-09:30", "09:30-10:00",
    "10:00-10:30", "10:30-11:00", "11:00-11:30", "11:30-12:00",
  ]);
  assert.deepEqual(plan([MORNING])[0], { date: MONDAY, startTime: "08:00", endTime: "08:30" });
});

test("[DA-BR-05] giờ nghỉ 10:00–10:15 ⇒ 7 khung, chia lại từ 10:15 và bỏ phần dư cuối ca", () => {
  const shift = { ...MORNING, breaks: [{ startTime: "10:00", endTime: "10:15" }] };
  assert.deepEqual(ranges(plan([shift])), [
    "08:00-08:30", "08:30-09:00", "09:00-09:30", "09:30-10:00",
    "10:15-10:45", "10:45-11:15", "11:15-11:45",
  ]);
});

test("[DA-BR-01] giờ nghỉ chạm hai biên ca và hai giờ nghỉ liền nhau ⇒ không khung nào giao giờ nghỉ", () => {
  const breaks = [
    { startTime: "11:30", endTime: "12:00" }, // khai không theo thứ tự
    { startTime: "08:00", endTime: "08:30" },
    { startTime: "09:00", endTime: "09:30" },
    { startTime: "09:30", endTime: "10:00" },
  ];
  assert.deepEqual(ranges(plan([{ ...MORNING, breaks }])), [
    "08:30-09:00", "10:00-10:30", "10:30-11:00", "11:00-11:30",
  ]);
});

test("[DA-BR-05] giờ nghỉ chiếm hết ca, hoặc mọi đoạn còn lại ngắn hơn một lượt ⇒ không có khung nào", () => {
  assert.deepEqual(plan([{ ...MORNING, breaks: [{ startTime: "08:00", endTime: "12:00" }] }]), []);
  const short = { ...MORNING, endTime: "09:00", breaks: [{ startTime: "08:20", endTime: "08:40" }] };
  assert.deepEqual(plan([short]), []);
});

test("[DA-BR-05] ca không chia hết cho lượt khám ⇒ bỏ phần dư", () => {
  const shift = { ...MORNING, startTime: "18:00", endTime: "23:59", slotMinutes: 120 };
  assert.deepEqual(ranges(plan([shift])), ["18:00-20:00", "20:00-22:00"]);
});

test("[DA-FR-010] nhiều ca trong một ngày, mỗi ca theo độ dài lượt riêng", () => {
  const afternoon = { ...MORNING, startTime: "13:00", endTime: "14:30", slotMinutes: 45 };
  const morning = { ...MORNING, endTime: "09:00" };
  assert.deepEqual(ranges(plan([afternoon, morning])), ["08:00-08:30", "08:30-09:00", "13:00-13:45", "13:45-14:30"]);
});

test("[DA-BR-06] khoảng ngày qua năm ⇒ chỉ sinh ở đúng thứ có ca, không cần biết khoảng nghỉ", () => {
  const shift = { ...MORNING, endTime: "08:30" };
  const slots = plan([shift], "2026-12-28", "2027-01-11");
  assert.deepEqual(slots.map((slot) => slot.date), ["2026-12-28", "2027-01-04", "2027-01-11"]);
});

test("[DA-BR-08] 31 ngày với ca kín ngày và lượt 10 phút ⇒ sinh đủ, không trùng", () => {
  const shifts = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
    weekday, startTime: "00:00", endTime: "23:59", slotMinutes: 10, breaks: [],
  }));
  const slots = plan(shifts, "2027-01-01", "2027-01-31");
  assert.equal(slots.length, 31 * 143);
  assert.equal(new Set(slots.map((slot) => `${slot.date} ${slot.startTime}`)).size, slots.length);
});

test("[DA-FR-010] khoảng ngày không trùng ca nào ⇒ mảng rỗng, và dữ liệu vào không bị sửa", () => {
  const breaks = Object.freeze([
    Object.freeze({ startTime: "11:00", endTime: "11:30" }), Object.freeze({ startTime: "09:00", endTime: "09:30" }),
  ]);
  const shifts = Object.freeze([Object.freeze({ ...MORNING, breaks })]);
  assert.deepEqual(plan(shifts, "2027-01-05", "2027-01-10"), []);
  assert.equal(plan(shifts).length, 6);
});

test("[DA-FR-030] parseId chỉ nhận số nguyên dương trong giới hạn integer", () => {
  for (const [value, expected] of [[1, 1], ["12", 12], [2147483647, 2147483647]]) assert.equal(parseId(value), expected);
  for (const value of [0, -1, 1.5, "1abc", "abc", "1.0", " 1", "", 2147483648, "99999999999", NaN, null, undefined, true, [1], {}]) {
    assert.equal(parseId(value), null, String(value));
  }
});
