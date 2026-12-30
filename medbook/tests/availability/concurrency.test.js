// F04 — Nhiều yêu cầu cùng lúc trên lịch của một bác sĩ.
// Mỗi tình huống có một ca tất định (giữ khóa bác sĩ cho tới khi mọi yêu cầu đều đang chờ) và nhiều lượt chạy đua thật.

const { test, assert, useServer, api, sql, USERS, PATIENT_IDS } = require("../helpers/harness");
const { withTransaction } = require("../../src/db/pool");
const offerService = require("../../src/services/offerService");
const { blockedByTimeOff } = require("../../src/repositories/timeOffSql");
const doctorRepository = require("../../src/repositories/doctorRepository");
const {
  CONCURRENT_ROUNDS, DOCTORS, WEEKDAY, bookSlot, cancelTimeOff, createShift, declareTimeOff, doctorUserId, getOverview,
  insertAppointment, insertOffer, insertShift, insertSlot, insertTimeOff, insertWaiting, nextWeekday, openSlots,
  runConcurrently, shiftDate, updateShift, waitForLockWaiters,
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

// ---------------------------------------------------------------- Đồng ý đề xuất × khai nghỉ (T041)

const TIM_MACH = 1;
const acceptOffer = (as, id) => api("POST", `/api/offers/${id}/accept`, { as, body: {} });

async function givenPendingOffer(date) {
  await sql("delete from appointment_offers");
  await sql("delete from waitlist_entries");
  const slotId = await insertSlot({ doctorId: DOCTORS.HUNG, date, ...NINE });
  const waitlistEntryId = await insertWaiting({ patientId: PATIENT_IDS.LINH, specializationId: TIM_MACH });
  const offerId = await insertOffer({ slotId, waitlistEntryId, patientId: PATIENT_IDS.LINH });
  return { slotId, offerId };
}

test("[DA-AC-4.3] khoảng nghỉ đang được lưu ⇒ lượt đồng ý đề xuất phải chờ rồi bị từ chối", async () => {
  const date = await nextWeekday(WEEKDAY.MON);
  const { slotId, offerId } = await givenPendingOffer(date);
  let accepting;

  await withTransaction(async (client) => {
    await doctorRepository.lockForSchedule(client, DOCTORS.HUNG);
    accepting = acceptOffer(USERS.LINH, offerId);
    await waitForLockWaiters(1);
    await client.query(
      "insert into time_off (doctor_id, starts_at, ends_at, created_by) values ($1, $2::date, $2::date + 1, $3)",
      [DOCTORS.HUNG, date, USERS.MAI],
    );
  });

  const response = await accepting;
  assert.deepEqual([response.status, response.body], [409, { error: "Khung giờ đã được đặt" }]);
  assert.deepEqual(await sql("select 1 from appointments where slot_id = $1", [slotId]), []);
  assert.deepEqual(await sql("select status from appointment_offers"), [{ status: "superseded" }]);
});

test("[DA-AC-4.3] 20 lượt đồng ý đề xuất và khai nghỉ cùng lúc ⇒ hoặc có lịch và được liệt kê, hoặc bị từ chối", async () => {
  const date = await nextWeekday(WEEKDAY.MON);
  for (let round = 0; round < CONCURRENT_ROUNDS; round += 1) {
    const day = await shiftDate(date, round);
    const { slotId, offerId } = await givenPendingOffer(day);
    const declare = () => declareTimeOff(USERS.MAI, { doctorId: DOCTORS.HUNG, startDate: day });
    const [accepting, declaration] = round % 2 === 0
      ? await Promise.all([acceptOffer(USERS.LINH, offerId), declare()])
      : (await Promise.all([declare(), acceptOffer(USERS.LINH, offerId)])).reverse();

    assert.equal(declaration.status, 201, declaration.text);
    const active = await sql("select id from appointments where slot_id = $1", [slotId]);
    const listed = declaration.body.data.affectedAppointments.map((item) => item.appointmentId);
    assert.deepEqual(listed, active.map((row) => row.id));
    const [offer] = await sql("select status from appointment_offers where id = $1", [offerId]);
    if (accepting.status === 201) assert.deepEqual([listed.length, offer.status], [1, "accepted"]);
    else assert.deepEqual([accepting.status, listed.length, offer.status], [409, 0, "superseded"]);
  }
});

// ---------------------------------------------------------------- Trộn nhiều luồng (T041)

const MIX_ROUNDS = 15;
const POOL_SIZE = 10; // mặc định của pg

const updateSlot = (id, body) => api("PUT", `/api/slots/${id}`, { as: USERS.MAI, body });

/** Dữ liệu cho một lượt trộn trong một ngày riêng: khung trống, khung có lịch hẹn, đề xuất còn hạn và quá hạn. */
async function givenMixedDay(date) {
  await sql("delete from appointment_offers");
  await sql("delete from waitlist_entries");
  const slotAt = (startTime, endTime) => insertSlot({ doctorId: DOCTORS.HUNG, date, startTime, endTime });
  const waiting = (patientId) => insertWaiting({ patientId, specializationId: TIM_MACH });
  const free = await slotAt("08:00", "08:30");
  const taken = await slotAt("08:30", "09:00");
  const offered = await slotAt("09:00", "09:30");
  const expired = await slotAt("09:30", "10:00");
  const outside = await slotAt("20:00", "20:30");
  const appointmentId = await insertAppointment({ slotId: taken, patientId: PATIENT_IDS.AN });
  const offerId = await insertOffer({
    slotId: offered, waitlistEntryId: await waiting(PATIENT_IDS.LINH), patientId: PATIENT_IDS.LINH,
  });
  await insertOffer({
    slotId: expired, waitlistEntryId: await waiting(PATIENT_IDS.HUY), patientId: PATIENT_IDS.HUY, expiresInMinutes: -1,
  });
  await waiting(PATIENT_IDS.NHI);
  return { date, free, taken, outside, appointmentId, offerId };
}

function mixedOperations({ date, free, taken, outside, appointmentId, offerId }) {
  const forHung = { doctorId: DOCTORS.HUNG };
  return [
    () => bookSlot(USERS.NAM, free),
    () => api("POST", `/api/appointments/${appointmentId}/cancel`, { as: USERS.AN, body: {} }),
    () => acceptOffer(USERS.LINH, offerId),
    () => offerService.sweepExpiredOffers().then(() => ({ status: 200 })),
    () => declareTimeOff(USERS.MAI, { ...forHung, startDate: date, startTime: "08:00", endTime: "10:00" }),
    () => openSlots(USERS.MAI, { ...forHung, from: date, to: date }),
    () => updateSlot(outside, { startTime: "09:15", endTime: "09:45" }),
    () => updateSlot(taken, { status: "available" }),
    () => api("POST", "/api/slots", { as: USERS.MAI, body: { ...forHung, date, startTime: "09:00", endTime: "09:30" } }),
  ];
}

test("[DA-FR-020] [DA-BR-14] trộn đặt, hủy, đồng ý, quét hết hạn, khai nghỉ, mở và sửa khung giờ ⇒ không 500, không vi phạm bất biến", async () => {
  const date = await nextWeekday(WEEKDAY.MON);
  for (const weekday of Object.values(WEEKDAY)) await insertShift({ doctorId: DOCTORS.HUNG, weekday });

  for (let round = 0; round < MIX_ROUNDS; round += 1) {
    const operations = mixedOperations(await givenMixedDay(await shiftDate(date, round)));
    const offset = round % operations.length; // đổi luồng đến trước ở mỗi lượt
    const rotated = [...operations.slice(offset), ...operations.slice(0, offset)];

    const responses = await Promise.all(rotated.map((send) => send()));

    assert.deepEqual(responses.filter((r) => r.status >= 500).map((r) => r.text), []);
    const offersOnBlocked = await sql(
      `select f.id from appointment_offers f join slots s on s.id = f.slot_id
       where f.status = 'pending' and f.expires_at > now() and ${blockedByTimeOff("s")}`,
    );
    assert.deepEqual(offersOnBlocked, [], `lượt ${round}: còn đề xuất mở trên khung bị khóa`);
    const inconsistent = await sql(
      `select s.id from slots s join appointments a on a.slot_id = s.id and a.status in ('booked', 'confirmed')
       where s.status = 'available'`,
    );
    assert.deepEqual(inconsistent, [], `lượt ${round}: khung trống mà đang có lịch hẹn`);
  }
});

test("[DA-FR-029] nhiều yêu cầu sửa và tạo khung giờ hơn số kết nối của pool ⇒ tất cả hoàn tất, không treo", async () => {
  const date = await nextWeekday(WEEKDAY.MON);
  const slotId = await insertSlot({ doctorId: DOCTORS.HUNG, date, ...NINE });

  const responses = await runConcurrently(POOL_SIZE * 2, (index) => (index % 2 === 0
    ? updateSlot(slotId, { status: "available" })
    : api("POST", "/api/slots", { as: USERS.MAI, body: { doctorId: DOCTORS.HUNG, date, ...NINE } })));

  assert.deepEqual([...new Set(statuses(responses))], [200, 201]);
});

// Phải giữ khóa "for share": khóa ngoại slots.doctor_id tự xin "for key share", vốn cũng chờ "for update".
// Giữ "for update" ở đây thì test vẫn xanh dù createSlot không hề khóa bác sĩ.
test("[DA-FR-011] [DA-BR-07] bác sĩ đang bị khóa ⇒ lượt nhân viên tạo tay khung giờ phải chờ rồi mới được lưu", async () => {
  const date = await nextWeekday(WEEKDAY.MON);
  const body = { doctorId: DOCTORS.HUNG, date, ...NINE };

  let pending;
  await withTransaction(async (client) => {
    await client.query("select id from doctors where id = $1 for share", [DOCTORS.HUNG]);
    pending = api("POST", "/api/slots", { as: USERS.MAI, body });
    await waitForLockWaiters(1);
  });
  const response = await pending;

  assert.equal(response.status, 201, response.text);
  assert.deepEqual(await sql("select id from slots where doctor_id = $1 and date = $2", [DOCTORS.HUNG, date]), [
    { id: response.body.data.id },
  ]);
});
