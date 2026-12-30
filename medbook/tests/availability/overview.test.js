// F04 — DA-US-5: xem tổng hợp lịch của bác sĩ, lịch hẹn cần xử lý và lịch của đồng nghiệp.

const { test, assert, useServer, api, dbDate, sql, USERS, PATIENT_IDS } = require("../helpers/harness");
const {
  DOCTORS, WEEKDAY, assertRejected, availableSlotIds, cancelTimeOff, createShift, declareTimeOff, doctorUserId,
  getOverview, insertAppointment, insertDayOff, insertShift, insertSlot, insertSlots, insertTimeOff, nextWeekday,
  openSlots, removeShift, shiftDate, snapshotDoctor, updateShift,
} = require("../helpers/availability");

useServer();

const REASON = "Lý do riêng tư XYZ";
const MORNING = { startTime: "08:00", endTime: "12:00", slotMinutes: 30 };
const COFFEE_BREAK = { startTime: "10:00", endTime: "10:15" };
const FULL_KEYS = ["affectedAppointments", "canEdit", "doctor", "from", "shifts", "slots", "timeOff", "to"];
const COLLEAGUE_KEYS = ["canEdit", "doctor", "from", "shifts", "timeOff", "to"];

const hungSlot = (date, startTime, endTime, status) =>
  insertSlot({ doctorId: DOCTORS.HUNG, date, startTime, endTime, status });

async function overviewOf(as, params) {
  const response = await getOverview(as, params);
  assert.equal(response.status, 200, response.text);
  return response.body.data;
}

async function patientContact(patientId) {
  const [row] = await sql("select name, phone from patients where id = $1", [patientId]);
  return { patientName: row.name, patientPhone: row.phone };
}

/** Thứ Hai sắp tới: ca 08:00–12:00, nghỉ 09:00–10:00, và bốn khung giờ ở bốn tình trạng khác nhau. */
async function givenFourStates() {
  const monday = await nextWeekday(WEEKDAY.MON);
  const shiftId = await insertShift({ doctorId: DOCTORS.HUNG, weekday: WEEKDAY.MON, ...MORNING, breaks: [COFFEE_BREAK] });
  const timeOffId = await insertTimeOff({
    doctorId: DOCTORS.HUNG, startsAt: `${monday} 09:00`, endsAt: `${monday} 10:00`, reason: REASON,
  });
  // Chèn ngược giờ để thứ tự trả về không thể đúng nhờ thứ tự mã.
  const blocked = await hungSlot(monday, "11:00", "11:30", "booked");
  const booked = await hungSlot(monday, "10:30", "11:00");
  const locked = await hungSlot(monday, "09:00", "09:30");
  const free = await hungSlot(monday, "08:00", "08:30");
  await insertAppointment({ slotId: booked, patientId: PATIENT_IDS.AN });
  return { monday, shiftId, timeOffId, slots: { free, locked, booked, blocked } };
}

// ---------------------------------------------------------------- Khung giờ và tình trạng

test("[DA-AC-5.1] bác sĩ xem lịch của mình ⇒ thấy ca, giờ nghỉ, khoảng nghỉ và phân biệt bốn tình trạng khung giờ", async () => {
  const { monday, shiftId, timeOffId, slots } = await givenFourStates();

  const seen = await overviewOf(await doctorUserId(DOCTORS.HUNG), { from: monday, to: monday });

  assert.deepEqual(Object.keys(seen).sort(), FULL_KEYS);
  assert.equal(seen.doctor.id, DOCTORS.HUNG);
  assert.equal(seen.canEdit, true);
  assert.deepEqual(seen.shifts, [{ id: shiftId, weekday: WEEKDAY.MON, ...MORNING, breaks: [COFFEE_BREAK] }]);
  assert.deepEqual(seen.timeOff.map((item) => [item.id, item.startTime, item.endTime, item.reason]), [
    [timeOffId, "09:00", "10:00", REASON],
  ]);
  const slot = (id, startTime, endTime, state, inTimeOff) => ({ id, date: monday, startTime, endTime, state, inTimeOff });
  assert.deepEqual(seen.slots, [
    slot(slots.free, "08:00", "08:30", "available", false),
    slot(slots.locked, "09:00", "09:30", "timeOff", true),
    slot(slots.booked, "10:30", "11:00", "booked", false),
    slot(slots.blocked, "11:00", "11:30", "blocked", false),
  ]);
});

test("[DA-FR-026] khung giờ chỉ gồm của bác sĩ đang xem, trong đúng khoảng ngày, sắp theo ngày rồi giờ", async () => {
  const monday = await nextWeekday(WEEKDAY.MON);
  const tuesday = await shiftDate(monday, 1);
  const secondDay = await hungSlot(tuesday, "08:00", "08:30");
  const late = await hungSlot(monday, "14:00", "14:30");
  const early = await hungSlot(monday, "09:00", "09:30");
  await hungSlot(await shiftDate(monday, -1), "09:00", "09:30");
  await hungSlot(await shiftDate(monday, 2), "09:00", "09:30");
  await insertSlot({ doctorId: DOCTORS.MAI, date: monday, startTime: "09:00", endTime: "09:30" });

  const seen = await overviewOf(USERS.MAI, { doctorId: DOCTORS.HUNG, from: monday, to: tuesday });

  assert.deepEqual(seen.slots.map((item) => item.id), [early, late, secondDay]);
});

test("[DA-FR-026] lịch hẹn đã xác nhận hiện là đã có lịch hẹn, lịch hẹn đã hủy thì không", async () => {
  const monday = await nextWeekday(WEEKDAY.MON);
  const ids = await insertSlots({
    doctorId: DOCTORS.HUNG, date: monday, ranges: ["08:00-08:30", "08:30-09:00", "09:00-09:30"],
  });
  await insertAppointment({ slotId: ids[0], patientId: PATIENT_IDS.AN, status: "cancelled" });
  await sql("update slots set status = 'available' where id = $1", [ids[0]]);
  // Bệnh nhân hủy rồi nhân viên chặn lại khung giờ: không còn lịch hẹn hoạt động.
  await insertAppointment({ slotId: ids[1], patientId: PATIENT_IDS.AN, status: "cancelled" });
  await insertAppointment({ slotId: ids[2], patientId: PATIENT_IDS.AN, status: "confirmed" });

  const seen = await overviewOf(USERS.MAI, { doctorId: DOCTORS.HUNG, from: monday, to: monday });

  assert.deepEqual(seen.slots.map((item) => item.state), ["available", "blocked", "booked"]);
});

test("[DA-AC-5.7] [DA-BR-23] khoảng nghỉ trùm khung có lịch hẹn, khung bị chặn, khung trống ⇒ một đã đặt, hai khóa do nghỉ", async () => {
  const monday = await nextWeekday(WEEKDAY.MON);
  const booked = await hungSlot(monday, "08:00", "08:30");
  await insertAppointment({ slotId: booked, patientId: PATIENT_IDS.AN });
  await hungSlot(monday, "08:30", "09:00", "booked");
  await hungSlot(monday, "09:00", "09:30");
  await insertDayOff({ doctorId: DOCTORS.HUNG, date: monday });

  for (const as of [await doctorUserId(DOCTORS.HUNG), USERS.MAI]) {
    const seen = await overviewOf(as, { doctorId: DOCTORS.HUNG, from: monday, to: monday });
    assert.deepEqual(seen.slots.map(({ startTime, state, inTimeOff }) => [startTime, state, inTimeOff]), [
      ["08:00", "booked", true],
      ["08:30", "timeOff", true],
      ["09:00", "timeOff", true],
    ]);
  }
});

// ---------------------------------------------------------------- Lịch hẹn cần xử lý

test("[DA-AC-5.2] nhân viên thấy khoảng nghỉ và lịch hẹn bị ảnh hưởng kèm tên, số điện thoại; bác sĩ chỉ thấy ngày giờ", async () => {
  const monday = await nextWeekday(WEEKDAY.MON);
  const tuesday = await shiftDate(monday, 1);
  const timeOffId = await insertDayOff({ doctorId: DOCTORS.HUNG, date: monday, lastDate: tuesday });
  const givenAppointment = async (patientId, status, ...slotArgs) =>
    insertAppointment({ slotId: await hungSlot(...slotArgs), patientId, status });
  const third = await givenAppointment(PATIENT_IDS.AN, "booked", tuesday, "08:00", "08:30");
  const second = await givenAppointment(PATIENT_IDS.LINH, "confirmed", monday, "10:00", "10:30");
  const first = await givenAppointment(PATIENT_IDS.HUY, "booked", monday, "09:00", "09:30");
  await givenAppointment(PATIENT_IDS.AN, "booked", await shiftDate(monday, 2), "08:00", "08:30"); // ngoài khoảng nghỉ

  const byStaff = await overviewOf(USERS.MAI, { doctorId: DOCTORS.HUNG, from: monday, to: monday });
  const byDoctor = await overviewOf(await doctorUserId(DOCTORS.HUNG), { from: monday, to: monday });

  const expected = [
    { date: monday, startTime: "09:00", endTime: "09:30" },
    { date: monday, startTime: "10:00", endTime: "10:30" },
    { date: tuesday, startTime: "08:00", endTime: "08:30" },
  ];
  assert.deepEqual(byStaff.timeOff.map((item) => item.id), [timeOffId]);
  assert.deepEqual(byStaff.affectedAppointments, [
    { ...expected[0], appointmentId: first, status: "booked", ...(await patientContact(PATIENT_IDS.HUY)) },
    { ...expected[1], appointmentId: second, status: "confirmed", ...(await patientContact(PATIENT_IDS.LINH)) },
    { ...expected[2], appointmentId: third, status: "booked", ...(await patientContact(PATIENT_IDS.AN)) },
  ]);
  assert.deepEqual(byDoctor.affectedAppointments, expected);
});

test("[DA-AC-5.3] lịch hẹn bị hủy, hoặc khoảng nghỉ bị hủy ⇒ lịch hẹn không còn trong danh sách cần xử lý", async () => {
  const monday = await nextWeekday(WEEKDAY.MON);
  const timeOffId = await insertDayOff({ doctorId: DOCTORS.HUNG, date: monday });
  const appointments = [];
  for (const startTime of ["08:00", "09:00"]) {
    const slotId = await hungSlot(monday, startTime, startTime.replace(":00", ":30"));
    appointments.push(await insertAppointment({ slotId, patientId: PATIENT_IDS.AN }));
  }
  const remaining = async () =>
    (await overviewOf(USERS.MAI, { doctorId: DOCTORS.HUNG })).affectedAppointments.map((item) => item.appointmentId);
  assert.deepEqual(await remaining(), appointments);

  const cancelled = await api("POST", `/api/appointments/${appointments[0]}/cancel`, { as: USERS.MAI, body: {} });
  assert.equal(cancelled.status, 200);
  assert.deepEqual(await remaining(), [appointments[1]]);

  assert.equal((await cancelTimeOff(USERS.MAI, timeOffId, { doctorId: DOCTORS.HUNG })).status, 200);
  assert.deepEqual(await remaining(), []);
});

test("[DA-AC-5.8] [DA-BR-25] lịch hẹn sắp tới ngoài khoảng ngày xem vẫn cần xử lý, lịch hẹn hôm qua thì không", async () => {
  const [yesterday, today, upcoming] = [await dbDate(-1), await dbDate(0), await dbDate(20)];
  await insertDayOff({ doctorId: DOCTORS.HUNG, date: yesterday, lastDate: upcoming });
  const given = async (date, startTime, endTime) =>
    insertAppointment({ slotId: await hungSlot(date, startTime, endTime), patientId: PATIENT_IDS.HUY });
  const past = await given(yesterday, "09:00", "09:30");
  const earlyToday = await given(today, "00:00", "00:01"); // giờ đã qua của hôm nay vẫn tính
  const next = await given(upcoming, "09:00", "09:30");

  for (const period of [{}, { from: yesterday, to: yesterday }]) {
    const seen = await overviewOf(USERS.MAI, { doctorId: DOCTORS.HUNG, ...period });
    const ids = seen.affectedAppointments.map((item) => item.appointmentId);
    assert.ok(!ids.includes(past), "lịch hẹn hôm qua");
    assert.ok(ids.includes(earlyToday), "lịch hẹn đầu ngày hôm nay");
    assert.ok(ids.includes(next), "lịch hẹn sắp tới");
  }
});

test("[DA-FR-027] hai khoảng nghỉ chồng nhau cùng trùm một lịch hẹn ⇒ lịch hẹn chỉ hiện một lần", async () => {
  const monday = await nextWeekday(WEEKDAY.MON);
  await insertDayOff({ doctorId: DOCTORS.HUNG, date: monday });
  await insertTimeOff({ doctorId: DOCTORS.HUNG, startsAt: `${monday} 08:00`, endsAt: `${monday} 11:00` });
  const slotId = await hungSlot(monday, "09:00", "09:30");
  const appointmentId = await insertAppointment({ slotId, patientId: PATIENT_IDS.AN });

  const seen = await overviewOf(USERS.MAI, { doctorId: DOCTORS.HUNG, from: monday, to: monday });

  assert.deepEqual(seen.affectedAppointments.map((item) => item.appointmentId), [appointmentId]);
  assert.equal(seen.slots.length, 1);
});

// ---------------------------------------------------------------- Bệnh nhân

test("[DA-AC-5.4] bệnh nhân chỉ thấy khung giờ đặt được, không thấy khoảng nghỉ hay lý do nghỉ", async () => {
  const { monday, slots } = await givenFourStates();

  assertRejected(await getOverview(USERS.AN, { doctorId: DOCTORS.HUNG }), 403, "Không đủ quyền");
  assertRejected(await getOverview(USERS.AN), 403, "Không đủ quyền");

  const ids = await availableSlotIds(USERS.AN);
  assert.ok(ids.includes(slots.free));
  for (const id of [slots.locked, slots.booked, slots.blocked]) assert.ok(!ids.includes(id));
  const paths = ["/api/slots/available", `/api/doctors/${DOCTORS.HUNG}/slots`, `/api/slots/available?date=${monday}`, "/api/doctors"];
  for (const path of paths) {
    const response = await api("GET", path, { as: USERS.AN });
    assert.equal(response.status, 200, path);
    assert.ok(!response.text.includes(REASON), path);
    assert.doesNotMatch(response.text, /time_?off/i, path);
  }
});

// ---------------------------------------------------------------- Lịch của đồng nghiệp

/** Bác sĩ B (Hùng) có đủ mọi thứ đồng nghiệp không được thấy. */
async function givenBusyColleague() {
  const { monday, shiftId, timeOffId, slots } = await givenFourStates();
  await insertAppointment({ slotId: slots.locked, patientId: PATIENT_IDS.LINH });
  const cancelledId = await insertDayOff({
    doctorId: DOCTORS.HUNG, date: monday, reason: `${REASON} đã hủy`, cancelledBy: USERS.LAN,
  });
  const dayOffId = await insertDayOff({ doctorId: DOCTORS.HUNG, date: await shiftDate(monday, 1), reason: REASON });
  return { monday, shiftId, timeOffId, dayOffId, cancelledId };
}

test("[DA-AC-5.5] [DA-BR-21] bác sĩ xem lịch đồng nghiệp ⇒ thấy ca và khoảng nghỉ còn hiệu lực, không nhận thêm dữ liệu nào khác", async () => {
  const { monday, shiftId, timeOffId, dayOffId } = await givenBusyColleague();
  const tuesday = await shiftDate(monday, 1);
  const doctorA = await doctorUserId(DOCTORS.MAI);

  const response = await getOverview(doctorA, { doctorId: DOCTORS.HUNG, from: monday, to: tuesday });

  assert.equal(response.status, 200, response.text);
  const { data } = response.body;
  assert.deepEqual(Object.keys(data).sort(), COLLEAGUE_KEYS);
  assert.deepEqual({ ...data, doctor: data.doctor.id }, {
    doctor: DOCTORS.HUNG,
    from: monday,
    to: tuesday,
    canEdit: false,
    shifts: [{ id: shiftId, weekday: WEEKDAY.MON, ...MORNING, breaks: [COFFEE_BREAK] }],
    timeOff: [
      { id: timeOffId, startDate: monday, endDate: monday, startTime: "09:00", endTime: "10:00", allDay: false },
      { id: dayOffId, startDate: tuesday, endDate: tuesday, startTime: null, endTime: null, allDay: true },
    ],
  });
  // Tìm trên chuỗi thô: không lọt lý do, tên người khai, người hủy, hay bệnh nhân ở bất kỳ khóa nào.
  const names = await sql(
    `select name from users where id = any($1) union select name from patients where id = any($2)`,
    [[USERS.MAI, USERS.LAN], [PATIENT_IDS.AN, PATIENT_IDS.LINH]],
  );
  for (const secret of [REASON, ...names.map((row) => row.name)]) {
    assert.ok(!response.text.includes(secret), secret);
  }
});

test("[DA-BR-21] bác sĩ nêu mã của chính mình ⇒ vẫn là lịch đầy đủ của mình, không phải bản rút gọn", async () => {
  await givenBusyColleague();
  const doctorB = await doctorUserId(DOCTORS.HUNG);

  assert.deepEqual(await overviewOf(doctorB, { doctorId: DOCTORS.HUNG }), await overviewOf(doctorB));
});

test("[DA-AC-5.6] [DA-BR-16] [DA-BR-21] xem được lịch đồng nghiệp nhưng mọi yêu cầu thay đổi đều bị 403, dữ liệu không đổi", async () => {
  const { monday, shiftId, timeOffId } = await givenBusyColleague();
  const doctorA = await doctorUserId(DOCTORS.MAI);
  const doctorId = DOCTORS.HUNG;
  assert.equal((await overviewOf(doctorA, { doctorId })).canEdit, false);
  const shift = { weekday: WEEKDAY.TUE, ...MORNING };
  const requests = [
    ["thêm ca", () => createShift(doctorA, { doctorId, ...shift })],
    ["sửa ca, có nêu bác sĩ", () => updateShift(doctorA, shiftId, { doctorId, ...shift })],
    ["sửa ca, không nêu bác sĩ", () => updateShift(doctorA, shiftId, shift)],
    ["xóa ca, có nêu bác sĩ", () => removeShift(doctorA, shiftId, `?doctorId=${doctorId}`)],
    ["xóa ca, không nêu bác sĩ", () => removeShift(doctorA, shiftId)],
    ["mở khung giờ", () => openSlots(doctorA, { doctorId, from: monday, to: monday })],
    ["khai nghỉ", () => declareTimeOff(doctorA, { doctorId, startDate: monday })],
    ["hủy nghỉ, có nêu bác sĩ", () => cancelTimeOff(doctorA, timeOffId, { doctorId })],
    ["hủy nghỉ, không nêu bác sĩ", () => cancelTimeOff(doctorA, timeOffId)],
  ];
  const readBoth = async () => [await snapshotDoctor(DOCTORS.HUNG), await snapshotDoctor(DOCTORS.MAI)];
  const before = await readBoth();

  for (const [label, send] of requests) {
    const response = await send();
    assert.equal(response.status, 403, label);
    assert.deepEqual(response.body, { error: "Không đủ quyền" }, label);
  }

  assert.deepEqual(await readBoth(), before);
});

// ---------------------------------------------------------------- Tham số

test("[DA-FR-032] bác sĩ hoặc nhân viên xem bác sĩ không tồn tại ⇒ 404", async () => {
  for (const as of [await doctorUserId(DOCTORS.HUNG), USERS.MAI]) {
    for (const doctorId of ["9999", "abc", "0", "1.5", "99999999999"]) {
      assertRejected(await getOverview(as, { doctorId }), 404, "Không tìm thấy bác sĩ");
    }
  }
});

test("[DA-FR-030] khoảng ngày sai ⇒ 400 nêu lý do, kể cả khi xem đồng nghiệp hoặc bác sĩ không tồn tại", async () => {
  const monday = await nextWeekday(WEEKDAY.MON);
  const cases = [
    [{ from: "2027-02-30" }, "Ngày không hợp lệ, dùng dạng YYYY-MM-DD"],
    [{ from: monday, to: "abc" }, "Ngày không hợp lệ, dùng dạng YYYY-MM-DD"],
    [{ from: monday, to: await shiftDate(monday, -1) }, "Ngày cuối không được trước ngày đầu"],
    [{ from: monday, to: await shiftDate(monday, 31) }, "Khoảng ngày tối đa 31 ngày"],
  ];
  for (const as of [USERS.MAI, await doctorUserId(DOCTORS.MAI), await doctorUserId(DOCTORS.HUNG)]) {
    for (const [params, message] of cases) {
      for (const doctorId of [DOCTORS.HUNG, 9999]) {
        assertRejected(await getOverview(as, { doctorId, ...params }), 400, message);
      }
    }
  }
});

test("[DA-FR-026] xem được ngày đã qua và đủ 31 ngày; bỏ trống ngày ⇒ bảy ngày từ hôm nay", async () => {
  const lastWeek = await dbDate(-7);
  const slotId = await hungSlot(lastWeek, "09:00", "09:30");

  const past = await overviewOf(USERS.MAI, { doctorId: DOCTORS.HUNG, from: lastWeek, to: await dbDate(23) });
  const byDefault = await overviewOf(USERS.MAI, { doctorId: DOCTORS.HUNG, from: "", to: "" });

  assert.equal(past.slots[0].id, slotId);
  assert.deepEqual([byDefault.from, byDefault.to], [await dbDate(0), await dbDate(6)]);
  assert.ok(!byDefault.slots.some((item) => item.id === slotId));
});
