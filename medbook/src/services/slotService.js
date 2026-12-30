const { withTransaction } = require("../db/pool");
const doctorRepository = require("../repositories/doctorRepository");
const offerRepository = require("../repositories/offerRepository");
const slotRepository = require("../repositories/slotRepository");
const appointmentRepository = require("../repositories/appointmentRepository");
const { toInt, required } = require("../utils/validate");
const { httpError } = require("../errors");

const DOCTOR_IS_OFF = "Bác sĩ nghỉ trong khoảng giờ này";

function normalizeStatus(status) {
  if (!status) return undefined;
  if (!["available", "booked"].includes(status)) {
    throw httpError(400, "Trạng thái slot không hợp lệ");
  }
  return status;
}

async function listManageableSlots({ date }) {
  return slotRepository.listAllUpcoming({ date });
}

// Hai hàm dưới ghi trước rồi mới kiểm khoảng nghỉ, bị khóa thì rollback (DA-R-11): dùng lại đúng một biểu thức,
// tự xét theo giờ sau khi sửa, và để mọi lỗi cũ xuất hiện trước. Vì vậy không tìm thấy bác sĩ hay khung giờ
// lúc khóa thì chưa báo gì, để câu lệnh ghi sinh đúng lỗi cũ.

async function createSlot({ doctorId, date, startTime, endTime }) {
  const slot = {
    doctorId: toInt(required(doctorId, "doctorId")),
    date: required(date, "date"),
    startTime: required(startTime, "startTime"),
    endTime: required(endTime, "endTime"),
    status: "available",
  };

  const slotId = await withTransaction(async (client) => {
    await doctorRepository.lockForSchedule(client, slot.doctorId);
    const id = await slotRepository.createSlot(client, slot);
    if (await slotRepository.isBlockedByTimeOff(client, id)) throw httpError(409, DOCTOR_IS_OFF);
    return id;
  });
  return slotRepository.findDetailedById(slotId);
}

async function updateSlot({ id, startTime, endTime, status }) {
  const slotId = toInt(id);
  const normalizedStatus = normalizeStatus(status);
  const isReopening = normalizedStatus === "available";

  await withTransaction(async (client) => {
    const doctor = await doctorRepository.lockBySlot(client, slotId, { exclusive: true });
    await slotRepository.findForUpdate(client, slotId);

    // Mở lại slot đang có lịch hẹn sẽ khiến slots.status lệch với appointments,
    // và người đặt tiếp theo va vào unique index rồi nhận lỗi 500 khó hiểu.
    if (isReopening && (await appointmentRepository.countActiveBySlot(client, slotId)) > 0) {
      throw httpError(409, "Không thể mở lại khung giờ đang có lịch hẹn");
    }

    const changes = { id: slotId, startTime, endTime, status: normalizedStatus };
    if (!(await slotRepository.updateSlot(client, changes))) throw httpError(404, "Không tìm thấy khung giờ");

    if (!(await slotRepository.isBlockedByTimeOff(client, slotId))) return;
    if (isReopening) throw httpError(409, DOCTOR_IS_OFF);
    // Chỉ sửa giờ mà khung rơi vào khoảng nghỉ: vẫn nhận, nhưng lời mời đang chờ phải đóng ngay (DA-BR-14).
    await offerRepository.supersedeBlockedByTimeOff(client, doctor.id);
  });
  return slotRepository.findDetailedById(slotId);
}

module.exports = { listManageableSlots, createSlot, updateSlot };
