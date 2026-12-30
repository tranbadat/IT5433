// Tiện ích cho test của tính năng F04 (lịch làm việc và khoảng nghỉ), dựng trên harness chung.
// Hàm insert* ghi thẳng bằng SQL: dùng khi test cần dữ liệu nền mà không muốn phụ thuộc API của story khác,
// hoặc cần dữ liệu API không cho tạo (khoảng nghỉ đã qua, khung giờ hôm qua).

const { assert, api, sql, USERS } = require("./harness");

const DOCTORS = Object.freeze({ HUNG: 1, MAI: 2, QUAN: 3, TUAN: 4, HA: 5, BAO: 6 });

const DOCTOR_EMAILS = Object.freeze({
  [DOCTORS.HUNG]: "hung.bs@medbook.local",
  [DOCTORS.MAI]: "mai.bs@medbook.local",
  [DOCTORS.QUAN]: "quan.bs@medbook.local",
  [DOCTORS.TUAN]: "tuan.bs@medbook.local",
  [DOCTORS.HA]: "ha.bs@medbook.local",
  [DOCTORS.BAO]: "bao.bs@medbook.local",
});

const WEEKDAY = Object.freeze({ MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6, SUN: 7 });
const MIN_DAYS_AHEAD = 7; // khung giờ mẫu nằm trong 3 ngày tới, cách ra để không va vào
const CONCURRENT_ROUNDS = 20; // DA-SC-04
const LOCK_POLL_ATTEMPTS = 200;
const LOCK_POLL_MS = 10;

// ---- Tài khoản và ngày ----
async function doctorUserId(doctorId) {
  const rows = await sql("select id from users where email = $1", [DOCTOR_EMAILS[doctorId]]);
  assert.equal(rows.length, 1, `thiếu tài khoản bác sĩ ${DOCTOR_EMAILS[doctorId]}`);
  return rows[0].id;
}

/** Ngày gần nhất rơi vào `weekday` (1 = thứ Hai), cách hôm nay ít nhất `minDaysAhead` ngày theo giờ DB. */
async function nextWeekday(weekday, minDaysAhead = MIN_DAYS_AHEAD) {
  const rows = await sql(
    `select to_char(d, 'YYYY-MM-DD') as date
     from generate_series(current_date + $2::int, current_date + $2::int + 6, interval '1 day') d
     where extract(isodow from d) = $1`,
    [weekday, minDaysAhead],
  );
  return rows[0].date;
}

async function shiftDate(date, days) {
  const rows = await sql("select to_char($1::date + $2::int, 'YYYY-MM-DD') as date", [date, days]);
  return rows[0].date;
}

// ---- Gọi API ----
const createShift = (as, body) => api("POST", "/api/availability/shifts", { as, body });
const updateShift = (as, id, body) => api("PUT", `/api/availability/shifts/${id}`, { as, body });
const removeShift = (as, id, query = "") => api("DELETE", `/api/availability/shifts/${id}${query}`, { as });
const openSlots = (as, body) => api("POST", "/api/availability/slots", { as, body });
const declareTimeOff = (as, body) => api("POST", "/api/availability/time-off", { as, body });
const cancelTimeOff = (as, id, body = {}) =>
  api("POST", `/api/availability/time-off/${id}/cancel`, { as, body });
const getOverview = (as, params = {}) =>
  api("GET", `/api/availability?${new URLSearchParams(params)}`, { as });
const bookSlot = (as, slotId) => api("POST", "/api/appointments", { as, body: { slotId } });

async function availableSlotIds(as = USERS.AN) {
  const response = await api("GET", "/api/slots/available", { as });
  assert.equal(response.status, 200);
  return response.body.data.map((slot) => slot.id);
}

// ---- Chèn dữ liệu nền bằng SQL ----
async function insertShift({ doctorId, weekday, startTime = "08:00", endTime = "12:00", slotMinutes = 30, breaks = [] }) {
  const [shift] = await sql(
    `insert into work_shifts (doctor_id, weekday, start_time, end_time, slot_minutes)
     values ($1, $2, $3, $4, $5) returning id`,
    [doctorId, weekday, startTime, endTime, slotMinutes],
  );
  for (const item of breaks) {
    await sql("insert into shift_breaks (shift_id, start_time, end_time) values ($1, $2, $3)", [
      shift.id, item.startTime, item.endTime,
    ]);
  }
  return shift.id;
}

/** `startsAt`, `endsAt` là giờ trên lịch, ví dụ "2027-01-04 09:00". */
async function insertTimeOff({ doctorId, startsAt, endsAt, reason = null, createdBy = USERS.MAI, cancelledBy = null }) {
  const [row] = await sql(
    `insert into time_off (doctor_id, starts_at, ends_at, reason, created_by, status, cancelled_by, cancelled_at)
     values ($1, $2, $3, $4, $5, case when $6::int is null then 'active' else 'cancelled' end,
             $6::int, case when $6::int is null then null else now() end)
     returning id`,
    [doctorId, startsAt, endsAt, reason, createdBy, cancelledBy],
  );
  return row.id;
}

/** Khoảng nghỉ trọn ngày từ `date` đến hết `lastDate`. */
async function insertDayOff({ doctorId, date, lastDate = date, ...rest }) {
  const endsAt = `${await shiftDate(lastDate, 1)} 00:00`;
  return insertTimeOff({ doctorId, startsAt: `${date} 00:00`, endsAt, ...rest });
}

async function insertSlot({ doctorId, date, startTime, endTime, status = "available" }) {
  const [slot] = await sql(
    `insert into slots (doctor_id, date, start_time, end_time, status)
     values ($1, $2, $3, $4, $5) returning id`,
    [doctorId, date, startTime, endTime, status],
  );
  return slot.id;
}

/** Tạo nhiều khung giờ cùng ngày từ danh sách "HH:MM-HH:MM"; trả mã theo đúng thứ tự. */
async function insertSlots({ doctorId, date, ranges, status }) {
  const ids = [];
  for (const range of ranges) {
    const [startTime, endTime] = range.split("-");
    ids.push(await insertSlot({ doctorId, date, startTime, endTime, status }));
  }
  return ids;
}

async function insertAppointment({ slotId, patientId, status = "booked" }) {
  const [appointment] = await sql(
    "insert into appointments (patient_id, slot_id, status) values ($1, $2, $3) returning id",
    [patientId, slotId, status],
  );
  await sql("update slots set status = 'booked' where id = $1", [slotId]);
  return appointment.id;
}

async function insertWaiting({ patientId, specializationId, doctorId = null, priority = "normal" }) {
  const [entry] = await sql(
    `insert into waitlist_entries (patient_id, specialization_id, doctor_id, priority)
     values ($1, $2, $3, $4) returning id`,
    [patientId, specializationId, doctorId, priority],
  );
  return entry.id;
}

/** `expiresInMinutes` âm tạo đề xuất đã quá hạn nhưng chưa được quét. */
async function insertOffer({ slotId, waitlistEntryId, patientId, expiresInMinutes = 15 }) {
  const [offer] = await sql(
    `insert into appointment_offers (slot_id, waitlist_entry_id, patient_id, expires_at)
     values ($1, $2, $3, now() + $4 * interval '1 minute') returning id`,
    [slotId, waitlistEntryId, patientId, expiresInMinutes],
  );
  return offer.id;
}

// ---- Đọc để khẳng định ----
/** Toàn bộ dữ liệu lịch của một bác sĩ, để so "không đổi" trước và sau một yêu cầu bị từ chối. */
async function snapshotDoctor(doctorId) {
  const read = (text) => sql(text, [doctorId]);
  return {
    shifts: await read("select * from work_shifts where doctor_id = $1 order by id"),
    breaks: await read(
      `select b.* from shift_breaks b join work_shifts w on w.id = b.shift_id
       where w.doctor_id = $1 order by b.id`,
    ),
    timeOff: await read("select * from time_off where doctor_id = $1 order by id"),
    slots: await read("select * from slots where doctor_id = $1 order by id"),
    appointments: await read(
      `select a.* from appointments a join slots s on s.id = a.slot_id
       where s.doctor_id = $1 order by a.id`,
    ),
    offers: await read(
      `select o.* from appointment_offers o join slots s on s.id = o.slot_id
       where s.doctor_id = $1 order by o.id`,
    ),
  };
}

/** Khung giờ của bác sĩ trong một ngày, dạng "HH:MM-HH:MM", sắp theo giờ. */
async function slotRanges(doctorId, date) {
  const rows = await sql(
    `select to_char(start_time, 'HH24:MI') || '-' || to_char(end_time, 'HH24:MI') as range
     from slots where doctor_id = $1 and date = $2 order by start_time, id`,
    [doctorId, date],
  );
  return rows.map((row) => row.range);
}

function assertRejected(response, status, message) {
  assert.equal(response.status, status, response.text);
  assert.deepEqual(response.body, { error: message });
}

/** Gửi yêu cầu phải bị từ chối, và khẳng định dữ liệu của mọi bác sĩ liên quan không đổi. */
async function assertRejectedUnchanged(doctorIds, send, status, message) {
  const read = () => Promise.all(doctorIds.map(snapshotDoctor));
  const before = await read();
  assertRejected(await send(), status, message);
  assert.deepEqual(await read(), before);
}

/** Chờ tới khi có đúng `count` phiên đang đợi khóa, để test đồng thời không dựa vào may rủi thời gian. */
async function waitForLockWaiters(count) {
  for (let attempt = 0; attempt < LOCK_POLL_ATTEMPTS; attempt += 1) {
    const [row] = await sql(
      `select count(*)::int as waiting from pg_stat_activity
       where datname = current_database() and wait_event_type = 'Lock'`,
    );
    if (row.waiting >= count) return;
    await new Promise((resolve) => setTimeout(resolve, LOCK_POLL_MS));
  }
  assert.fail(`không thấy ${count} phiên chờ khóa`);
}

/** Chạy `count` lượt cùng lúc; `task` nhận số thứ tự lượt. */
function runConcurrently(count, task) {
  return Promise.all(Array.from({ length: count }, (_, index) => task(index)));
}

module.exports = {
  DOCTORS,
  DOCTOR_EMAILS,
  WEEKDAY,
  CONCURRENT_ROUNDS,
  doctorUserId,
  nextWeekday,
  shiftDate,
  createShift,
  updateShift,
  removeShift,
  openSlots,
  declareTimeOff,
  cancelTimeOff,
  getOverview,
  bookSlot,
  availableSlotIds,
  insertShift,
  insertTimeOff,
  insertDayOff,
  insertSlot,
  insertSlots,
  insertAppointment,
  insertWaiting,
  insertOffer,
  snapshotDoctor,
  slotRanges,
  assertRejected,
  assertRejectedUnchanged,
  waitForLockWaiters,
  runConcurrently,
};
