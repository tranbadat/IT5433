const { query } = require("../db/pool");
const { blockedByTimeOff, bookable } = require("./timeOffSql");

function slotSelect(where = "") {
  return `
    select
      s.id,
      s.doctor_id as "doctorId",
      d.name as "doctorName",
      d.title,
      d.room,
      sp.id as "specializationId",
      sp.name as specialization,
      to_char(s.date, 'YYYY-MM-DD') as date,
      to_char(s.start_time, 'HH24:MI') as "startTime",
      to_char(s.end_time, 'HH24:MI') as "endTime",
      s.status
    from slots s
    join doctors d on d.id = s.doctor_id
    join specializations sp on sp.id = d.specialization_id
    ${where}
    order by s.date, s.start_time, d.name
  `;
}

async function listAvailable() {
  return query(slotSelect(`where ${bookable("s")}`));
}

async function listAllUpcoming({ date } = {}) {
  const params = [];
  let where = "where s.date >= current_date";
  if (date) {
    params.push(date);
    where += ` and s.date = $${params.length}`;
  }
  return query(slotSelect(where), params);
}

async function listAvailableByDoctor(doctorId, date) {
  const params = [doctorId];
  let where = `where s.doctor_id = $1 and ${bookable("s")}`;
  if (date) {
    params.push(date);
    where += ` and s.date = $${params.length}`;
  }
  return query(slotSelect(where), params);
}

/** Trả mã khung giờ; đọc chi tiết bằng findDetailedById sau khi commit. */
async function createSlot(client, { doctorId, date, startTime, endTime, status = "available" }) {
  const result = await client.query(
    `insert into slots (doctor_id, date, start_time, end_time, status)
     values ($1, $2, $3, $4, $5)
     returning id`,
    [doctorId, date, startTime, endTime, status],
  );
  return result.rows[0].id;
}

async function findDetailedById(id) {
  const rows = await query(slotSelect("where s.id = $1"), [id]);
  return rows[0] || null;
}

async function findForUpdate(client, slotId) {
  const result = await client.query(
    "select id, status from slots where id = $1 for update",
    [slotId],
  );
  return result.rows[0] || null;
}

/** Gọi SAU KHI đã khóa bác sĩ và khung giờ, thành câu lệnh riêng (DA-R-04). */
async function isBlockedByTimeOff(client, slotId) {
  const result = await client.query(
    `select ${blockedByTimeOff("s")} as blocked from slots s where s.id = $1`,
    [slotId],
  );
  return result.rows[0] ? result.rows[0].blocked : false;
}

async function updateStatus(client, slotId, status) {
  await client.query("update slots set status = $2 where id = $1", [slotId, status]);
}

/** Trả false khi không có khung giờ này. */
async function updateSlot(client, { id, startTime, endTime, status }) {
  const result = await client.query(
    `update slots
     set
       start_time = coalesce($2, start_time),
       end_time = coalesce($3, end_time),
       status = coalesce($4, status)
     where id = $1
     returning id`,
    [id, startTime || null, endTime || null, status || null],
  );
  return result.rows.length > 0;
}

module.exports = {
  slotSelect,
  listAvailable,
  listAllUpcoming,
  listAvailableByDoctor,
  createSlot,
  findDetailedById,
  findForUpdate,
  isBlockedByTimeOff,
  updateStatus,
  updateSlot,
};
