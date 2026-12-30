import { api, toast } from "../api.js";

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

