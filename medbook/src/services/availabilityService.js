const { withTransaction } = require("../db/pool");
const availabilityRepository = require("../repositories/availabilityRepository");
const offerRepository = require("../repositories/offerRepository");
const doctorRepository = require("../repositories/doctorRepository");
const { parseId } = require("../utils/validate");
const { parseTime, parseDate, addDays, daysBetween, isoWeekday, toMinutes, planSlots } = require("../utils/schedule");
const { httpError } = require("../errors");

const DEFAULT_SLOT_MINUTES = 30;
const MIN_SLOT_MINUTES = 10;
const MAX_SLOT_MINUTES = 120;
const DAYS_PER_WEEK = 7;
const MAX_PERIOD_DAYS = 31;
const MAX_REASON_LENGTH = 200;

const isMissing = (value) => value === undefined || value === null || value === "";
const formatRange = ({ startTime, endTime }) => `${startTime}–${endTime}`;

// ---------- Quyền trên lịch của bác sĩ ----------

/**
 * Nơi duy nhất quyết định người gọi được THAY ĐỔI lịch của ai (DA-BR-16). Trả null khi mã bác sĩ
 * không phải số nguyên dương; bước khóa bác sĩ sau đó sẽ báo không tìm thấy.
 */
function resolveEditableDoctorId({ user, doctorId }) {
  if (user.role === "doctor") {
    if (!isMissing(doctorId) && parseId(doctorId) !== user.doctorId) throw httpError(403, "Không đủ quyền");
    return user.doctorId;
  }
  if (user.role !== "staff") throw httpError(403, "Không đủ quyền");
  // Không tự chọn bác sĩ thay nhân viên (DA-FR-031).
  if (isMissing(doctorId)) throw httpError(400, "Thiếu bác sĩ");
  return parseId(doctorId);
}

/** Mục đã có mã phải thuộc bác sĩ đang xét. Bác sĩ đụng mục của người khác ⇒ 403; nhân viên nêu nhầm bác sĩ ⇒ 404. */
function assertOwned({ user, doctorId, ownerId, notFoundMessage }) {
  if (ownerId === doctorId && ownerId !== null) return;
  if (ownerId !== null && user.role === "doctor") throw httpError(403, "Không đủ quyền");
  throw httpError(404, notFoundMessage);
}

/** Khóa độc quyền bác sĩ, luôn là khóa đầu tiên của giao dịch (DA-R-04). */
async function lockDoctor(client, doctorId) {
  const doctor = await doctorRepository.lockForSchedule(client, doctorId);
  if (!doctor) throw httpError(404, "Không tìm thấy bác sĩ");
}

// ---------- Kiểm dữ liệu ----------

function assertTimeFormat(...times) {
  if (!times.every(parseTime)) throw httpError(400, "Giờ không hợp lệ, dùng dạng HH:MM");
}

function assertTimeOrder({ startTime, endTime }) {
  if (endTime <= startTime) throw httpError(400, "Giờ kết thúc phải sau giờ bắt đầu");
}

function validateTimeRange({ startTime, endTime }) {
  assertTimeFormat(startTime, endTime);
  assertTimeOrder({ startTime, endTime });
  return { startTime, endTime };
}

function assertDateFormat(...dates) {
  if (!dates.every(parseDate)) throw httpError(400, "Ngày không hợp lệ, dùng dạng YYYY-MM-DD");
}

function assertDateOrder(from, to) {
  if (daysBetween(from, to) < 0) throw httpError(400, "Ngày cuối không được trước ngày đầu");
}

function validatePeriod({ from, to }) {
  assertDateFormat(from, to);
  assertDateOrder(from, to);
  if (daysBetween(from, to) + 1 > MAX_PERIOD_DAYS) throw httpError(400, `Khoảng ngày tối đa ${MAX_PERIOD_DAYS} ngày`);
  return { from, to };
}

function validateSlotMinutes(value, shift) {
  const slotMinutes = isMissing(value) ? DEFAULT_SLOT_MINUTES : parseId(value);
  const longest = Math.min(MAX_SLOT_MINUTES, toMinutes(shift.endTime) - toMinutes(shift.startTime));
  if (slotMinutes === null || slotMinutes < MIN_SLOT_MINUTES || slotMinutes > longest) {
    throw httpError(
      400,
      `Độ dài lượt khám phải là số nguyên từ ${MIN_SLOT_MINUTES} đến ${MAX_SLOT_MINUTES} phút và không dài hơn ca`,
    );
  }
  return slotMinutes;
}

function validateBreaks(breaks, shift) {
  if (!Array.isArray(breaks) || breaks.some((item) => item === null || typeof item !== "object")) {
    throw httpError(400, "Danh sách giờ nghỉ không hợp lệ");
  }
  const sorted = breaks.map(validateTimeRange).sort((a, b) => a.startTime.localeCompare(b.startTime));
  for (const [index, item] of sorted.entries()) {
    if (item.startTime < shift.startTime || item.endTime > shift.endTime) {
      throw httpError(400, `Giờ nghỉ ${formatRange(item)} nằm ngoài ca ${formatRange(shift)}`);
    }
    // Đã sắp theo giờ bắt đầu nên có chồng giờ thì chắc chắn có một cặp đứng cạnh nhau chồng giờ.
    const previous = sorted[index - 1];
    if (previous && item.startTime < previous.endTime) {
      throw httpError(400, `Giờ nghỉ ${formatRange(item)} chồng với giờ nghỉ ${formatRange(previous)}`);
    }
  }
  return sorted;
}

function validateShift({ weekday, startTime, endTime, slotMinutes, breaks = [] }) {
  const day = parseId(weekday);
  if (day === null || day > DAYS_PER_WEEK) throw httpError(400, "Thứ trong tuần không hợp lệ");
  const range = validateTimeRange({ startTime, endTime });
  return {
    weekday: day,
    ...range,
    slotMinutes: validateSlotMinutes(slotMinutes, range),
    breaks: validateBreaks(breaks, range),
  };
}

function validateReason(reason) {
  if (isMissing(reason)) return null;
  // PostgreSQL không lưu được ký tự NUL trong kiểu chữ.
  if (typeof reason !== "string" || reason.includes("\0")) throw httpError(400, "Lý do không hợp lệ");
  const text = reason.trim();
  // Đếm theo ký tự như varchar của PostgreSQL, không theo đơn vị UTF-16 của .length.
  if ([...text].length > MAX_REASON_LENGTH) throw httpError(400, `Lý do tối đa ${MAX_REASON_LENGTH} ký tự`);
  return text || null;
}

/** Có một trong hai giờ thì là nghỉ theo giờ trong một ngày; không có giờ nào là nghỉ trọn ngày. */
function validateTimeOff(input) {
  const { startDate } = input;
  const endDate = isMissing(input.endDate) ? startDate : input.endDate;
  const isAllDay = isMissing(input.startTime) && isMissing(input.endTime);
  const range = isAllDay ? { startTime: null, endTime: null } : { startTime: input.startTime, endTime: input.endTime };

  assertDateFormat(startDate, endDate);
  if (!isAllDay) assertTimeFormat(range.startTime, range.endTime);
  assertDateOrder(startDate, endDate);
  if (!isAllDay) {
    assertTimeOrder(range);
    if (endDate !== startDate) throw httpError(400, "Nghỉ theo giờ chỉ áp dụng trong một ngày");
  }
  return { startDate, endDate, ...range, reason: validateReason(input.reason) };
}

// ---------- Ca hằng tuần ----------

async function assertOwnShift(client, { user, doctorId, id }) {
  const ownerId = await availabilityRepository.findShiftOwner(client, id);
  assertOwned({ user, doctorId, ownerId, notFoundMessage: "Không tìm thấy ca làm việc" });
}

async function writeShift(client, { user, doctorId, shiftId, shift }) {
  await lockDoctor(client, doctorId);
  const isNew = shiftId === undefined;
  const existingId = isNew ? null : parseId(shiftId);
  if (!isNew) await assertOwnShift(client, { user, doctorId, id: existingId });

  const clash = await availabilityRepository.findOverlappingShift(client, {
    ...shift, doctorId, exceptId: existingId,
  });
  if (clash) throw httpError(409, `Ca bị chồng giờ với ca ${formatRange(clash)} cùng thứ`);

  if (!isNew) await availabilityRepository.replaceShift(client, existingId, shift);
  const id = isNew ? await availabilityRepository.insertShift(client, { ...shift, doctorId }) : existingId;
  return availabilityRepository.findShift(client, id);
}

/** Thêm ca khi không có `shiftId`, ngược lại thay toàn bộ ca đó. Không đụng tới khung giờ đã mở (DA-BR-11). */
async function saveShift({ user, shiftId, input }) {
  const doctorId = resolveEditableDoctorId({ user, doctorId: input.doctorId });
  const shift = validateShift(input);
  try {
    return await withTransaction((client) => writeShift(client, { user, doctorId, shiftId, shift }));
  } catch (error) {
    // Khóa bác sĩ đã ngăn trường hợp này; ràng buộc DB là lớp cuối nên vẫn phải báo lỗi dễ hiểu.
    if (error.constraint === "work_shifts_no_overlap") {
      throw httpError(409, "Ca bị chồng giờ với ca khác cùng thứ");
    }
    throw error;
  }
}

async function deleteShift({ user, shiftId, doctorId: requestedDoctorId }) {
  const doctorId = resolveEditableDoctorId({ user, doctorId: requestedDoctorId });
  const id = parseId(shiftId);
  await withTransaction(async (client) => {
    await lockDoctor(client, doctorId);
    await assertOwnShift(client, { user, doctorId, id });
    await availabilityRepository.deleteShift(client, id);
  });
  return { id };
}

// ---------- Mở khung giờ ----------

/** Khoảng ngày có ít nhất một ngày rơi vào thứ của một ca. */
function coversAnyShift({ from, to }, shifts) {
  const lastOffset = daysBetween(from, to);
  const firstWeekday = isoWeekday(from);
  return shifts.some(({ weekday }) => (weekday - firstWeekday + DAYS_PER_WEEK) % DAYS_PER_WEEK <= lastOffset);
}

/** Tạo khung giờ từ các ca trong khoảng ngày. Không kích hoạt danh sách chờ (DA-BR-15). */
async function openSlots({ user, input }) {
  const doctorId = resolveEditableDoctorId({ user, doctorId: input.doctorId });
  const period = validatePeriod(input);
  if (period.from < (await availabilityRepository.currentDate())) {
    throw httpError(400, "Chỉ mở được khung giờ từ hôm nay trở đi");
  }

  return withTransaction(async (client) => {
    await lockDoctor(client, doctorId);
    const shifts = await availabilityRepository.listShifts(doctorId, client);
    const planned = planSlots({ ...period, shifts });
    const { created, ...skipped } = await availabilityRepository.insertPlannedSlots(client, doctorId, planned);
    return { created, skipped, hasShift: coversAnyShift(period, shifts) };
  });
}

// ---------- Khoảng nghỉ ----------

/** Bác sĩ chỉ nhận ngày và giờ của lịch hẹn; liên hệ bệnh nhân là việc của nhân viên. */
function toAffectedAppointments(user, appointments) {
  if (user.role === "staff") return appointments;
  return appointments.map(({ date, startTime, endTime }) => ({ date, startTime, endTime }));
}

async function declareTimeOff({ user, input }) {
  const doctorId = resolveEditableDoctorId({ user, doctorId: input.doctorId });
  const period = validateTimeOff(input);
  try {
    return await withTransaction(async (client) => {
      await lockDoctor(client, doctorId);
      // Người khai luôn là tài khoản đang đăng nhập, không đọc từ body (DA-BR-22).
      const id = await availabilityRepository.insertTimeOff(client, { ...period, doctorId, createdBy: user.id });
      if (id === null) throw httpError(400, "Khoảng nghỉ đã trôi qua");
      await offerRepository.supersedeBlockedByTimeOff(client, doctorId);
      const affected = await availabilityRepository.listAppointmentsInTimeOff(client, id);
      return {
        timeOff: await availabilityRepository.findTimeOff(id, client),
        affectedAppointments: toAffectedAppointments(user, affected),
      };
    });
  } catch (error) {
    if (error.constraint === "one_active_time_off_per_period") throw httpError(409, "Khoảng nghỉ này đã được khai");
    throw error;
  }
}

/** Chọn thông báo cho lần hủy không cập nhật được dòng nào. */
async function explainCancelFailure({ user, doctorId, id }) {
  if (!(await availabilityRepository.findDoctor(doctorId))) throw httpError(404, "Không tìm thấy bác sĩ");
  const ownerId = await availabilityRepository.findTimeOffOwner(id);
  assertOwned({ user, doctorId, ownerId, notFoundMessage: "Không tìm thấy khoảng nghỉ" });
  const { status } = await availabilityRepository.findTimeOff(id);
  throw httpError(409, status === "cancelled" ? "Khoảng nghỉ đã bị hủy" : "Khoảng nghỉ đã kết thúc, không hủy được");
}

/** Không kích hoạt danh sách chờ (DA-BR-15). */
async function cancelTimeOff({ user, timeOffId, doctorId: requestedDoctorId }) {
  const doctorId = resolveEditableDoctorId({ user, doctorId: requestedDoctorId });
  const id = parseId(timeOffId);
  const isCancelled = await availabilityRepository.cancelTimeOff({ id, doctorId, cancelledBy: user.id });
  if (!isCancelled) await explainCancelFailure({ user, doctorId, id });
  return availabilityRepository.findTimeOff(id);
}

// ---------- Tổng quan ----------

async function resolvePeriod({ from, to }) {
  const start = isMissing(from) ? await availabilityRepository.currentDate() : from;
  assertDateFormat(start);
  return validatePeriod({ from: start, to: isMissing(to) ? addDays(start, DAYS_PER_WEEK - 1) : to });
}

/**
 * Chỉ dùng để XEM: bác sĩ nêu mã của người khác thì được xem bản rút gọn (DA-FR-032).
 * Endpoint ghi phải dùng resolveEditableDoctorId.
 */
function resolveViewTarget({ user, doctorId }) {
  const requestedId = parseId(doctorId);
  if (user.role === "doctor" && !isMissing(doctorId) && requestedId !== user.doctorId) {
    return { doctorId: requestedId, isColleague: true };
  }
  return { doctorId: resolveEditableDoctorId({ user, doctorId }), isColleague: false };
}

/** Dựng từ danh sách trường được phép, để trường thêm về sau không tự lọt sang đồng nghiệp (DA-BR-21). */
function toColleagueTimeOff({ id, startDate, endDate, startTime, endTime, allDay }) {
  return { id, startDate, endDate, startTime, endTime, allDay };
}

async function getOverview({ user, doctorId: requestedDoctorId, from, to }) {
  const { doctorId, isColleague } = resolveViewTarget({ user, doctorId: requestedDoctorId });
  const period = await resolvePeriod({ from, to });
  const doctor = await availabilityRepository.findDoctor(doctorId);
  if (!doctor) throw httpError(404, "Không tìm thấy bác sĩ");

  const shifts = await availabilityRepository.listShifts(doctorId);
  const timeOff = await availabilityRepository.listTimeOff(doctorId, period);
  const common = { doctor, ...period, canEdit: !isColleague, shifts };
  if (isColleague) {
    return { ...common, timeOff: timeOff.filter((item) => item.status === "active").map(toColleagueTimeOff) };
  }

  const affected = await availabilityRepository.listAffectedAppointments(doctorId);
  return {
    ...common,
    timeOff,
    slots: await availabilityRepository.listSlotStates(doctorId, period),
    affectedAppointments: toAffectedAppointments(user, affected),
  };
}

module.exports = { saveShift, deleteShift, openSlots, declareTimeOff, cancelTimeOff, getOverview };
