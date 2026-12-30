const { pool, query } = require("../db/pool");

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
};
