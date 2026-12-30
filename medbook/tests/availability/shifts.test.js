// F04 — DA-US-1: ca làm việc hằng tuần; kèm quyền chung và lỗi an toàn của /api/availability.

const { test, assert, useServer, api, USERS } = require("../helpers/harness");
const { DOCTORS, assertRejected, doctorUserId, snapshotDoctor } = require("../helpers/availability");

useServer();

const ENDPOINTS = [
  ["GET", "/api/availability"],
  ["POST", "/api/availability/shifts"],
  ["PUT", "/api/availability/shifts/1"],
  ["DELETE", "/api/availability/shifts/1"],
  ["POST", "/api/availability/slots"],
  ["POST", "/api/availability/time-off"],
  ["POST", "/api/availability/time-off/1/cancel"],
];
const BROKEN_JSON = '{"weekday": 1,';
const HUGE_USER_ID = "99999999999"; // vượt giới hạn integer nên PostgreSQL báo lỗi không lường trước

// ---------------------------------------------------------------- Quyền chung và lỗi an toàn (DA-R-16)

test("[DA-FR-002] [DA-FR-028] bệnh nhân gọi bất kỳ endpoint lịch nào ⇒ 403, thiếu tài khoản ⇒ 401", async () => {
  for (const [method, path] of ENDPOINTS) {
    const body = method === "GET" || method === "DELETE" ? undefined : { doctorId: DOCTORS.HUNG };
    assertRejected(await api(method, path, { as: USERS.AN, body }), 403, "Không đủ quyền");
    assertRejected(await api(method, path, { body }), 401, "Thiếu tài khoản demo");
  }
});

test("[DA-FR-030] body không phải JSON hợp lệ ⇒ 400 tiếng Việt, không lưu gì", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const before = await snapshotDoctor(DOCTORS.HUNG);

  for (const path of ["/api/availability/shifts", "/api/availability/time-off"]) {
    const response = await api("POST", path, { as: doctor, rawBody: BROKEN_JSON });
    assertRejected(response, 400, "Dữ liệu gửi lên không đọc được");
  }

  assert.deepEqual(await snapshotDoctor(DOCTORS.HUNG), before);
});

test("[DA-FR-030] đường dẫn mã hóa hỏng ⇒ 400 tiếng Việt, không lộ thông báo của Express", async () => {
  const response = await api("DELETE", "/api/availability/shifts/%E0%A4%A", { as: USERS.MAI });
  assertRejected(response, 400, "Dữ liệu gửi lên không đọc được");
});

test("[DA-FR-030] lỗi không lường trước ⇒ 500 'Lỗi máy chủ', không lộ PostgreSQL", async () => {
  const response = await api("GET", "/api/availability", { as: HUGE_USER_ID });
  assertRejected(response, 500, "Lỗi máy chủ");
});

test("[DA-FR-029] endpoint cũ giữ nguyên thông báo lỗi JSON và lỗi máy chủ như trước", async () => {
  const broken = await api("POST", "/api/slots", { as: USERS.MAI, rawBody: BROKEN_JSON });
  assert.equal(broken.status, 400);
  assert.match(broken.body.error, /JSON/);
  const unexpected = await api("GET", "/api/slots", { as: HUGE_USER_ID });
  assert.equal(unexpected.status, 500);
  assert.match(unexpected.body.error, /out of range/);
});
