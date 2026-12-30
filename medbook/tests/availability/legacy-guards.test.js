// F04 — DA-US-4: vai trò bác sĩ và khoảng nghỉ không làm sai chức năng đang có.

const {
  test, assert, useServer, api, sql, USERS, PATIENT_IDS, SLOTS, APPOINTMENTS, DEMO_PASSWORD,
} = require("../helpers/harness");
const {
  DOCTORS, DOCTOR_EMAILS, doctorUserId, insertWaiting, insertOffer, snapshotDoctor, assertRejected,
} = require("../helpers/availability");

useServer();

const FORBIDDEN = "Không đủ quyền";
const OLD_ACCOUNT_KEYS = ["email", "id", "name", "patientId", "role"];

// ---------------------------------------------------------------- Vai trò bác sĩ (DA-AC-4.8)

test("[DA-AC-4.8] [DA-BR-16] bác sĩ hủy lịch hẹn, kể cả lịch hẹn với chính mình ⇒ 403, dữ liệu không đổi", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG); // chủ khung giờ của lịch hẹn AN_BOOKED
  const before = [await snapshotDoctor(DOCTORS.HUNG), await snapshotDoctor(DOCTORS.TUAN)];

  for (const id of [APPOINTMENTS.AN_BOOKED, APPOINTMENTS.LINH_CONFIRMED]) {
    assertRejected(await api("POST", `/api/appointments/${id}/cancel`, { as: doctor, body: {} }), 403, FORBIDDEN);
  }

  assert.deepEqual([await snapshotDoctor(DOCTORS.HUNG), await snapshotDoctor(DOCTORS.TUAN)], before);
});

test("[DA-AC-4.8] [DA-BR-16] bác sĩ đặt, xác nhận lịch hẹn hay dùng chức năng của nhân viên ⇒ 403, dữ liệu không đổi", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const before = await snapshotDoctor(DOCTORS.HUNG);
  const slotBody = { doctorId: DOCTORS.HUNG, date: "2030-01-07", startTime: "08:00", endTime: "08:30" };
  const waitingBody = { patientId: PATIENT_IDS.HUY, specializationId: 1, priority: "normal" };
  const requests = [
    ["POST", "/api/appointments", { slotId: SLOTS.FREE_TOMORROW }],
    ["GET", "/api/my-appointments"],
    ["GET", "/api/appointments"],
    ["POST", `/api/appointments/${APPOINTMENTS.AN_BOOKED}/confirm`, {}],
    ["GET", "/api/slots"],
    ["POST", "/api/slots", slotBody],
    ["PUT", `/api/slots/${SLOTS.FREE_TOMORROW}`, { status: "booked" }],
    ["GET", "/api/offers"],
    ["GET", "/api/waitlist"],
    ["POST", "/api/waitlist", waitingBody],
  ];

  for (const [method, path, body] of requests) {
    const response = await api(method, path, { as: doctor, body });
    assertRejected(response, 403, FORBIDDEN);
  }

  assert.deepEqual(await snapshotDoctor(DOCTORS.HUNG), before);
  assert.deepEqual(await sql("select * from waitlist_entries"), []);
});

test("[DA-AC-4.8] [DA-BR-16] bác sĩ trả lời đề xuất hoặc rời danh sách chờ thay bệnh nhân ⇒ 403, dữ liệu không đổi", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const waitlistEntryId = await insertWaiting({ patientId: PATIENT_IDS.LINH, specializationId: 1 });
  const offerId = await insertOffer({
    slotId: SLOTS.FREE_TOMORROW, waitlistEntryId, patientId: PATIENT_IDS.LINH,
  });
  const before = await snapshotDoctor(DOCTORS.HUNG);

  assertRejected(await api("POST", `/api/offers/${offerId}/accept`, { as: doctor, body: {} }), 403, FORBIDDEN);
  assertRejected(await api("POST", `/api/offers/${offerId}/decline`, { as: doctor, body: {} }), 403, FORBIDDEN);
  assertRejected(await api("DELETE", `/api/waitlist/${waitlistEntryId}`, { as: doctor }), 403, FORBIDDEN);

  assert.deepEqual(await snapshotDoctor(DOCTORS.HUNG), before);
  assert.deepEqual(await sql("select status from waitlist_entries"), [{ status: "waiting" }]);
  for (const path of ["/api/my-offers", "/api/my-waitlist"]) {
    assert.deepEqual((await api("GET", path, { as: doctor })).body, { data: [] }, path);
  }
});

test("[DA-FR-029] bác sĩ xem danh mục và khung giờ trống ⇒ kết quả giống bệnh nhân", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  for (const path of ["/api/specializations", "/api/doctors", "/api/doctors/1/slots", "/api/slots/available"]) {
    const [asDoctor, asPatient] = [await api("GET", path, { as: doctor }), await api("GET", path, { as: USERS.AN })];
    assert.equal(asDoctor.status, 200, path);
    assert.deepEqual(asDoctor.body, asPatient.body, path);
  }
});

// ---------------------------------------------------------------- Tài khoản (DA-FR-003, DA-FR-035)

test("[DA-FR-003] đăng nhập và GET /api/me của bác sĩ có thêm đúng một khóa doctorId, không lộ mật khẩu", async () => {
  const id = await doctorUserId(DOCTORS.MAI);
  const email = DOCTOR_EMAILS[DOCTORS.MAI];
  const expected = {
    id, name: "BS. Nguyễn Thu Mai", email, role: "doctor", patientId: null, doctorId: DOCTORS.MAI,
  };

  const login = await api("POST", "/api/demo-login", { body: { email, password: DEMO_PASSWORD } });
  assert.deepEqual(login.body, { data: { user: expected } });
  assert.deepEqual((await api("GET", "/api/me", { as: id })).body, { data: expected });
});

test("[DA-FR-029] tài khoản bệnh nhân và nhân viên giữ đúng năm khóa cũ ở đăng nhập, me và demo-users", async () => {
  for (const [id, email] of [[USERS.AN, "an@medbook.local"], [USERS.MAI, "mai.staff@medbook.local"]]) {
    const login = await api("POST", "/api/demo-login", { body: { email, password: DEMO_PASSWORD } });
    const me = await api("GET", "/api/me", { as: id });
    assert.deepEqual(Object.keys(login.body.data.user).sort(), OLD_ACCOUNT_KEYS);
    assert.deepEqual(Object.keys(me.body.data).sort(), OLD_ACCOUNT_KEYS);
  }
  const list = await api("GET", "/api/demo-users");
  for (const user of list.body.data) assert.deepEqual(Object.keys(user).sort(), OLD_ACCOUNT_KEYS);
});

test("[DA-FR-003] có tài khoản bác sĩ nhưng GET /api/demo-users vẫn chỉ gồm 8 tài khoản cũ", async () => {
  assert.equal((await sql("select 1 from users where role = 'doctor'")).length, 6);

  const { body } = await api("GET", "/api/demo-users");

  assert.equal(body.data.length, 8);
  assert.deepEqual([...new Set(body.data.map((user) => user.role))].sort(), ["patient", "staff"]);
});
