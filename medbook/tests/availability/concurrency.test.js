// F04 — Nhiều yêu cầu cùng lúc trên lịch của một bác sĩ.
// Mỗi tình huống có một ca tất định (giữ khóa bác sĩ cho tới khi mọi yêu cầu đều đang chờ) và nhiều lượt chạy đua thật.

const { test, assert, useServer, sql, USERS, PATIENT_IDS } = require("../helpers/harness");
const { withTransaction } = require("../../src/db/pool");
const doctorRepository = require("../../src/repositories/doctorRepository");
const {
  CONCURRENT_ROUNDS, DOCTORS, WEEKDAY, bookSlot, cancelTimeOff, createShift, declareTimeOff, doctorUserId, getOverview,
  insertShift, insertSlot, insertTimeOff, nextWeekday, openSlots, shiftDate, updateShift, waitForLockWaiters,
} = require("../helpers/availability");

useServer();

const statuses = (responses) => responses.map((response) => response.status).sort();

/** Bắt mọi yêu cầu cùng đứng chờ khóa bác sĩ rồi thả ra, để chắc chắn chúng thật sự chạy đua. */
async function raceOnDoctorLock(doctorId, senders) {
  let pending;
  await withTransaction(async (client) => {
    await doctorRepository.lockForSchedule(client, doctorId);
    pending = senders.map((send) => send());
    await waitForLockWaiters(senders.length);
  });
  return Promise.all(pending);
}

// ---------------------------------------------------------------- Hai ca chồng giờ (T018)

const EARLY = Object.freeze({ weekday: WEEKDAY.TUE, startTime: "08:00", endTime: "12:00" });
const LATE = Object.freeze({ weekday: WEEKDAY.TUE, startTime: "10:00", endTime: "14:00" });

async function assertOneShiftSaved(responses) {
  assert.deepEqual(statuses(responses), [201, 409], responses.map((r) => r.text).join(" | "));
  const winner = responses.find((response) => response.status === 201).body.data;
  const loser = responses.find((response) => response.status === 409);
  assert.deepEqual(loser.body, {
    error: `Ca bị chồng giờ với ca ${winner.startTime}–${winner.endTime} cùng thứ`,
  });
  assert.deepEqual(await sql("select id from work_shifts"), [{ id: winner.id }]);
}

test("[DA-AC-1.9] [DA-BR-02] hai yêu cầu thêm ca chồng nhau cùng chờ khóa ⇒ đúng một ca được lưu, một 409", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);

  const responses = await raceOnDoctorLock(DOCTORS.HUNG, [
    () => createShift(doctor, EARLY),
    () => createShift(USERS.MAI, { ...LATE, doctorId: DOCTORS.HUNG }),
  ]);

  await assertOneShiftSaved(responses);
});

test("[DA-AC-1.9] [DA-BR-02] lặp nhiều lượt thêm hai ca chồng nhau ⇒ lượt nào cũng một 201, một 409, không 500", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  for (let round = 0; round < CONCURRENT_ROUNDS; round += 1) {
    await sql("delete from work_shifts");
    const pair = round % 2 === 0 ? [EARLY, LATE] : [LATE, EARLY];
    await assertOneShiftSaved(await Promise.all(pair.map((shift) => createShift(doctor, shift))));
  }
});

// ---------------------------------------------------------------- Mở cùng khoảng ngày (T026)

const SLOTS_PER_DAY = 8;

/** Số cặp khung giờ chồng nhau của bác sĩ từ ngày `date` trở đi. */
async function overlappingPairs(doctorId, date) {
  const [row] = await sql(
    `select count(*)::int as pairs from slots a join slots b
       on b.doctor_id = a.doctor_id and b.date = a.date and b.id > a.id
      and a.start_time < b.end_time and b.start_time < a.end_time
     where a.doctor_id = $1 and a.date >= $2`,
    [doctorId, date],
  );
  return row.pairs;
}

async function assertOpenedOnce(responses, { date, expected }) {
  assert.deepEqual(statuses(responses), responses.map(() => 200), responses.map((r) => r.text).join(" | "));
  const created = responses.map((response) => response.body.data.created).sort((a, b) => a - b);
  assert.deepEqual(created, [0, expected]);
  assert.equal(await overlappingPairs(DOCTORS.HUNG, date), 0);
  const [row] = await sql(
    "select count(*)::int as count from slots where doctor_id = $1 and date >= $2",
    [DOCTORS.HUNG, date],
  );
  assert.equal(row.count, expected);
}

test("[DA-AC-2.10] [DA-BR-07] hai yêu cầu mở cùng khoảng ngày cùng chờ khóa ⇒ kết quả như mở một lần", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const date = await nextWeekday(WEEKDAY.MON);
  await insertShift({ doctorId: DOCTORS.HUNG, weekday: WEEKDAY.MON });
  const period = { from: date, to: await shiftDate(date, 7) };

  const responses = await raceOnDoctorLock(DOCTORS.HUNG, [
    () => openSlots(doctor, period),
    () => openSlots(USERS.MAI, { ...period, doctorId: DOCTORS.HUNG }),
  ]);

  await assertOpenedOnce(responses, { date, expected: 2 * SLOTS_PER_DAY });
});

test("[DA-AC-2.10] [DA-BR-07] lặp nhiều lượt mở đồng thời ⇒ không lượt nào có khung giờ trùng hay chồng nhau", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const date = await nextWeekday(WEEKDAY.MON);
  await insertShift({ doctorId: DOCTORS.HUNG, weekday: WEEKDAY.MON });
  for (let round = 0; round < CONCURRENT_ROUNDS; round += 1) {
    await sql("delete from slots where doctor_id = $1 and date >= $2", [DOCTORS.HUNG, date]);
    const responses = await Promise.all([1, 2].map(() => openSlots(doctor, { from: date, to: date })));
    await assertOpenedOnce(responses, { date, expected: SLOTS_PER_DAY });
  }
});

// ---------------------------------------------------------------- Đặt lịch × khai nghỉ (T033)

const NINE = Object.freeze({ startTime: "09:00", endTime: "09:30" });

/** Chỉ hai kết quả hợp lệ: đặt được và được liệt kê, hoặc bị từ chối và không có lịch hẹn nào. */
async function assertBookedAndListedOrRefused({ booking, declaration, slotId }) {
  assert.equal(declaration.status, 201, declaration.text);
  const active = await sql(
    "select id from appointments where slot_id = $1 and status in ('booked', 'confirmed')", [slotId],
  );
  const listed = declaration.body.data.affectedAppointments.map((item) => item.appointmentId);
  assert.deepEqual(listed, active.map((row) => row.id), "có lịch hẹn lọt vào khoảng nghỉ mà không được báo");
  if (booking.status === 201) assert.deepEqual(listed, [booking.body.data.id]);
  else assert.deepEqual([booking.status, booking.body], [409, { error: "Khung giờ đã được đặt" }]);
}

test("[DA-AC-3.7] [DA-BR-09] khoảng nghỉ đang được lưu ⇒ lượt đặt lịch phải chờ rồi bị từ chối", async () => {
  const date = await nextWeekday(WEEKDAY.MON);
  const slotId = await insertSlot({ doctorId: DOCTORS.HUNG, date, ...NINE });
  let booking;

  await withTransaction(async (client) => {
    await doctorRepository.lockForSchedule(client, DOCTORS.HUNG);
    booking = bookSlot(USERS.AN, slotId);
    await waitForLockWaiters(1);
    await client.query(
      "insert into time_off (doctor_id, starts_at, ends_at, created_by) values ($1, $2::date, $2::date + 1, $3)",
      [DOCTORS.HUNG, date, USERS.MAI],
    );
  });

  const response = await booking;
  assert.deepEqual([response.status, response.body], [409, { error: "Khung giờ đã được đặt" }]);
  assert.deepEqual(await sql("select 1 from appointments where slot_id = $1", [slotId]), []);
});

test("[DA-AC-3.7] [DA-BR-09] lịch hẹn đang được lưu ⇒ lượt khai nghỉ phải chờ rồi liệt kê lịch hẹn đó", async () => {
  const date = await nextWeekday(WEEKDAY.MON);
  const slotId = await insertSlot({ doctorId: DOCTORS.HUNG, date, ...NINE });
  let declaration;

  await withTransaction(async (client) => {
    await doctorRepository.lockBySlot(client, slotId);
    declaration = declareTimeOff(USERS.MAI, { doctorId: DOCTORS.HUNG, startDate: date });
    await waitForLockWaiters(1);
    await client.query("insert into appointments (patient_id, slot_id) values ($1, $2)", [PATIENT_IDS.AN, slotId]);
  });

  const response = await declaration;
  assert.equal(response.status, 201, response.text);
  assert.equal(response.body.data.affectedAppointments.length, 1);
});

test("[DA-AC-3.7] [DA-BR-09] 20 lượt đặt lịch và khai nghỉ cùng lúc ⇒ không lượt nào bỏ sót lịch hẹn", async () => {
  const date = await nextWeekday(WEEKDAY.MON);
  for (let round = 0; round < CONCURRENT_ROUNDS; round += 1) {
    const day = await shiftDate(date, round);
    const slotId = await insertSlot({ doctorId: DOCTORS.HUNG, date: day, ...NINE });
    const declare = () => declareTimeOff(USERS.MAI, { doctorId: DOCTORS.HUNG, startDate: day });
    // Đảo thứ tự gửi để cả hai bên đều có lượt đến trước.
    const [booking, declaration] = round % 2 === 0
      ? await Promise.all([bookSlot(USERS.AN, slotId), declare()])
      : (await Promise.all([declare(), bookSlot(USERS.AN, slotId)])).reverse();
    await assertBookedAndListedOrRefused({ booking, declaration, slotId });
  }
});

// ---------------------------------------------------------------- Cùng khai, cùng hủy, cùng sửa (T033)

test("[DA-FR-033] [DA-BR-22] hai người cùng hủy một khoảng nghỉ ⇒ một lần thành công, người hủy khớp lần đó", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const date = await nextWeekday(WEEKDAY.MON);
  for (let round = 0; round < CONCURRENT_ROUNDS; round += 1) {
    const day = await shiftDate(date, round);
    const id = await insertTimeOff({ doctorId: DOCTORS.HUNG, startsAt: `${day} 09:00`, endsAt: `${day} 10:00` });

    const responses = await Promise.all([
      cancelTimeOff(doctor, id), cancelTimeOff(USERS.LAN, id, { doctorId: DOCTORS.HUNG }),
    ]);

    assert.deepEqual(statuses(responses), [200, 409], responses.map((r) => r.text).join(" | "));
    assert.deepEqual(responses.find((r) => r.status === 409).body, { error: "Khoảng nghỉ đã bị hủy" });
    const winner = responses[0].status === 200 ? doctor : USERS.LAN;
    assert.deepEqual(await sql("select cancelled_by from time_off where id = $1", [id]), [{ cancelled_by: winner }]);
  }
});

test("[DA-FR-017] [DA-BR-20] 20 lượt hai yêu cầu khai cùng một khoảng nghỉ ⇒ một 201, một 409, một dòng còn hiệu lực", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const date = await nextWeekday(WEEKDAY.MON);
  for (let round = 0; round < CONCURRENT_ROUNDS; round += 1) {
    const startDate = await shiftDate(date, round);

    const responses = await Promise.all([
      declareTimeOff(doctor, { startDate }), declareTimeOff(USERS.MAI, { startDate, doctorId: DOCTORS.HUNG }),
    ]);

    assert.deepEqual(statuses(responses), [201, 409], responses.map((r) => r.text).join(" | "));
    assert.deepEqual(responses.find((r) => r.status === 409).body, { error: "Khoảng nghỉ này đã được khai" });
    const rows = await sql("select 1 from time_off where starts_at = $1::date and status = 'active'", [startDate]);
    assert.equal(rows.length, 1);
  }
});

test("[DA-FR-008] [DA-BR-26] hai lần sửa cùng một ca đồng thời ⇒ cả hai thành công, ca cuối nguyên vẹn theo một yêu cầu", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const id = await insertShift({ doctorId: DOCTORS.HUNG, weekday: WEEKDAY.MON });
  const versions = [
    { weekday: 1, startTime: "08:00", endTime: "12:00", slotMinutes: 30, breaks: [{ startTime: "10:00", endTime: "10:15" }] },
    { weekday: 2, startTime: "13:00", endTime: "17:00", slotMinutes: 20, breaks: [{ startTime: "15:00", endTime: "15:30" }] },
  ];
  for (let round = 0; round < CONCURRENT_ROUNDS; round += 1) {
    const responses = await Promise.all([
      updateShift(doctor, id, versions[0]), updateShift(USERS.MAI, id, { ...versions[1], doctorId: DOCTORS.HUNG }),
    ]);

    assert.deepEqual(statuses(responses), [200, 200], responses.map((r) => r.text).join(" | "));
    const { shifts } = (await getOverview(doctor)).body.data;
    assert.equal(shifts.length, 1);
    const matching = versions.filter((version) => JSON.stringify({ id, ...version }) === JSON.stringify(shifts[0]));
    assert.equal(matching.length, 1, `ca bị trộn: ${JSON.stringify(shifts[0])}`);
  }
});
