const { pool, query } = require("../db/pool");
const { slotStart, effectiveEnd, overlapsTimeOff, blockedByTimeOff } = require("./timeOffSql");

// Hàm nhận `client` chạy trong giao dịch của service. Hàm dùng được cả trong lẫn ngoài giao dịch
// nhận `client` ở cuối và mặc định là pool.

async function currentDate() {
  const rows = await query("select to_char(current_date, 'YYYY-MM-DD') as today");
  return rows[0].today;
}

async function findDoctor(doctorId) {
  const rows = await query(
    `select d.id, d.name, sp.name as specialization, d.room
     from doctors d join specializations sp on sp.id = d.specialization_id
     where d.id = $1`,
    [doctorId],
  );
  return rows[0] || null;
}

// ---------- Ca hằng tuần và giờ nghỉ giữa ca ----------

function shiftSelect(where) {
  return `
    select
      w.id,
      w.weekday,
      to_char(w.start_time, 'HH24:MI') as "startTime",
      to_char(w.end_time, 'HH24:MI') as "endTime",
      w.slot_minutes as "slotMinutes",
      coalesce((
        select json_agg(json_build_object(
          'startTime', to_char(b.start_time, 'HH24:MI'),
          'endTime', to_char(b.end_time, 'HH24:MI')
        ) order by b.start_time)
        from shift_breaks b where b.shift_id = w.id
      ), '[]') as breaks
    from work_shifts w
    where ${where}
    order by w.weekday, w.start_time
  `;
}

async function listShifts(doctorId, client = pool) {
  const result = await client.query(shiftSelect("w.doctor_id = $1"), [doctorId]);
  return result.rows;
}

async function findShift(client, id) {
  const result = await client.query(shiftSelect("w.id = $1"), [id]);
  return result.rows[0] || null;
}

async function findShiftOwner(client, id) {
  const result = await client.query('select doctor_id as "doctorId" from work_shifts where id = $1', [id]);
  return result.rows[0] ? result.rows[0].doctorId : null;
}

/** Ca cùng thứ, khác `exceptId`, có phần giao với khoảng giờ; chỉ chạm biên thì không tính (DA-BR-01). */
async function findOverlappingShift(client, { doctorId, weekday, startTime, endTime, exceptId = null }) {
  const result = await client.query(
    `select to_char(start_time, 'HH24:MI') as "startTime", to_char(end_time, 'HH24:MI') as "endTime"
     from work_shifts
     where doctor_id = $1 and weekday = $2 and start_time < $4::time and end_time > $3::time
       and id is distinct from $5::integer
     order by start_time limit 1`,
    [doctorId, weekday, startTime, endTime, exceptId],
  );
  return result.rows[0] || null;
}

async function insertBreaks(client, shiftId, breaks) {
  await client.query(
    `insert into shift_breaks (shift_id, start_time, end_time)
     select $1, b.start_time, b.end_time from unnest($2::time[], $3::time[]) as b(start_time, end_time)`,
    [shiftId, breaks.map((item) => item.startTime), breaks.map((item) => item.endTime)],
  );
}

async function insertShift(client, { doctorId, weekday, startTime, endTime, slotMinutes, breaks }) {
  const result = await client.query(
    `insert into work_shifts (doctor_id, weekday, start_time, end_time, slot_minutes)
     values ($1, $2, $3, $4, $5) returning id`,
    [doctorId, weekday, startTime, endTime, slotMinutes],
  );
  const { id } = result.rows[0];
  await insertBreaks(client, id, breaks);
  return id;
}

/** Thay toàn bộ ca, gồm cả danh sách giờ nghỉ (DA-R-14). */
async function replaceShift(client, id, { weekday, startTime, endTime, slotMinutes, breaks }) {
  await client.query(
    `update work_shifts set weekday = $2, start_time = $3, end_time = $4, slot_minutes = $5 where id = $1`,
    [id, weekday, startTime, endTime, slotMinutes],
  );
  await client.query("delete from shift_breaks where shift_id = $1", [id]);
  await insertBreaks(client, id, breaks);
}

async function deleteShift(client, id) {
  await client.query("delete from work_shifts where id = $1", [id]);
}

// ---------- Mở khung giờ ----------

/**
 * Phân loại rồi chèn các khung giờ dự kiến bằng một câu lệnh, nên hoặc xong cả hoặc không có gì (DA-FR-014).
 * Mỗi khung chỉ mang một kết quả; thứ tự các nhánh `case` là thứ tự ưu tiên ở DA-BR-24.
 * Trả { past, timeOff, overlap, created }. Phải đang giữ khóa bác sĩ để hai lần mở không cùng chèn (DA-FR-015).
 */
async function insertPlannedSlots(client, doctorId, slots) {
  const result = await client.query(
    `with candidate as (
       select $1::integer as doctor_id, p.date, p.start_time, p.end_time
       from unnest($2::date[], $3::time[], $4::time[]) as p(date, start_time, end_time)
     ), classified as (
       select c.*, case
         when ${slotStart("c")} <= localtimestamp then 'past'
         when ${blockedByTimeOff("c")} then 'timeOff'
         when exists (
           select 1 from slots s
           where s.doctor_id = c.doctor_id and s.date = c.date
             and ${slotStart("s")} < ${effectiveEnd("c")} and ${effectiveEnd("s")} > ${slotStart("c")}
         ) then 'overlap'
         else 'created'
       end as outcome
       from candidate c
     ), inserted as (
       insert into slots (doctor_id, date, start_time, end_time)
       select doctor_id, date, start_time, end_time from classified
       where outcome = 'created' order by date, start_time
     )
     select outcome, count(*)::int as count from classified group by outcome`,
    [doctorId, slots.map((s) => s.date), slots.map((s) => s.startTime), slots.map((s) => s.endTime)],
  );
  const counts = Object.fromEntries(result.rows.map((row) => [row.outcome, row.count]));
  return { past: 0, timeOff: 0, overlap: 0, created: 0, ...counts };
}

// ---------- Khoảng nghỉ ----------

// Nghỉ theo giờ chỉ nhận giờ kết thúc 00:01–23:59, nên kết thúc đúng 00:00 luôn là nghỉ trọn ngày (DA-R-03).
const isAllDay = "o.ends_at::time = '00:00'";

function timeOffSelect(where) {
  return `
    select
      o.id,
      to_char(o.starts_at, 'YYYY-MM-DD') as "startDate",
      to_char(o.ends_at - interval '1 microsecond', 'YYYY-MM-DD') as "endDate",
      case when ${isAllDay} then null else to_char(o.starts_at, 'HH24:MI') end as "startTime",
      case when ${isAllDay} then null else to_char(o.ends_at, 'HH24:MI') end as "endTime",
      ${isAllDay} as "allDay",
      o.reason,
      o.status,
      (o.status = 'active' and o.ends_at > localtimestamp) as "canCancel",
      json_build_object('name', declarer.name, 'role', declarer.role) as "declaredBy",
      o.created_at as "declaredAt",
      case when canceller.id is null then null
        else json_build_object('name', canceller.name, 'role', canceller.role) end as "cancelledBy",
      o.cancelled_at as "cancelledAt"
    from time_off o
    join users declarer on declarer.id = o.created_by
    left join users canceller on canceller.id = o.cancelled_by
    where ${where}
    order by o.starts_at, o.id
  `;
}

/** Khoảng còn hiệu lực chưa kết thúc hoặc kết thúc sau `from`; khoảng đã hủy thì phải có phần chung với from–to. */
async function listTimeOff(doctorId, { from, to }) {
  return query(
    timeOffSelect(`o.doctor_id = $1 and case o.status
      when 'active' then o.ends_at > least($2::date::timestamp, localtimestamp)
      else o.ends_at > $2::date and o.starts_at < $3::date + 1 end`),
    [doctorId, from, to],
  );
}

async function findTimeOff(id, client = pool) {
  const result = await client.query(timeOffSelect("o.id = $1"), [id]);
  return result.rows[0] || null;
}

async function findTimeOffOwner(id) {
  const rows = await query('select doctor_id as "doctorId" from time_off where id = $1', [id]);
  return rows[0] ? rows[0].doctorId : null;
}

/** Bỏ trống hai giờ nghĩa là nghỉ trọn ngày. Trả mã mới, hoặc null khi khoảng nghỉ đã trôi qua hoàn toàn. */
async function insertTimeOff(client, { doctorId, startDate, endDate, startTime, endTime, reason, createdBy }) {
  const result = await client.query(
    `with period as (
       select $2::date + coalesce($4::time, '00:00') as starts_at,
              coalesce($3::date + $5::time, ($3::date + 1)::timestamp) as ends_at
     )
     insert into time_off (doctor_id, starts_at, ends_at, reason, created_by)
     select $1, starts_at, ends_at, $6, $7 from period where ends_at > localtimestamp
     returning id`,
    [doctorId, startDate, endDate, startTime, endTime, reason, createdBy],
  );
  return result.rows[0] ? result.rows[0].id : null;
}

/** Một câu cập nhật có điều kiện, nên người hủy luôn là người của lần hủy thành công (DA-BR-22). */
async function cancelTimeOff({ id, doctorId, cancelledBy }) {
  const rows = await query(
    `update time_off set status = 'cancelled', cancelled_by = $3, cancelled_at = now()
     where id = $1 and doctor_id = $2 and status = 'active' and ends_at > localtimestamp
     returning id`,
    [id, doctorId, cancelledBy],
  );
  return rows.length > 0;
}

// ---------- Lịch hẹn trong khoảng nghỉ và tình trạng khung giờ ----------

function activeAppointmentSelect(where) {
  return `
    select
      a.id as "appointmentId",
      a.status,
      p.name as "patientName",
      p.phone as "patientPhone",
      to_char(s.date, 'YYYY-MM-DD') as date,
      to_char(s.start_time, 'HH24:MI') as "startTime",
      to_char(s.end_time, 'HH24:MI') as "endTime"
    from appointments a
    join patients p on p.id = a.patient_id
    join slots s on s.id = a.slot_id
    where a.status in ('booked', 'confirmed') and ${where}
    order by s.date, s.start_time, a.id
  `;
}

/** Lịch hẹn đang hoạt động nằm trong đúng khoảng nghỉ này, kể cả ngày đã qua (DA-FR-019). */
async function listAppointmentsInTimeOff(client, timeOffId) {
  const isInside = `exists (select 1 from time_off o where o.id = $1 and ${overlapsTimeOff("s")})`;
  const result = await client.query(activeAppointmentSelect(isInside), [timeOffId]);
  return result.rows;
}

/** Lịch hẹn cần xử lý: từ hôm nay trở đi, trong khoảng nghỉ còn hiệu lực bất kỳ của bác sĩ (DA-BR-25). */
async function listAffectedAppointments(doctorId) {
  return query(
    activeAppointmentSelect(`s.doctor_id = $1 and s.date >= current_date and ${blockedByTimeOff("s")}`),
    [doctorId],
  );
}

/** Thứ tự các nhánh `case` là thứ tự ưu tiên ở DA-BR-23. Khung hết trống mà không có lịch hẹn là do nhân viên chặn. */
async function listSlotStates(doctorId, { from, to }) {
  return query(
    `with viewed as (
       select s.*, ${blockedByTimeOff("s")} as in_time_off
       from slots s where s.doctor_id = $1 and s.date between $2::date and $3::date
     )
     select
       v.id,
       to_char(v.date, 'YYYY-MM-DD') as date,
       to_char(v.start_time, 'HH24:MI') as "startTime",
       to_char(v.end_time, 'HH24:MI') as "endTime",
       case
         when exists (
           select 1 from appointments a where a.slot_id = v.id and a.status in ('booked', 'confirmed')
         ) then 'booked'
         when v.in_time_off then 'timeOff'
         when v.status <> 'available' then 'blocked'
         else 'available'
       end as state,
       v.in_time_off as "inTimeOff"
     from viewed v
     order by v.date, v.start_time, v.id`,
    [doctorId, from, to],
  );
}

module.exports = {
  currentDate,
  findDoctor,
  listShifts,
  findShift,
  findShiftOwner,
  findOverlappingShift,
  insertShift,
  replaceShift,
  deleteShift,
  insertPlannedSlots,
  listTimeOff,
  findTimeOff,
  findTimeOffOwner,
  insertTimeOff,
  cancelTimeOff,
  listAppointmentsInTimeOff,
  listAffectedAppointments,
  listSlotStates,
};
