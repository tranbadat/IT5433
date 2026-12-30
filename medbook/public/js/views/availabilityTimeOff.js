import { el, escapeHtml, roleLabel, toast } from "../api.js";
import { dayLabel, empty, onClick } from "../ui.js";
import {
  fullDate,
  onSubmit,
  renderAppointments,
  sendChange,
  sendRowChange,
  timeRange,
} from "./availabilityContext.js";

/* Khối "Khoảng nghỉ" (DA-US-3). */

/* ─────────────────────────────  Form khai nghỉ  ───────────────────────────── */

/** Khoảng nghỉ có danh sách lịch hẹn bị ảnh hưởng đang hiện dưới form; null khi không hiện gì. */
let shownTimeOffId = null;
/** Tăng khi form chuyển sang bác sĩ khác, để kết quả về muộn không hiện nhầm chỗ. */
let formTurn = 0;

const isByHours = () => el("timeOffForm").elements.timeOffKind.value === "hours";

/** Ô của kiểu nghỉ không chọn bị ẩn và tắt, để ngày nhập dở trong đó không chặn việc gửi form. */
function syncKind() {
  const byHours = isByHours();
  [
    ["timeOffDays", !byHours],
    ["timeOffHours", byHours],
  ].forEach(([id, isActive]) => {
    el(id).classList.toggle("hidden", !isActive);
    el(id).querySelectorAll("input").forEach((input) => {
      input.disabled = !isActive;
    });
  });
}

function readForm() {
  const reason = el("timeOffReason").value.trim();
  const period = isByHours()
    ? {
        startDate: el("timeOffDate").value,
        startTime: el("timeOffFrom").value,
        endTime: el("timeOffTo").value,
      }
    : {
        startDate: el("timeOffStart").value,
        // Để trống ngày cuối nghĩa là nghỉ một ngày.
        ...(el("timeOffEnd").value ? { endDate: el("timeOffEnd").value } : {}),
      };
  return { ...period, ...(reason ? { reason } : {}) };
}

function showAffected(timeOffId, appointments) {
  shownTimeOffId = timeOffId;
  const box = el("timeOffAffected");
  box.innerHTML = appointments.length
    ? `<p><b>${appointments.length} lịch hẹn nằm trong khoảng nghỉ vừa khai.</b>
         Lịch hẹn vẫn giữ nguyên; nhân viên liên hệ bệnh nhân để xử lý.</p>
       <div class="affected-list"></div>`
    : "<p>Không có lịch hẹn nào trong khoảng nghỉ vừa khai.</p>";
  box.classList.remove("hidden");
  if (appointments.length) renderAppointments(box.querySelector(".affected-list"), appointments, "");
}

function hideAffected() {
  shownTimeOffId = null;
  el("timeOffAffected").innerHTML = "";
  el("timeOffAffected").classList.add("hidden");
}

async function declareTimeOff() {
  const turn = formTurn;
  const reason = el("timeOffReason").value;
  hideAffected();
  const { timeOff, affectedAppointments } = await sendChange("POST", "/time-off", readForm());
  toast("Đã khai khoảng nghỉ");
  if (turn !== formTurn) return;
  // Lý do cho lần khai sau, nhập trong lúc chờ, thì giữ lại.
  if (el("timeOffReason").value === reason) el("timeOffReason").value = "";
  showAffected(timeOff.id, affectedAppointments);
}

async function cancelTimeOff(button) {
  const id = Number(button.dataset.cancelTimeOff);
  await sendRowChange(button, "timeOffHeading", "POST", `/time-off/${id}/cancel`);
  // Chỉ ẩn khi danh sách đang hiện thuộc chính khoảng nghỉ vừa hủy, không phải của lần khai khác.
  if (id === shownTimeOffId) hideAffected();
  toast("Đã hủy khoảng nghỉ");
}

export function resetTimeOff() {
  formTurn += 1;
  el("timeOffForm").reset();
  syncKind();
  hideAffected();
}

export function prepareTimeOff({ from }) {
  ["timeOffStart", "timeOffDate"].forEach((id) => {
    if (!el(id).value) el(id).value = from;
  });
}

/* ─────────────────────────────  Danh sách khoảng nghỉ  ───────────────────────────── */

/** Thời điểm ISO ⇒ "10:15 30/12/2026" theo giờ máy người dùng. */
function moment(iso) {
  const at = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(at.getHours())}:${pad(at.getMinutes())} ${pad(at.getDate())}/${pad(at.getMonth() + 1)}/${at.getFullYear()}`;
}

function periodText(item) {
  if (item.startDate !== item.endDate) {
    return `Trọn ngày · ${fullDate(item.startDate)} đến ${fullDate(item.endDate)}`;
  }
  return `${item.allDay ? "Trọn ngày" : timeRange(item)} · ${dayLabel(item.startDate)}`;
}

function byWhom(action, person, at) {
  return person ? `${action} bởi ${person.name} (${roleLabel(person.role)}) lúc ${moment(at)}` : "";
}

function statusChip(item) {
  if (item.status === "cancelled") return '<span class="chip chip--off">Đã hủy</span>';
  if (item.canCancel === false) return '<span class="chip chip--busy">Đã kết thúc</span>';
  return '<span class="chip chip--pending">Còn hiệu lực</span>';
}

/** Lớp của chấm trên trục, đi cùng nhãn tình trạng. */
function dotClass(item) {
  if (item.status === "cancelled") return "is-cancelled";
  return item.canCancel === false ? "is-taken" : "is-pending";
}

function timeOffRow(item, canEdit) {
  // Bản rút gọn của đồng nghiệp không có lý do, người khai, người hủy nên các dòng này tự vắng mặt.
  const details = [
    item.reason ? `Lý do: ${item.reason}` : "",
    byWhom("Khai", item.declaredBy, item.declaredAt),
    byWhom("Hủy", item.cancelledBy, item.cancelledAt),
  ].filter(Boolean);
  const [, startMonth, startDay] = item.startDate.split("-");
  const [, endMonth, endDay] = item.endDate.split("-");
  const period = periodText(item);

  return `
    <li class="rail-row ${dotClass(item)}">
      <span class="rail-time">
        <b>${escapeHtml(`${startDay}/${startMonth}`)}</b>
        ${item.startDate === item.endDate ? "" : `<i>${escapeHtml(`${endDay}/${endMonth}`)}</i>`}
      </span>
      <span class="rail-card rail-card--stack">
        <span class="rail-main">
          <span class="rail-title rail-title--wrap">${escapeHtml(period)}</span>
          ${details.map((text) => `<span class="rail-meta rail-meta--wrap">${escapeHtml(text)}</span>`).join("")}
        </span>
        <span class="rail-actions">
          ${statusChip(item)}
          ${
            canEdit && item.canCancel
              ? `<button type="button" class="btn btn--danger btn--sm" data-cancel-time-off="${escapeHtml(item.id)}" aria-label="Hủy khoảng nghỉ ${escapeHtml(period)}">Hủy khoảng nghỉ</button>`
              : ""
          }
        </span>
      </span>
    </li>`;
}

export function renderTimeOff({ timeOff, canEdit }) {
  const list = el("timeOffList");
  list.innerHTML = timeOff.length
    ? `<ol class="rail">${timeOff.map((item) => timeOffRow(item, canEdit)).join("")}</ol>`
    : empty("Không có khoảng nghỉ nào.");
  onClick(list, "[data-cancel-time-off]", cancelTimeOff);
}

export function bindTimeOff() {
  el("timeOffForm").addEventListener("change", (event) => {
    if (event.target.name === "timeOffKind") syncKind();
  });
  onSubmit(el("timeOffForm"), declareTimeOff);
}
