import { api, el, escapeHtml, toast } from "../api.js";
import { appointmentChip, renderRail } from "../ui.js";

/* Phần dùng chung của các khối trong màn hình lịch bác sĩ. */

/** Bác sĩ đang xem; null khi nhân viên chưa chọn ai. */
export const context = { doctorId: null };

/** Các mã lỗi cho biết dữ liệu trên màn hình đã cũ: mục không còn, hoặc đã bị người khác đổi. */
const STALE_STATUSES = [404, 409];

/** Nhờ main.js tải lại mọi danh sách, gồm cả màn hình cũ của nhân viên. */
export function requestReload() {
  window.dispatchEvent(new CustomEvent("medbook:reload"));
}

/**
 * Gửi một thay đổi lịch của bác sĩ đang xem rồi tải lại các danh sách.
 * Luôn nêu bác sĩ: ở query với DELETE, ở body với các phương thức khác (DA-FR-031).
 */
export async function sendChange(method, path, payload = {}) {
  const { doctorId } = context;
  const isDelete = method === "DELETE";
  try {
    const data = await api(
      `/api/availability${path}${isDelete ? `?doctorId=${encodeURIComponent(doctorId)}` : ""}`,
      { method, ...(isDelete ? {} : { body: JSON.stringify({ doctorId, ...payload }) }) },
    );
    requestReload();
    return data;
  } catch (error) {
    if (STALE_STATUSES.includes(error.status)) requestReload();
    throw error;
  }
}

/**
 * Gửi thao tác làm mất chính nút vừa bấm (xóa ca, hủy khoảng nghỉ), rồi đưa tiêu điểm về tiêu đề
 * khối. Không làm vậy thì khi danh sách vẽ lại, người dùng bàn phím bị đưa về đầu trang.
 */
export async function sendRowChange(button, headingId, method, path) {
  const isKeyboard = button.matches(":focus-visible");
  const moveFocus = () => {
    // Người dùng đã chuyển sang chỗ khác trong lúc chờ thì không giành lại tiêu điểm.
    if (![button, document.body].includes(document.activeElement)) return;
    el(headingId).focus({ preventScroll: !isKeyboard });
  };
  try {
    await sendChange(method, path);
    moveFocus();
  } catch (error) {
    if (STALE_STATUSES.includes(error.status)) moveFocus();
    throw error;
  }
}

/**
 * Gắn xử lý gửi form. Bỏ qua lần gửi thứ hai khi lần đầu chưa xong; không tắt nút gửi, vì tắt nút
 * đang giữ tiêu điểm sẽ làm người dùng bàn phím mất vị trí.
 */
export function onSubmit(form, handler) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (form.getAttribute("aria-busy") === "true") return;
    form.setAttribute("aria-busy", "true");
    try {
      await handler();
    } catch (error) {
      toast(error.message);
    } finally {
      form.removeAttribute("aria-busy");
    }
  });
}

/** "2027-01-04" ⇒ "04/01/2027". */
export function fullDate(iso) {
  return iso.split("-").reverse().join("/");
}

export function timeRange({ startTime, endTime }) {
  return `${startTime}–${endTime}`;
}

/** Bản sao sắp theo ngày rồi giờ; renderRail chỉ gộp các mục cùng ngày đứng liền nhau. */
export function sortByStart(items) {
  const key = (item) => `${item.date} ${item.startTime}`;
  return [...items].sort((a, b) => key(a).localeCompare(key(b)));
}

/**
 * Danh sách lịch hẹn nằm trong khoảng nghỉ. Nhân viên nhận thêm tên, số điện thoại và trạng thái;
 * bác sĩ chỉ nhận ngày và giờ, nên dòng của bác sĩ không có các phần đó.
 */
export function renderAppointments(node, appointments, emptyText) {
  renderRail(node, sortByStart(appointments), {
    emptyText,
    row: (item) => ({
      state: item.status === "confirmed" ? "is-done" : "is-pending",
      body: item.patientName
        ? `
          <span class="rail-main">
            <span class="rail-title">${escapeHtml(item.patientName)}</span>
            <span class="rail-meta"><span class="mono">${escapeHtml(item.patientPhone)}</span></span>
          </span>
          <span class="rail-actions">${appointmentChip(item.status)}</span>`
        : '<span class="rail-main"><span class="rail-title">Có lịch hẹn</span></span>',
    }),
  });
}
