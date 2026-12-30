import { el, escapeHtml, toast } from "../api.js";
import { empty, onClick } from "../ui.js";
import { onSubmit, sendChange, sendRowChange, timeRange } from "./availabilityContext.js";

/* Khối "Ca hằng tuần" (DA-US-1). */

/** Thứ theo chuẩn ISO: 1 = thứ Hai … 7 = Chủ nhật. */
const WEEKDAYS = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ nhật"];
const NEW_SHIFT = { weekday: 1, startTime: "08:00", endTime: "12:00", slotMinutes: 30, breaks: [] };

/** Mã ca đang sửa; null khi form đang ở chế độ thêm ca. */
let editingId = null;
/** Tăng mỗi khi form chuyển sang ca khác hay bác sĩ khác, để lần lưu cũ về muộn không đụng vào form mới. */
let formTurn = 0;

const weekdayName = (weekday) => WEEKDAYS[weekday - 1];

/* ─────────────────────────────  Giờ nghỉ giữa ca  ───────────────────────────── */

function addBreakRow({ startTime = "", endTime = "" } = {}) {
  const row = document.createElement("div");
  row.className = "break-row";
  row.innerHTML = `
    <label class="field">
      <span class="field-label">Nghỉ từ</span>
      <input type="time" data-break-start value="${escapeHtml(startTime)}" />
    </label>
    <label class="field">
      <span class="field-label">Nghỉ đến</span>
      <input type="time" data-break-end value="${escapeHtml(endTime)}" />
    </label>
    <button type="button" class="btn btn--quiet btn--sm">Xóa giờ nghỉ</button>
  `;
  row.querySelector("button").addEventListener("click", () => {
    row.remove();
    el("addBreak").focus();
  });
  el("shiftBreaks").append(row);
  return row;
}

function readBreaks() {
  return [...el("shiftBreaks").children].map((row) => ({
    startTime: row.querySelector("[data-break-start]").value,
    endTime: row.querySelector("[data-break-end]").value,
  }));
}

/* ─────────────────────────────  Form thêm, sửa ca  ───────────────────────────── */

function fillForm(shift) {
  el("shiftWeekday").value = String(shift.weekday);
  el("shiftStart").value = shift.startTime;
  el("shiftEnd").value = shift.endTime;
  el("shiftMinutes").value = String(shift.slotMinutes);
  el("shiftBreaks").innerHTML = "";
  shift.breaks.forEach(addBreakRow);
}

function setMode(shift) {
  const isEditing = Boolean(shift);
  editingId = isEditing ? shift.id : null;
  formTurn += 1;
  el("shiftSubmit").textContent = isEditing ? "Lưu ca" : "Thêm ca";
  el("shiftCancelEdit").classList.toggle("hidden", !isEditing);
  el("shiftFormTitle").classList.toggle("hidden", !isEditing);
  el("shiftFormTitle").textContent = isEditing
    ? `Đang sửa ca ${weekdayName(shift.weekday)} ${timeRange(shift)}`
    : "";
}

export function resetShiftForm() {
  fillForm(NEW_SHIFT);
  setMode(null);
}

function startEdit(shift) {
  fillForm(shift);
  setMode(shift);
  el("shiftForm").scrollIntoView({ block: "nearest" });
  el("shiftWeekday").focus();
}

function readForm() {
  const minutes = el("shiftMinutes").value;
  return {
    weekday: Number(el("shiftWeekday").value),
    startTime: el("shiftStart").value,
    endTime: el("shiftEnd").value,
    // Để trống thì máy chủ dùng độ dài mặc định 30 phút.
    ...(minutes === "" ? {} : { slotMinutes: Number(minutes) }),
    breaks: readBreaks(),
  };
}

async function saveShift() {
  const payload = readForm();
  if (!editingId) {
    await sendChange("POST", "/shifts", payload);
    // Giữ nội dung form: các ngày trong tuần thường có ca giống nhau, chỉ cần đổi thứ.
    toast("Đã thêm ca làm việc");
    return;
  }

  const turn = formTurn;
  try {
    await sendChange("PUT", `/shifts/${editingId}`, payload);
  } catch (error) {
    // Ca đã bị người khác xóa: về chế độ thêm và giữ nội dung, để thêm lại được nếu vẫn cần.
    if (error.status === 404 && turn === formTurn) setMode(null);
    throw error;
  }
  // Giữ form nếu trong lúc chờ người dùng đã mở ca khác hoặc nhập thêm vào chính ca này.
  if (turn === formTurn && JSON.stringify(readForm()) === JSON.stringify(payload)) resetShiftForm();
  toast("Đã lưu ca làm việc");
}

async function deleteShift(button) {
  const id = Number(button.dataset.deleteShift);
  await sendRowChange(button, "shiftsHeading", "DELETE", `/shifts/${id}`);
  if (editingId === id) resetShiftForm();
  toast("Đã xóa ca làm việc");
}

/* ─────────────────────────────  Danh sách ca  ───────────────────────────── */

function shiftActions(shift) {
  const name = escapeHtml(`${weekdayName(shift.weekday)} ${timeRange(shift)}`);
  return `
    <span class="rail-actions">
      <button type="button" class="btn btn--quiet btn--sm" data-edit-shift="${escapeHtml(shift.id)}" aria-label="Sửa ca ${name}">Sửa ca</button>
      <button type="button" class="btn btn--danger btn--sm" data-delete-shift="${escapeHtml(shift.id)}" aria-label="Xóa ca ${name}">Xóa ca</button>
    </span>`;
}

function shiftRow(shift, canEdit) {
  const breaks = shift.breaks.length
    ? `Nghỉ ${shift.breaks.map(timeRange).join(", ")}`
    : "Không có giờ nghỉ giữa ca";
  return `
    <li class="rail-row is-done">
      <span class="rail-time"><b>${escapeHtml(shift.startTime)}</b><i>${escapeHtml(shift.endTime)}</i></span>
      <span class="rail-card rail-card--stack">
        <span class="rail-main">
          <span class="rail-title">Lượt khám ${escapeHtml(shift.slotMinutes)} phút</span>
          <span class="rail-meta rail-meta--wrap">${escapeHtml(breaks)}</span>
        </span>
        ${canEdit ? shiftActions(shift) : ""}
      </span>
    </li>`;
}

export function renderShifts({ shifts, canEdit }) {
  const list = el("shiftList");
  const days = WEEKDAYS.map((name, index) => ({
    name,
    items: shifts.filter((shift) => shift.weekday === index + 1),
  })).filter((day) => day.items.length);

  list.innerHTML = days.length
    ? days
        .map(
          (day) => `
        <p class="rail-day">${day.name}</p>
        <ol class="rail">${day.items.map((shift) => shiftRow(shift, canEdit)).join("")}</ol>`,
        )
        .join("")
    : empty(canEdit ? "Chưa có ca làm việc nào. Thêm ca đầu tiên ở trên." : "Chưa có ca làm việc nào.");

  onClick(list, "[data-edit-shift]", (button) =>
    startEdit(shifts.find((shift) => shift.id === Number(button.dataset.editShift))),
  );
  onClick(list, "[data-delete-shift]", deleteShift);
}

export function bindShifts() {
  el("shiftWeekday").innerHTML = WEEKDAYS.map(
    (name, index) => `<option value="${index + 1}">${name}</option>`,
  ).join("");
  el("addBreak").addEventListener("click", () => addBreakRow().querySelector("input").focus());
  el("shiftCancelEdit").addEventListener("click", () => {
    resetShiftForm();
    el("shiftWeekday").focus();
  });
  onSubmit(el("shiftForm"), saveShift);
}
