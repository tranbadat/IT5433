const { query } = require("../db/pool");
const { bookable } = require("./timeOffSql");

async function listSpecializations() {
  return query("select id, name from specializations order by name");
}

async function searchDoctors({ specializationId, q }) {
  const params = [];
  const filters = [];
  if (specializationId) {
    params.push(specializationId);
    filters.push(`d.specialization_id = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    filters.push(`d.name ilike $${params.length}`);
  }
  const where = filters.length ? `where ${filters.join(" and ")}` : "";
  return query(
    `
      select d.id, d.name, d.title, d.room, sp.id as "specializationId", sp.name as specialization,
        count(s.id) filter (where ${bookable("s")}) as "availableSlots"
      from doctors d
      join specializations sp on sp.id = d.specialization_id
      left join slots s on s.doctor_id = d.id
      ${where}
      group by d.id, sp.id
      order by sp.name, d.name
    `,
    params,
  );
}

// Dòng doctors là điểm hẹn khóa giữa "gắn bệnh nhân vào khung giờ" và "đổi lịch bác sĩ" (DA-R-04). Hai quy tắc:
//   1. Khóa bác sĩ TRƯỚC mọi dòng khác, nếu không sẽ bế tắc.
//   2. Kiểm khoảng nghỉ bằng câu lệnh RIÊNG sau câu lệnh khóa: câu lệnh đã phải chờ khóa vẫn đọc ảnh dữ liệu cũ.

/** Khóa độc quyền để đổi lịch của bác sĩ; null khi không có bác sĩ. */
async function lockForSchedule(client, doctorId) {
  const result = await client.query("select id from doctors where id = $1 for update", [doctorId]);
  return result.rows[0] || null;
}

/** Khóa bác sĩ của một khung giờ; mặc định chia sẻ để hai bệnh nhân đặt hai khung khác nhau không chờ nhau. */
async function lockBySlot(client, slotId, { exclusive = false } = {}) {
  const result = await client.query(
    `select d.id from doctors d join slots s on s.doctor_id = d.id
     where s.id = $1 for ${exclusive ? "update" : "share"} of d`,
    [slotId],
  );
  return result.rows[0] || null;
}

module.exports = { listSpecializations, searchDoctors, lockForSchedule, lockBySlot };
