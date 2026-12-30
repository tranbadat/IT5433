import { state } from "../state.js";
import { el } from "../api.js";
import { renderRail } from "../ui.js";
import { renderAppointments, sortByStart } from "./availabilityContext.js";

/* Khối "Tổng quan khung giờ" và "Lịch hẹn cần xử lý" (DA-US-5). */

/** Bốn tình trạng khung giờ: [lớp chip, nhãn, lớp chấm trên trục]. */
const SLOT_STATES = {
  available: ["chip--open", "Còn trống", "is-open"],
  booked: ["chip--done", "Đã có lịch hẹn", "is-done"],
  blocked: ["chip--busy", "Bị chặn", "is-taken"],
  timeOff: ["chip--pending", "Khóa do nghỉ", "is-pending"],
};

function slotRow({ state: slotState, inTimeOff }) {
  const [chipClass, label, dotClass] = SLOT_STATES[slotState];
  // Khung khóa do nghỉ hiển nhiên nằm trong khoảng nghỉ; chỉ khung có lịch hẹn cần dấu hiệu riêng.
  const mark =
    slotState === "booked" && inTimeOff
      ? '<span class="chip chip--off">Trong khoảng nghỉ</span>'
      : "";
  return {
    state: dotClass,
    body: `<span class="slot-state"><span class="chip ${chipClass}">${label}</span>${mark}</span>`,
  };
}

export function renderSlotOverview({ slots }) {
  renderRail(el("slotOverview"), sortByStart(slots), {
    emptyText: "Không có khung giờ nào trong khoảng ngày đang xem.",
    row: slotRow,
  });
}

export function renderAffectedAppointments({ affectedAppointments }) {
  el("affectedHint").textContent =
    state.user.role === "staff"
      ? "Lịch hẹn từ hôm nay nằm trong khoảng nghỉ. Liên hệ bệnh nhân, rồi xử lý ở phần Lịch hẹn."
      : "Lịch hẹn từ hôm nay nằm trong khoảng nghỉ của bạn. Nhân viên sẽ liên hệ bệnh nhân.";
  renderAppointments(el("affectedList"), affectedAppointments, "Không có lịch hẹn nào cần xử lý.");
}
