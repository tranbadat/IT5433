// F04 — DA-US-2: mở khung giờ có thể đặt khám từ ca làm việc.

const { test, assert, useServer, api, dbDate, sql, USERS, PATIENT_IDS } = require("../helpers/harness");
const {
  DOCTORS, WEEKDAY, assertRejected, assertRejectedUnchanged, availableSlotIds, bookSlot, doctorUserId,
  insertDayOff, insertShift, insertSlot, insertTimeOff, insertWaiting, nextWeekday, openSlots, removeShift,
  shiftDate, slotRanges, snapshotDoctor, updateShift,
} = require("../helpers/availability");

useServer();

const MORNING_RANGES = Object.freeze([
  "08:00-08:30", "08:30-09:00", "09:00-09:30", "09:30-10:00",
  "10:00-10:30", "10:30-11:00", "11:00-11:30", "11:30-12:00",
]);
const NOTHING_SKIPPED = Object.freeze({ past: 0, timeOff: 0, overlap: 0 });
const INVALID_DATE = "Ngày không hợp lệ, dùng dạng YYYY-MM-DD";

/** Bác sĩ Hùng có ca thứ Hai 08:00–12:00; trả tài khoản bác sĩ và một ngày thứ Hai sắp tới. */
async function givenMondayShift(shift = {}) {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const shiftId = await insertShift({ doctorId: DOCTORS.HUNG, weekday: WEEKDAY.MON, ...shift });
  return { doctor, shiftId, monday: await nextWeekday(WEEKDAY.MON) };
}

function assertOpened(response, { created, skipped = NOTHING_SKIPPED, hasShift = true }) {
  assert.equal(response.status, 200, response.text);
  assert.deepEqual(response.body, { data: { created, skipped, hasShift } });
}

// ---------------------------------------------------------------- Số khung tạo và bỏ qua (T024)

test("[DA-AC-2.1] ca 08:00–12:00, lượt 30 phút ⇒ 8 khung giờ trống, bệnh nhân thấy và đặt được", async () => {
  const { doctor, monday } = await givenMondayShift();

  assertOpened(await openSlots(doctor, { from: monday, to: monday }), { created: 8 });

  assert.deepEqual(await slotRanges(DOCTORS.HUNG, monday), MORNING_RANGES);
  const seen = await api("GET", `/api/doctors/${DOCTORS.HUNG}/slots?date=${monday}`, { as: USERS.AN });
  assert.equal(seen.body.data.length, 8);
  assert.ok(seen.body.data.every((slot) => slot.status === "available"));
  assert.equal((await bookSlot(USERS.AN, seen.body.data[0].id)).status, 201);
});

test("[DA-AC-2.2] [DA-BR-05] ca có giờ nghỉ 10:00–10:15 ⇒ 7 khung, bỏ 15 phút dư cuối ca", async () => {
  const { doctor, monday } = await givenMondayShift({ breaks: [{ startTime: "10:00", endTime: "10:15" }] });

  assertOpened(await openSlots(doctor, { from: monday, to: monday }), { created: 7 });

  assert.deepEqual(await slotRanges(DOCTORS.HUNG, monday), [
    ...MORNING_RANGES.slice(0, 4), "10:15-10:45", "10:45-11:15", "11:15-11:45",
  ]);
});

test("[DA-AC-2.3] [DA-BR-07] mở lại đúng khoảng ngày cũ ⇒ không tạo thêm, khung giờ và lịch hẹn cũ không đổi", async () => {
  const { doctor, monday } = await givenMondayShift();
  await openSlots(doctor, { from: monday, to: monday });
  const [first] = (await snapshotDoctor(DOCTORS.HUNG)).slots.filter((slot) => slot.status === "available").slice(-1);
  assert.equal((await bookSlot(USERS.AN, first.id)).status, 201);
  const before = await snapshotDoctor(DOCTORS.HUNG);

  const again = await openSlots(doctor, { from: monday, to: monday });

  assertOpened(again, { created: 0, skipped: { past: 0, timeOff: 0, overlap: 8 } });
  assert.deepEqual(await snapshotDoctor(DOCTORS.HUNG), before);
});

test("[DA-AC-2.4] [DA-BR-07] đã có khung tay 09:15–09:45 ⇒ bỏ qua hai khung chồng, giữ nguyên khung tay", async () => {
  for (const status of ["available", "booked"]) {
    await sql("delete from work_shifts");
    const { doctor, monday } = await givenMondayShift();
    await sql("delete from slots where doctor_id = $1 and date = $2", [DOCTORS.HUNG, monday]);
    const manual = await insertSlot({ doctorId: DOCTORS.HUNG, date: monday, startTime: "09:15", endTime: "09:45", status });

    const response = await openSlots(doctor, { from: monday, to: monday });

    assertOpened(response, { created: 6, skipped: { past: 0, timeOff: 0, overlap: 2 } });
    assert.deepEqual(await slotRanges(DOCTORS.HUNG, monday), [
      "08:00-08:30", "08:30-09:00", "09:15-09:45", ...MORNING_RANGES.slice(4),
    ]);
    assert.deepEqual(await sql("select status from slots where id = $1", [manual]), [{ status }]);
  }
});

test("[DA-AC-2.5] [DA-BR-01] đã có khung 08:00–08:30 ⇒ khung 08:30–09:00 chạm biên vẫn được tạo", async () => {
  const { doctor, monday } = await givenMondayShift();
  await insertSlot({ doctorId: DOCTORS.HUNG, date: monday, startTime: "08:00", endTime: "08:30" });

  const response = await openSlots(doctor, { from: monday, to: monday });

  assertOpened(response, { created: 7, skipped: { past: 0, timeOff: 0, overlap: 1 } });
  assert.deepEqual(await slotRanges(DOCTORS.HUNG, monday), MORNING_RANGES);
});

test("[DA-FR-011] [DA-BR-18] khung tay ngược giờ 10:00–09:00 ⇒ chỉ khung 10:00–10:30 bị bỏ qua vì chồng", async () => {
  const { doctor, monday } = await givenMondayShift();
  await insertSlot({ doctorId: DOCTORS.HUNG, date: monday, startTime: "10:00", endTime: "09:00" });

  const response = await openSlots(doctor, { from: monday, to: monday });

  assertOpened(response, { created: 7, skipped: { past: 0, timeOff: 0, overlap: 1 } });
  const expected = MORNING_RANGES.filter((range) => range !== "10:00-10:30");
  assert.deepEqual((await slotRanges(DOCTORS.HUNG, monday)).filter((range) => range !== "10:00-09:00"), expected);
});

test("[DA-FR-011] [DA-BR-07] khung giờ của bác sĩ khác hoặc của ngày khác không làm bỏ qua khung nào", async () => {
  const { doctor, monday } = await givenMondayShift();
  await insertSlot({ doctorId: DOCTORS.MAI, date: monday, startTime: "08:00", endTime: "12:00" });
  const tuesday = await shiftDate(monday, 1);
  await insertSlot({ doctorId: DOCTORS.HUNG, date: tuesday, startTime: "08:00", endTime: "12:00" });

  assertOpened(await openSlots(doctor, { from: monday, to: tuesday }), { created: 8 });
});

test("[DA-AC-2.6] [DA-BR-06] [DA-BR-09] hai thứ Hai, ngày đầu nghỉ trọn, ngày sau nghỉ 09:00–10:00 ⇒ 0 và 6 khung", async () => {
  const { doctor, monday } = await givenMondayShift();
  const nextMonday = await shiftDate(monday, 7);
  await insertDayOff({ doctorId: DOCTORS.HUNG, date: monday });
  await insertTimeOff({ doctorId: DOCTORS.HUNG, startsAt: `${nextMonday} 09:00`, endsAt: `${nextMonday} 10:00` });

  const response = await openSlots(doctor, { from: monday, to: nextMonday });

  assertOpened(response, { created: 6, skipped: { past: 0, timeOff: 10, overlap: 0 } });
  assert.deepEqual(await slotRanges(DOCTORS.HUNG, monday), []);
  assert.deepEqual(await slotRanges(DOCTORS.HUNG, nextMonday), [
    ...MORNING_RANGES.slice(0, 2), ...MORNING_RANGES.slice(4),
  ]);
});

test("[DA-AC-2.13] [DA-BR-06] [DA-BR-16] nhân viên mở cho bác sĩ đang nghỉ một phần ⇒ 6 khung, giống bác sĩ tự mở", async () => {
  const results = [];
  for (const [doctorId, as] of [[DOCTORS.MAI, USERS.KHANH], [DOCTORS.QUAN, await doctorUserId(DOCTORS.QUAN)]]) {
    const monday = await nextWeekday(WEEKDAY.MON);
    await insertShift({ doctorId, weekday: WEEKDAY.MON });
    await insertTimeOff({ doctorId, startsAt: `${monday} 09:00`, endsAt: `${monday} 10:00` });
    const body = { from: monday, to: monday, ...(as === USERS.KHANH ? { doctorId } : {}) };

    const response = await openSlots(as, body);

    assertOpened(response, { created: 6, skipped: { past: 0, timeOff: 2, overlap: 0 } });
    results.push(await slotRanges(doctorId, monday));
  }
  assert.deepEqual(results[0], results[1]);
  assert.deepEqual(results[0], [...MORNING_RANGES.slice(0, 2), ...MORNING_RANGES.slice(4)]);
});

test("[DA-AC-2.15] [DA-BR-24] khung vừa giao khoảng nghỉ vừa chồng khung cũ ⇒ chỉ tính là nghỉ", async () => {
  const { doctor, monday } = await givenMondayShift();
  await insertSlot({ doctorId: DOCTORS.HUNG, date: monday, startTime: "09:30", endTime: "10:30" });
  await insertTimeOff({ doctorId: DOCTORS.HUNG, startsAt: `${monday} 09:00`, endsAt: `${monday} 10:00` });

  const response = await openSlots(doctor, { from: monday, to: monday });

  assertOpened(response, { created: 5, skipped: { past: 0, timeOff: 2, overlap: 1 } });
});

// ---------------------------------------------------------------- Hôm nay (DA-BR-17)

const TODAY_SHIFT = Object.freeze({ startTime: "00:00", endTime: "23:59", slotMinutes: 10 });
const TODAY_TOTAL = 143;

/** Số khung 10 phút của hôm nay đã tới giờ bắt đầu, theo đồng hồ của cơ sở dữ liệu. */
async function startedSlotsNow() {
  const [row] = await sql(
    "select floor(extract(epoch from localtimestamp - current_date) / 600)::int + 1 as started",
  );
  return Math.min(row.started, TODAY_TOTAL);
}

/** Mở khung giờ hôm nay; trả số khung đã qua, đã đối chiếu với giờ DB trước và sau lời gọi. */
async function openToday(doctor, today) {
  const before = await startedSlotsNow();
  const response = await openSlots(doctor, { from: today, to: today });
  const after = await startedSlotsNow();
  assert.equal(response.status, 200, response.text);
  const { past } = response.body.data.skipped;
  assert.ok(past >= before && past <= after, `past = ${past}, mong đợi ${before}–${after}`);
  return { ...response.body.data, past };
}

async function givenFullDayShiftToday() {
  const doctor = await doctorUserId(DOCTORS.QUAN);
  const today = await dbDate(0);
  const [{ weekday }] = await sql("select extract(isodow from current_date)::int as weekday");
  await insertShift({ doctorId: DOCTORS.QUAN, weekday, ...TODAY_SHIFT });
  await sql("delete from slots where doctor_id = $1", [DOCTORS.QUAN]); // bỏ khung giờ mẫu của hôm nay
  return { doctor, today };
}

test("[DA-AC-2.7] [DA-BR-08] [DA-BR-17] mở cho hôm nay ⇒ chỉ tạo khung chưa tới giờ theo đồng hồ DB", async () => {
  const { doctor, today } = await givenFullDayShiftToday();

  const { past, created, skipped } = await openToday(doctor, today);

  assert.equal(created, TODAY_TOTAL - past);
  assert.deepEqual(skipped, { past, timeOff: 0, overlap: 0 });
  assert.equal((await slotRanges(DOCTORS.QUAN, today)).length, created);
});

test("[DA-AC-2.15] [DA-BR-24] hôm nay nghỉ trọn ngày ⇒ khung đã qua giờ chỉ tính là đã qua, phần còn lại là nghỉ", async () => {
  const { doctor, today } = await givenFullDayShiftToday();
  await insertDayOff({ doctorId: DOCTORS.QUAN, date: today });
  await insertSlot({ doctorId: DOCTORS.QUAN, date: today, startTime: "00:00", endTime: "23:59" });

  const { past, created, skipped } = await openToday(doctor, today);

  assert.equal(created, 0);
  assert.deepEqual(skipped, { past, timeOff: TODAY_TOTAL - past, overlap: 0 });
});

test("[DA-AC-2.7] [DA-BR-08] [DA-BR-17] khoảng ngày bắt đầu từ hôm qua ⇒ 400 cả yêu cầu, không tạo gì", async () => {
  const { doctor } = await givenFullDayShiftToday();
  const body = { from: await dbDate(-1), to: await dbDate(1) };
  const message = "Chỉ mở được khung giờ từ hôm nay trở đi";
  await assertRejectedUnchanged([DOCTORS.QUAN], () => openSlots(doctor, body), 400, message);
});

// ---------------------------------------------------------------- Giới hạn, quyền và tác động (T025)

test("[DA-AC-2.8] [DA-BR-08] khoảng ngày ngược, dài hơn 31 ngày hoặc sai định dạng ⇒ 400, không tạo gì", async () => {
  const { doctor, monday } = await givenMondayShift();
  const cases = [
    [{ from: monday, to: await shiftDate(monday, -1) }, "Ngày cuối không được trước ngày đầu"],
    [{ from: monday, to: await shiftDate(monday, 31) }, "Khoảng ngày tối đa 31 ngày"],
    [{ from: monday }, INVALID_DATE],
    [{ to: monday }, INVALID_DATE],
    [{ from: "2027-02-30", to: monday }, INVALID_DATE],
    [{ from: monday, to: "04/01/2027" }, INVALID_DATE],
  ];
  for (const [body, message] of cases) {
    await assertRejectedUnchanged([DOCTORS.HUNG], () => openSlots(doctor, body), 400, message);
  }
});

test("[DA-FR-013] [DA-BR-08] khoảng đúng 31 ngày tính cả hai đầu ⇒ được nhận", async () => {
  const { doctor, monday } = await givenMondayShift();
  assertOpened(await openSlots(doctor, { from: monday, to: await shiftDate(monday, 30) }), { created: 5 * 8 });
});

test("[DA-AC-2.9] khoảng ngày không trùng ca nào ⇒ 200, báo không có ca và không tạo gì", async () => {
  const { doctor, monday } = await givenMondayShift();
  const before = await snapshotDoctor(DOCTORS.HUNG);

  const response = await openSlots(doctor, { from: await shiftDate(monday, 1), to: await shiftDate(monday, 6) });

  assertOpened(response, { created: 0, hasShift: false });
  assert.deepEqual(await snapshotDoctor(DOCTORS.HUNG), before);
});

test("[DA-FR-014] [DA-BR-05] có ca nhưng giờ nghỉ chiếm hết ⇒ không khung nào, vẫn báo có ca", async () => {
  const { doctor, monday } = await givenMondayShift({ breaks: [{ startTime: "08:00", endTime: "12:00" }] });
  assertOpened(await openSlots(doctor, { from: monday, to: monday }), { created: 0, hasShift: true });
});

test("[DA-AC-2.11] [DA-BR-15] có bệnh nhân chờ phù hợp ⇒ mở khung giờ không gửi đề xuất nào", async () => {
  const { doctor, monday } = await givenMondayShift();
  await insertWaiting({ patientId: PATIENT_IDS.LINH, specializationId: 1, doctorId: DOCTORS.HUNG });

  assertOpened(await openSlots(doctor, { from: monday, to: monday }), { created: 8 });

  assert.deepEqual(await sql("select * from appointment_offers"), []);
  assert.deepEqual(await sql("select status from waitlist_entries"), [{ status: "waiting" }]);
});

test("[DA-AC-2.12] [DA-BR-16] bác sĩ A hoặc bệnh nhân mở khung giờ cho bác sĩ B ⇒ 403, không tạo gì", async () => {
  const monday = await nextWeekday(WEEKDAY.MON);
  await insertShift({ doctorId: DOCTORS.MAI, weekday: WEEKDAY.MON });
  const body = { doctorId: DOCTORS.MAI, from: monday, to: monday };
  for (const as of [await doctorUserId(DOCTORS.HUNG), USERS.AN]) {
    await assertRejectedUnchanged([DOCTORS.HUNG, DOCTORS.MAI], () => openSlots(as, body), 403, "Không đủ quyền");
  }
});

test("[DA-AC-2.14] [DA-BR-16] nhân viên không nêu bác sĩ ⇒ 400, nêu bác sĩ không tồn tại ⇒ 404, không tạo gì", async () => {
  const { monday } = await givenMondayShift();
  const before = await sql("select count(*)::int as count from slots");
  const period = { from: monday, to: monday };

  assertRejected(await openSlots(USERS.MAI, period), 400, "Thiếu bác sĩ");
  assertRejected(await openSlots(USERS.MAI, { ...period, doctorId: 9999 }), 404, "Không tìm thấy bác sĩ");

  assert.deepEqual(await sql("select count(*)::int as count from slots"), before);
});

test("[DA-AC-1.8] [DA-BR-11] sửa rồi xóa ca đã dùng để mở khung giờ ⇒ khung giờ, lịch hẹn giữ nguyên, lần mở sau theo ca mới", async () => {
  const { doctor, shiftId, monday } = await givenMondayShift();
  await openSlots(doctor, { from: monday, to: monday });
  const [slotId] = (await sql("select id from slots where date = $1 and start_time = '11:00'", [monday])).map((s) => s.id);
  assert.equal((await bookSlot(USERS.AN, slotId)).status, 201);
  const { slots, appointments } = await snapshotDoctor(DOCTORS.HUNG);

  const shorter = { weekday: WEEKDAY.MON, startTime: "08:00", endTime: "10:00", slotMinutes: 30 };
  assert.equal((await updateShift(doctor, shiftId, shorter)).status, 200);
  const afterEdit = await snapshotDoctor(DOCTORS.HUNG);
  assert.deepEqual([afterEdit.slots, afterEdit.appointments], [slots, appointments]);
  assert.ok((await availableSlotIds()).length > 0);

  const nextMonday = await shiftDate(monday, 7);
  assertOpened(await openSlots(doctor, { from: nextMonday, to: nextMonday }), { created: 4 });
  const beforeDelete = await snapshotDoctor(DOCTORS.HUNG);
  assert.equal((await removeShift(doctor, shiftId)).status, 200);
  const afterDelete = await snapshotDoctor(DOCTORS.HUNG);
  assert.deepEqual([afterDelete.slots, afterDelete.appointments], [beforeDelete.slots, beforeDelete.appointments]);
});

test("[DA-FR-014] gặp lỗi giữa chừng khi mở khung giờ ⇒ 500 an toàn, không giữ lại khung nào", async () => {
  const { doctor, monday } = await givenMondayShift();
  await sql("alter table slots add constraint tmp_reject_eleven check (start_time <> '11:00') not valid");
  try {
    await assertRejectedUnchanged(
      [DOCTORS.HUNG], () => openSlots(doctor, { from: monday, to: monday }), 500, "Lỗi máy chủ",
    );
  } finally {
    await sql("alter table slots drop constraint tmp_reject_eleven");
  }
});

test("[DA-FR-002] [DA-BR-16] bác sĩ gửi kèm doctorId của chính mình khi mở khung giờ ⇒ được nhận", async () => {
  const { doctor, monday } = await givenMondayShift();
  assertOpened(await openSlots(doctor, { doctorId: DOCTORS.HUNG, from: monday, to: monday }), { created: 8 });
});
