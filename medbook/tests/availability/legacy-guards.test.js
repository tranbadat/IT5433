// F04 — DA-US-4: vai trò bác sĩ và khoảng nghỉ không làm sai chức năng đang có.

const {
  test, assert, useServer, api, dbDate, sql, USERS, PATIENT_IDS, SLOTS, APPOINTMENTS, DEMO_PASSWORD,
} = require("../helpers/harness");
const { migrateAndSeed } = require("../../server");
const offerService = require("../../src/services/offerService");
const {
  DOCTORS, DOCTOR_EMAILS, WEEKDAY, assertRejected, assertRejectedUnchanged, availableSlotIds, bookSlot, cancelTimeOff,
  declareTimeOff, doctorUserId, getOverview, insertAppointment, insertDayOff, insertOffer, insertShift, insertSlot,
  insertTimeOff, insertWaiting, nextWeekday, snapshotDoctor,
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

// ---------------------------------------------------------------- Hủy lịch và danh sách chờ (T039)

const TIM_MACH = 1; // chuyên khoa của bác sĩ Hùng và bác sĩ Tuấn
const SLOT_TAKEN = "Khung giờ đã được đặt";
const DOCTOR_IS_OFF = "Bác sĩ nghỉ trong khoảng giờ này";
const OFFER_CLOSED = "Đề xuất đã hết hạn hoặc không còn hiệu lực";

const createSlot = (body, as = USERS.MAI) => api("POST", "/api/slots", { as, body });
const updateSlot = (id, body, as = USERS.MAI) => api("PUT", `/api/slots/${id}`, { as, body });
const cancelAppointment = (as, id) => api("POST", `/api/appointments/${id}/cancel`, { as, body: {} });
const acceptOffer = (as, id) => api("POST", `/api/offers/${id}/accept`, { as, body: {} });
const declineOffer = (as, id) => api("POST", `/api/offers/${id}/decline`, { as, body: {} });

const offersOfSlot = (slotId) =>
  sql(`select id, patient_id as "patientId", status from appointment_offers where slot_id = $1 order by id`, [slotId]);

/** Hùng nghỉ 09:00–10:00 một ngày thứ Hai sắp tới. */
async function givenHungOff() {
  const monday = await nextWeekday(WEEKDAY.MON);
  const timeOffId = await insertTimeOff({
    doctorId: DOCTORS.HUNG, startsAt: `${monday} 09:00`, endsAt: `${monday} 10:00`,
  });
  return { monday, timeOffId };
}

const slotOfHung = (date, startTime, endTime, status) =>
  insertSlot({ doctorId: DOCTORS.HUNG, date, startTime, endTime, status });

const waitingFor = (patientId, priority) => insertWaiting({ patientId, specializationId: TIM_MACH, priority });

async function pendingOffer(slotId, patientId, expiresInMinutes) {
  const waitlistEntryId = await waitingFor(patientId);
  return insertOffer({ slotId, waitlistEntryId, patientId, expiresInMinutes });
}

async function assertNotBookable(slotId) {
  assert.ok(!(await availableSlotIds()).includes(slotId), "khung giờ vẫn hiện cho bệnh nhân");
  assertRejected(await bookSlot(USERS.NHI, slotId), 409, SLOT_TAKEN);
}

test("[DA-AC-4.1] [DA-BR-13] bệnh nhân hoặc nhân viên hủy lịch hẹn trong khoảng nghỉ ⇒ 200 như cũ, khung vẫn khóa, không mời ai", async () => {
  const { monday } = await givenHungOff();
  await waitingFor(PATIENT_IDS.LINH, "urgent");
  for (const [as, startTime, endTime] of [[USERS.AN, "09:00", "09:30"], [USERS.MAI, "09:30", "10:00"]]) {
    const slotId = await slotOfHung(monday, startTime, endTime);
    const appointmentId = await insertAppointment({ slotId, patientId: PATIENT_IDS.AN });
    const list = await api("GET", `/api/appointments?date=${monday}`, { as: USERS.MAI });
    const before = list.body.data.find((item) => item.id === appointmentId);

    const cancelled = await cancelAppointment(as, appointmentId);

    assert.equal(cancelled.status, 200, cancelled.text);
    assert.deepEqual(cancelled.body, { data: { ...before, status: "cancelled" } });
    assert.deepEqual(await sql("select status from slots where id = $1", [slotId]), [{ status: "available" }]);
    await assertNotBookable(slotId);
    assert.deepEqual(await offersOfSlot(slotId), []);
  }
});

test("[DA-AC-4.2] [DA-BR-14] khai nghỉ trùm khung đang có đề xuất ⇒ đề xuất hết hiệu lực, đồng ý bị từ chối, không mời ai khác", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const monday = await nextWeekday(WEEKDAY.MON);
  const [inside, outside] = [await slotOfHung(monday, "09:00", "09:30"), await slotOfHung(monday, "10:00", "10:30")];
  const offerId = await pendingOffer(inside, PATIENT_IDS.LINH);
  const otherOfferId = await pendingOffer(outside, PATIENT_IDS.HUY);
  await waitingFor(PATIENT_IDS.NHI, "urgent");

  const response = await declareTimeOff(doctor, { startDate: monday, startTime: "09:00", endTime: "10:00" });
  assert.equal(response.status, 201, response.text);

  assert.deepEqual(await offersOfSlot(inside), [{ id: offerId, patientId: PATIENT_IDS.LINH, status: "superseded" }]);
  assertRejected(await acceptOffer(USERS.LINH, offerId), 409, OFFER_CLOSED);
  assert.deepEqual(await sql("select 1 from appointments where slot_id = $1", [inside]), []);
  assert.equal((await offersOfSlot(inside)).length, 1);
  assert.deepEqual(await offersOfSlot(outside), [{ id: otherOfferId, patientId: PATIENT_IDS.HUY, status: "pending" }]);
});

test("[DA-FR-023] [DA-BR-14] đề xuất bị khoảng nghỉ vô hiệu không tính là từ chối ⇒ về sau bệnh nhân vẫn được mời lại", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const monday = await nextWeekday(WEEKDAY.MON);
  const slotId = await slotOfHung(monday, "09:00", "09:30");
  await pendingOffer(slotId, PATIENT_IDS.LINH);
  const { timeOff } = (await declareTimeOff(doctor, { startDate: monday })).body.data;
  await cancelTimeOff(doctor, timeOff.id);
  assert.equal((await offersOfSlot(slotId)).length, 1); // hủy nghỉ không tự mời lại

  const booked = await bookSlot(USERS.AN, slotId);
  await cancelAppointment(USERS.AN, booked.body.data.id);

  const offers = await offersOfSlot(slotId);
  assert.deepEqual(offers.map((o) => [o.patientId, o.status]), [
    [PATIENT_IDS.LINH, "superseded"], [PATIENT_IDS.LINH, "pending"],
  ]);
});

test("[DA-FR-023] [DA-BR-13] từ chối đề xuất trên khung đang bị khóa ⇒ không chuyển cho người chờ kế tiếp", async () => {
  const { monday } = await givenHungOff();
  const slotId = await slotOfHung(monday, "09:00", "09:30");
  const offerId = await pendingOffer(slotId, PATIENT_IDS.LINH);
  await waitingFor(PATIENT_IDS.HUY);

  assert.equal((await declineOffer(USERS.LINH, offerId)).status, 200);

  assert.deepEqual((await offersOfSlot(slotId)).map((o) => o.status), ["declined"]);
});

test("[DA-FR-023] [DA-BR-13] đề xuất hết hạn trên khung đang bị khóa ⇒ quét xong không chuyển cho người chờ kế tiếp", async () => {
  const { monday } = await givenHungOff();
  const slotId = await slotOfHung(monday, "09:00", "09:30");
  await pendingOffer(slotId, PATIENT_IDS.LINH, -1);
  await waitingFor(PATIENT_IDS.HUY);

  assert.equal(await offerService.sweepExpiredOffers(), 1);

  assert.deepEqual((await offersOfSlot(slotId)).map((o) => o.status), ["expired"]);
});

test("[DA-FR-023] [DA-BR-14] đề xuất đã quá hạn mà chưa quét ⇒ khai nghỉ để nguyên, lần quét sau ghi là hết hạn", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const monday = await nextWeekday(WEEKDAY.MON);
  const slotId = await slotOfHung(monday, "09:00", "09:30");
  await pendingOffer(slotId, PATIENT_IDS.LINH, -1);

  await declareTimeOff(doctor, { startDate: monday });
  assert.deepEqual((await offersOfSlot(slotId)).map((o) => o.status), ["pending"]);
  await offerService.sweepExpiredOffers();

  assert.deepEqual((await offersOfSlot(slotId)).map((o) => o.status), ["expired"]);
});

test("[DA-FR-020] [DA-BR-14] đồng ý đề xuất trên khung đã bị khóa ⇒ 409 như khung đã có người đặt, đề xuất hết hiệu lực", async () => {
  const { monday } = await givenHungOff();
  const slotId = await slotOfHung(monday, "09:00", "09:30");
  const offerId = await pendingOffer(slotId, PATIENT_IDS.LINH);

  assertRejected(await acceptOffer(USERS.LINH, offerId), 409, SLOT_TAKEN);

  assert.deepEqual((await offersOfSlot(slotId)).map((o) => o.status), ["superseded"]);
  assert.deepEqual(await sql("select 1 from appointments where slot_id = $1", [slotId]), []);
  assert.deepEqual(await sql("select status from waitlist_entries"), [{ status: "waiting" }]);
});

test("[DA-AC-4.5] [DA-BR-10] khởi động lại và nạp lại dữ liệu mẫu ⇒ ca, khoảng nghỉ còn nguyên, khung mẫu vẫn bị khóa", async () => {
  const breaks = [{ startTime: "10:00", endTime: "10:15" }];
  await insertShift({ doctorId: DOCTORS.HUNG, weekday: WEEKDAY.MON, breaks });
  await insertDayOff({ doctorId: DOCTORS.HUNG, date: await dbDate(1), reason: "Hội thảo" });
  const before = await snapshotDoctor(DOCTORS.HUNG);

  await migrateAndSeed(); // đúng việc server làm khi khởi động

  const after = await snapshotDoctor(DOCTORS.HUNG);
  assert.deepEqual([after.shifts, after.breaks, after.timeOff], [before.shifts, before.breaks, before.timeOff]);
  assert.deepEqual(await sql("select status from slots where id = $1", [SLOTS.FREE_TOMORROW]), [{ status: "available" }]);
  await assertNotBookable(SLOTS.FREE_TOMORROW);
});

test("[DA-AC-4.7] bác sĩ A nghỉ 09:00–10:00 ⇒ khung 09:00–09:30 của bác sĩ B đặt được bình thường", async () => {
  const { monday } = await givenHungOff();
  const slotId = await insertSlot({ doctorId: DOCTORS.MAI, date: monday, startTime: "09:00", endTime: "09:30" });
  assert.ok((await availableSlotIds()).includes(slotId));
  assert.equal((await bookSlot(USERS.AN, slotId)).status, 201);
});

// ---------------------------------------------------------------- Nhân viên thao tác khung giờ (T040)

test("[DA-AC-4.4] [DA-BR-19] nhân viên mở lại khung bị chặn hoặc vừa trống trong khoảng nghỉ ⇒ 409, không đổi gì, không mời ai", async () => {
  const { monday } = await givenHungOff();
  await waitingFor(PATIENT_IDS.LINH, "urgent");
  const blocked = await slotOfHung(monday, "09:00", "09:30", "booked");
  const freed = await slotOfHung(monday, "09:30", "10:00");
  const appointmentId = await insertAppointment({ slotId: freed, patientId: PATIENT_IDS.AN });
  assert.equal((await cancelAppointment(USERS.MAI, appointmentId)).status, 200);

  for (const slotId of [blocked, freed]) {
    const reopen = () => updateSlot(slotId, { status: "available" });
    await assertRejectedUnchanged([DOCTORS.HUNG], reopen, 409, DOCTOR_IS_OFF);
  }
  assert.deepEqual(await sql("select * from appointment_offers"), []);
});

test("[DA-FR-024] [DA-BR-19] vừa sửa giờ vừa mở lại ⇒ xét theo giờ sau khi sửa: vào khoảng nghỉ 409, ra ngoài 200", async () => {
  const { monday } = await givenHungOff();
  const outside = await slotOfHung(monday, "11:00", "11:30", "booked");
  const inside = await slotOfHung(monday, "09:00", "09:30", "booked");

  const moveIn = () => updateSlot(outside, { startTime: "09:30", endTime: "10:00", status: "available" });
  await assertRejectedUnchanged([DOCTORS.HUNG], moveIn, 409, DOCTOR_IS_OFF);

  const moveOut = await updateSlot(inside, { startTime: "10:00", endTime: "10:30", status: "available" });
  assert.equal(moveOut.status, 200, moveOut.text);
  assert.deepEqual([moveOut.body.data.startTime, moveOut.body.data.status], ["10:00", "available"]);
  assert.equal((await bookSlot(USERS.AN, inside)).status, 201);
});

/** Chuỗi thao tác cũ của bệnh nhân và nhân viên trên bác sĩ Hà; bỏ `createdAt` vì phụ thuộc thời điểm chạy. */
async function legacyScenario() {
  const date = await nextWeekday(WEEKDAY.TUE);
  const slot = { doctorId: DOCTORS.HA, date, startTime: "09:00", endTime: "09:30" };
  const results = [];
  const run = async (response) => {
    const { status, body } = await response;
    const data = Array.isArray(body.data) ? body.data : { ...body.data, createdAt: undefined };
    results.push({ status, error: body.error, data });
    return data;
  };
  const created = await run(createSlot(slot));
  await run(createSlot(slot)); // trùng
  await run(createSlot({ ...slot, startTime: "10:00", endTime: "09:00" })); // ngược giờ
  await run(createSlot({ ...slot, date: await dbDate(-5) })); // ngày đã qua
  const appointment = await run(bookSlot(USERS.AN, created.id));
  await run(bookSlot(USERS.LINH, created.id));
  await run(updateSlot(created.id, { status: "available" }));
  await run(cancelAppointment(USERS.AN, appointment.id));
  await run(updateSlot(created.id, { status: "booked" }));
  await run(bookSlot(USERS.LINH, created.id));
  await run(updateSlot(created.id, { status: "available" }));
  await run(updateSlot(created.id, { startTime: "15:00", endTime: "15:30" }));
  await run(api("GET", `/api/doctors/${DOCTORS.HA}/slots?date=${date}`, { as: USERS.AN }));
  return results;
}

test("[DA-AC-4.6] [DA-BR-19] bác sĩ không có ca và khoảng nghỉ ⇒ mọi kết quả cũ giống hệt, kể cả khi bác sĩ khác đang nghỉ", async () => {
  const baseline = await legacyScenario();
  assert.deepEqual(baseline.map((r) => r.status), [201, 201, 201, 201, 201, 409, 409, 200, 200, 409, 200, 200, 200]);

  await migrateAndSeed({ reset: true });
  const tuesday = await nextWeekday(WEEKDAY.TUE);
  await insertDayOff({ doctorId: DOCTORS.HUNG, date: await dbDate(-10), lastDate: tuesday });

  assert.deepEqual(await legacyScenario(), baseline);
});

test("[DA-AC-4.9] [DA-BR-19] [DA-BR-09] nhân viên tạo tay khung 09:30–10:00 hoặc 09:45–10:15 khi bác sĩ nghỉ ⇒ 409, không tạo", async () => {
  const { monday } = await givenHungOff();
  for (const [startTime, endTime] of [["09:30", "10:00"], ["09:45", "10:15"], ["09:30", "09:00"]]) {
    const create = () => createSlot({ doctorId: DOCTORS.HUNG, date: monday, startTime, endTime });
    await assertRejectedUnchanged([DOCTORS.HUNG], create, 409, DOCTOR_IS_OFF);
  }
});

test("[DA-AC-4.10] [DA-BR-01] [DA-BR-19] tạo tay khung chạm biên, hoặc cho bác sĩ khác không nghỉ ⇒ 201 như cũ", async () => {
  const { monday } = await givenHungOff();
  const cases = [
    [DOCTORS.HUNG, "10:00", "10:30"], [DOCTORS.HUNG, "08:30", "09:00"], [DOCTORS.MAI, "09:30", "10:00"],
  ];
  for (const [doctorId, startTime, endTime] of cases) {
    const response = await createSlot({ doctorId, date: monday, startTime, endTime });
    assert.equal(response.status, 201, response.text);
    const { id, ...slot } = response.body.data;
    assert.deepEqual(
      [slot.doctorId, slot.date, slot.startTime, slot.endTime, slot.status],
      [doctorId, monday, startTime, endTime, "available"],
    );
    assert.ok((await availableSlotIds()).includes(id));
  }
});

test("[DA-AC-4.11] [DA-BR-19] mở lại khung có lịch hẹn trong khoảng nghỉ ⇒ nhận thông báo cũ về lịch hẹn", async () => {
  const { monday } = await givenHungOff();
  const slotId = await slotOfHung(monday, "09:00", "09:30");
  await insertAppointment({ slotId, patientId: PATIENT_IDS.AN });

  const reopen = () => updateSlot(slotId, { status: "available" });
  await assertRejectedUnchanged([DOCTORS.HUNG], reopen, 409, "Không thể mở lại khung giờ đang có lịch hẹn");
});

test("[DA-AC-4.12] [DA-BR-19] thiếu trường, khung không tồn tại, trạng thái sai ⇒ đúng lỗi cũ dù bác sĩ đang nghỉ", async () => {
  const { monday } = await givenHungOff();
  const slotId = await slotOfHung(monday, "09:00", "09:30", "booked");
  const slot = { doctorId: DOCTORS.HUNG, date: monday, startTime: "09:00", endTime: "09:30" };
  const cases = [
    [() => createSlot({ ...slot, endTime: undefined }), 400, "Thiếu endTime"],
    [() => createSlot({ ...slot, doctorId: "" }), 400, "Thiếu doctorId"],
    [() => updateSlot(9999, { status: "available" }), 404, "Không tìm thấy khung giờ"],
    [() => updateSlot(slotId, { status: "open" }), 400, "Trạng thái slot không hợp lệ"],
  ];
  for (const [send, status, message] of cases) {
    await assertRejectedUnchanged([DOCTORS.HUNG], send, status, message);
  }
});

test("[DA-AC-4.13] [DA-BR-10] [DA-BR-19] chặn khung trong khoảng nghỉ, hoặc chỉ sửa giờ đưa khung vào khoảng nghỉ ⇒ 200, khung dời vào bị khóa", async () => {
  const { monday } = await givenHungOff();
  const inside = await slotOfHung(monday, "09:00", "09:30");
  const moved = await slotOfHung(monday, "11:00", "11:30");

  const blocked = await updateSlot(inside, { status: "booked" });
  assert.deepEqual([blocked.status, blocked.body.data.status], [200, "booked"]);
  const shifted = await updateSlot(moved, { startTime: "09:30", endTime: "10:00" });
  assert.equal(shifted.status, 200, shifted.text);
  assert.deepEqual(
    [shifted.body.data.startTime, shifted.body.data.endTime, shifted.body.data.status], ["09:30", "10:00", "available"],
  );
  await assertNotBookable(moved);

  assert.equal((await updateSlot(moved, { startTime: "11:00", endTime: "11:30" })).status, 200);
  assert.equal((await bookSlot(USERS.AN, moved)).status, 201);
});

test("[DA-AC-4.14] [DA-BR-19] bị từ chối vì bác sĩ nghỉ, sau đó khoảng nghỉ bị hủy ⇒ làm lại đúng thao tác thì thành công", async () => {
  const { monday, timeOffId } = await givenHungOff();
  const slotId = await slotOfHung(monday, "09:00", "09:30", "booked");
  const create = () => createSlot({ doctorId: DOCTORS.HUNG, date: monday, startTime: "09:30", endTime: "10:00" });
  const reopen = () => updateSlot(slotId, { status: "available" });
  assertRejected(await create(), 409, DOCTOR_IS_OFF);
  assertRejected(await reopen(), 409, DOCTOR_IS_OFF);

  assert.equal((await cancelTimeOff(USERS.MAI, timeOffId, { doctorId: DOCTORS.HUNG })).status, 200);

  assert.equal((await create()).status, 201);
  const reopened = await reopen();
  assert.deepEqual([reopened.status, reopened.body.data.status], [200, "available"]);
  assert.equal((await bookSlot(USERS.AN, slotId)).status, 201);
});

test("[DA-AC-4.15] [DA-BR-14] chỉ sửa giờ đưa khung đang có đề xuất vào khoảng nghỉ ⇒ 200, đề xuất hết hiệu lực ngay, không mời ai khác", async () => {
  const { monday } = await givenHungOff();
  const slotId = await slotOfHung(monday, "11:00", "11:30");
  const offerId = await pendingOffer(slotId, PATIENT_IDS.LINH);
  await waitingFor(PATIENT_IDS.HUY, "urgent");

  const moved = await updateSlot(slotId, { startTime: "09:00", endTime: "09:30" });

  assert.equal(moved.status, 200, moved.text);
  assert.deepEqual([moved.body.data.id, moved.body.data.startTime], [slotId, "09:00"]);
  assert.deepEqual(await offersOfSlot(slotId), [{ id: offerId, patientId: PATIENT_IDS.LINH, status: "superseded" }]);
  assertRejected(await acceptOffer(USERS.LINH, offerId), 409, OFFER_CLOSED);
  assert.deepEqual(await sql("select 1 from appointments where slot_id = $1", [slotId]), []);
});

test("[DA-FR-029] sửa giờ khung đang có đề xuất nhưng vẫn ngoài khoảng nghỉ ⇒ đề xuất giữ nguyên như cũ", async () => {
  const { monday } = await givenHungOff();
  const slotId = await slotOfHung(monday, "11:00", "11:30");
  await pendingOffer(slotId, PATIENT_IDS.LINH);

  assert.equal((await updateSlot(slotId, { startTime: "10:00", endTime: "10:30" })).status, 200);

  assert.deepEqual((await offersOfSlot(slotId)).map((o) => o.status), ["pending"]);
});

test("[DA-AC-4.16] [DA-BR-25] sửa giờ khung đang có lịch hẹn vào khoảng nghỉ ⇒ 200, lịch hẹn giữ nguyên và hiện ở danh sách cần xử lý", async () => {
  const monday = await nextWeekday(WEEKDAY.MON);
  await insertTimeOff({ doctorId: DOCTORS.HUNG, startsAt: `${monday} 09:00`, endsAt: `${monday} 10:00` });
  const slotId = await slotOfHung(monday, "14:00", "14:30");
  const appointmentId = await insertAppointment({ slotId, patientId: PATIENT_IDS.AN, status: "confirmed" });
  const affected = async () =>
    (await getOverview(USERS.MAI, { doctorId: DOCTORS.HUNG, from: monday, to: monday })).body.data.affectedAppointments;
  const readAppointment = () => sql("select * from appointments where id = $1", [appointmentId]);
  const before = await readAppointment();
  assert.deepEqual(await affected(), []);

  const response = await updateSlot(slotId, { startTime: "09:00", endTime: "09:30" });

  assert.equal(response.status, 200, response.text);
  assert.deepEqual(await readAppointment(), before);
  assert.deepEqual((await affected()).map((item) => [item.appointmentId, item.startTime, item.status]), [
    [appointmentId, "09:00", "confirmed"],
  ]);
});

test("[DA-AC-4.17] [DA-BR-19] ngày, giờ hoặc bác sĩ sai định dạng ⇒ lỗi giống hệt khi chưa có khoảng nghỉ", async () => {
  const monday = await nextWeekday(WEEKDAY.MON);
  const slotId = await slotOfHung(monday, "09:00", "09:30", "booked");
  const slot = { doctorId: DOCTORS.HUNG, date: monday, startTime: "09:00", endTime: "09:30" };
  const requests = [
    () => createSlot({ ...slot, startTime: "25:99" }),
    () => createSlot({ ...slot, date: "2027-02-30" }),
    () => createSlot({ ...slot, doctorId: 9999 }),
    () => createSlot({ ...slot, doctorId: "abc" }),
    () => updateSlot(slotId, { startTime: "abc", status: "available" }),
    () => updateSlot(slotId, { endTime: "25:99" }),
    () => updateSlot("99999999999", { status: "available" }),
  ];
  const collect = async () => {
    const results = [];
    for (const send of requests) {
      const { status, body } = await send();
      results.push({ status, error: body.error });
    }
    return results;
  };
  const before = await collect();
  assert.ok(before.every((result) => result.status === 500));

  await insertDayOff({ doctorId: DOCTORS.HUNG, date: monday });

  assert.deepEqual(await collect(), before);
});

test("[DA-FR-029] GET /api/slots của nhân viên vẫn chỉ trả available và booked theo dữ liệu đang lưu", async () => {
  const { monday } = await givenHungOff();
  const free = await slotOfHung(monday, "09:00", "09:30");
  const blocked = await slotOfHung(monday, "09:30", "10:00", "booked");

  const { body } = await api("GET", `/api/slots?date=${monday}`, { as: USERS.MAI });

  assert.deepEqual(body.data.map((slot) => [slot.id, slot.status]), [[free, "available"], [blocked, "booked"]]);
});
