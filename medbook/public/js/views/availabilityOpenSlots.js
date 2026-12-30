import { el, escapeHtml } from "../api.js";
import { context, fullDate, onSubmit, sendChange } from "./availabilityContext.js";

/* Khối "Mở khung giờ" (DA-US-2). */

/** Lý do bỏ qua, theo thứ tự xét của DA-BR-24. */
const SKIP_REASONS = [
  ["past", "đã tới hoặc đã qua giờ bắt đầu"],
  ["timeOff", "bác sĩ nghỉ"],
  ["overlap", "chồng khung giờ đã có"],
];

function showResult({ from, to }, { created, skipped, hasShift }) {
  const days = from === to ? `ngày ${fullDate(from)}` : `từ ${fullDate(from)} đến ${fullDate(to)}`;
  if (!hasShift) {
    el("openSlotsResult").innerHTML = `
      <p><b>Khoảng ngày này không có ca làm việc</b></p>
      <p>Không khung giờ nào được tạo, ${escapeHtml(days)}. Kiểm tra lại các ca hằng tuần.</p>`;
    return;
  }
  const reasons = SKIP_REASONS.filter(([key]) => skipped[key] > 0);
  el("openSlotsResult").innerHTML = `
    <p><b>Đã tạo ${escapeHtml(created)} khung giờ</b>, ${escapeHtml(days)}.</p>
    ${
      reasons.length
        ? `<ul>${reasons
            .map(([key, text]) => `<li>${escapeHtml(skipped[key])} khung bỏ qua vì ${text}</li>`)
            .join("")}</ul>`
        : "<p>Không có khung giờ nào bị bỏ qua.</p>"
    }`;
}

async function openSlots() {
  const { doctorId } = context;
  const range = { from: el("openFrom").value, to: el("openTo").value };
  // Xóa kết quả cũ trước, để lần gửi bị từ chối không nằm cạnh số liệu của lần trước.
  el("openSlotsResult").innerHTML = "";
  const result = await sendChange("POST", "/slots", range);
  if (doctorId === context.doctorId) showResult(range, result);
}

export function resetOpenSlots() {
  el("openFrom").value = "";
  el("openTo").value = "";
  el("openSlotsResult").innerHTML = "";
}

/** Gợi ý khoảng ngày ở lần vẽ đầu tiên; sau đó giữ những gì người dùng đã nhập. */
export function prepareOpenSlots({ from, to }) {
  if (el("openFrom").value || el("openTo").value) return;
  el("openFrom").value = from;
  el("openTo").value = to;
}

export function bindOpenSlots() {
  onSubmit(el("openSlotsForm"), openSlots);
}
