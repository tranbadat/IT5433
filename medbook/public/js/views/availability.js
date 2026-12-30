import { state } from "../state.js";
import { api, el, escapeHtml, toast } from "../api.js";
import { context, onSubmit } from "./availabilityContext.js";
import { bindShifts, renderShifts, resetShiftForm } from "./availabilityShifts.js";
import { bindOpenSlots, prepareOpenSlots, resetOpenSlots } from "./availabilityOpenSlots.js";
import { bindTimeOff, prepareTimeOff, renderTimeOff, resetTimeOff } from "./availabilityTimeOff.js";
import { renderAffectedAppointments, renderSlotOverview } from "./availabilityOverview.js";

/* Màn hình lịch bác sĩ, dùng chung cho bác sĩ và nhân viên (DA-R-18): chọn bác sĩ, tải một lần
   toàn bộ lịch rồi giao cho từng khối vẽ phần của mình. */

const ROLES = ["doctor", "staff"];
const LISTS = ["shiftList", "slotOverview", "timeOffList", "affectedList"];

/** Khoảng ngày đang xem; null thì để máy chủ chọn "hôm nay" theo đồng hồ của DB (DA-BR-17). */
let range = null;
/** Khoảng ngày người dùng yêu cầu gần nhất; khác `range` khi lần "Xem lịch" chưa có phản hồi. */
let requestedRange = null;
/** Tăng ở mỗi lần tải; phản hồi của lần tải cũ bị bỏ để không vẽ nhầm lịch của bác sĩ khác. */
let loadTurn = 0;

const isOwnSchedule = () => state.user.role === "doctor" && context.doctorId === state.user.doctorId;

function fillDoctorOptions(doctors) {
  const isStaff = state.user.role === "staff";
  const options = doctors.map((doctor) => {
    const suffix = doctor.id === state.user.doctorId ? " (lịch của bạn)" : "";
    return `<option value="${escapeHtml(doctor.id)}">${escapeHtml(doctor.name)} · ${escapeHtml(doctor.specialization)}${suffix}</option>`;
  });
  el("availabilityDoctor").innerHTML = [
    // Nhân viên phải tự chọn bác sĩ, hệ thống không chọn hộ (DA-FR-031).
    ...(isStaff ? ['<option value="">Chọn bác sĩ</option>'] : []),
    ...options,
  ].join("");
  el("availabilityHint").textContent = isStaff
    ? "Chọn một bác sĩ để xem và thay đổi lịch của họ."
    : "Mặc định là lịch của bạn. Chọn đồng nghiệp để xem ca và khoảng nghỉ của họ.";
}

/**
 * Bỏ mọi thứ thuộc về bác sĩ đang xem trước đó, kể cả form đang nhập dở. Danh sách được xóa hẳn chứ
 * không chỉ ẩn, để lý do nghỉ và tên bệnh nhân không nằm lại trong trang của người xem sau.
 */
function switchDoctor(doctorId) {
  context.doctorId = doctorId || null;
  loadTurn += 1;
  el("availabilityDoctor").value = context.doctorId ? String(context.doctorId) : "";
  el("availabilityBody").classList.add("hidden");
  el("availabilityWho").classList.add("hidden");
  el("availabilityRange").classList.toggle("hidden", !context.doctorId);
  LISTS.forEach((id) => {
    el(id).innerHTML = "";
  });
  resetShiftForm();
  resetOpenSlots();
  resetTimeOff();
}

/** Gọi khi đăng xuất: xóa dữ liệu và bỏ phản hồi còn đang chờ. */
export function clearAvailability() {
  switchDoctor(null);
}

/** Gọi sau mỗi lần đăng nhập: bác sĩ xem lịch của mình, nhân viên chưa chọn ai. */
export async function initAvailability() {
  range = null;
  requestedRange = null;
  switchDoctor(state.user.doctorId);
  fillDoctorOptions(await api("/api/doctors"));
  switchDoctor(state.user.doctorId);
}

/** Mục điều hướng tới khối đang ẩn thì ẩn theo. */
function syncNav() {
  el("nav").querySelectorAll("[data-scroll]").forEach((button) => {
    const target = el(button.dataset.scroll);
    button.classList.toggle("hidden", Boolean(target.closest("#availabilityBody .hidden")));
  });
}

function render(data) {
  const { doctor, canEdit } = data;
  el("availabilityFrom").value = data.from;
  el("availabilityTo").value = data.to;
  el("availabilityWhoName").textContent =
    `${doctor.name} · ${doctor.specialization} · Phòng ${doctor.room}`;
  el("availabilityReadonly").classList.toggle("hidden", canEdit);
  el("availabilityWho").classList.remove("hidden");
  el("availabilityBody").classList.remove("hidden");
  document.querySelectorAll("#availabilityBody [data-edit-only]").forEach((node) => {
    node.classList.toggle("hidden", !canEdit);
  });

  renderShifts(data);
  renderTimeOff(data);
  if (canEdit) {
    prepareOpenSlots(data);
    prepareTimeOff(data);
    renderSlotOverview(data);
    renderAffectedAppointments(data);
  }
  syncNav();
}

/**
 * Tải và vẽ lại lịch. `newRange` là khoảng ngày vừa chọn; không có thì dùng khoảng được yêu cầu gần
 * nhất, nên lần tải lại do một thay đổi khác gây ra không làm mất khoảng ngày người dùng vừa chọn.
 */
export async function loadAvailability(newRange) {
  if (!ROLES.includes(state.user?.role) || !context.doctorId) return;

  const nextRange = newRange || requestedRange;
  requestedRange = nextRange;
  loadTurn += 1;
  const turn = loadTurn;
  const params = new URLSearchParams({
    ...(isOwnSchedule() ? {} : { doctorId: context.doctorId }),
    ...(nextRange || {}),
  });
  try {
    const data = await api(`/api/availability?${params}`);
    if (turn !== loadTurn) return;
    range = nextRange;
    render(data);
  } catch (error) {
    // Đã có lần tải mới hơn, có thể của bác sĩ khác: lỗi này không còn liên quan.
    if (turn !== loadTurn) return;
    const isReloadOfNewRange = !newRange && requestedRange !== range;
    // Về khoảng đã được chấp nhận, để lần tải sau không lặp lại lỗi nhập ngày.
    requestedRange = range;
    if (!isReloadOfNewRange) throw error;
    // Lần tải lại này đã thay lần "Xem lịch" bị từ chối: báo lỗi đó, rồi vẫn cập nhật theo khoảng cũ.
    toast(error.message);
    await loadAvailability();
  }
}

export function bindAvailability(guard) {
  el("availabilityDoctor").addEventListener(
    "change",
    guard(async () => {
      switchDoctor(Number(el("availabilityDoctor").value));
      await loadAvailability();
    }),
  );
  onSubmit(el("availabilityForm"), () =>
    loadAvailability({ from: el("availabilityFrom").value, to: el("availabilityTo").value }),
  );
  bindShifts();
  bindOpenSlots();
  bindTimeOff();
}
