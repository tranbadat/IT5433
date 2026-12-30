// F04 — DA-US-3: khoảng nghỉ của bác sĩ.

const { test, assert, useServer, api, dbDate, sql, USERS, PATIENT_IDS, SLOTS } = require("../helpers/harness");
const { pool, withTransaction } = require("../../src/db/pool");
const doctorRepository = require("../../src/repositories/doctorRepository");
const slotRepository = require("../../src/repositories/slotRepository");
const {
  DOCTORS, WEEKDAY, assertRejected, assertRejectedUnchanged, availableSlotIds, bookSlot, cancelTimeOff, declareTimeOff,
  doctorUserId, getOverview, insertAppointment, insertDayOff, insertSlot, insertSlots, insertTimeOff, insertWaiting,
  nextWeekday, shiftDate, waitForLockWaiters,
} = require("../helpers/availability");

useServer();

const UNKNOWN_ID = 9999;

const isBlocked = (slotId) => withTransaction((client) => slotRepository.isBlockedByTimeOff(client, slotId));

// ---------------------------------------------------------------- Biểu thức khóa (DA-R-02)

test("[DA-BR-01] [DA-BR-09] [DA-BR-18] nghỉ 09:00–10:00 ⇒ khóa đúng những khung giờ có phần giao", async () => {
  const date = await nextWeekday(WEEKDAY.MON);
  await insertTimeOff({ doctorId: DOCTORS.HUNG, startsAt: `${date} 09:00`, endsAt: `${date} 10:00` });
  const cases = [
    ["09:00", "09:30", true],
    ["09:30", "10:00", true],
    ["08:45", "09:15", true],
    ["09:45", "10:15", true],
    ["08:00", "11:00", true],
    ["09:30", "09:00", true], // ngược giờ: xét theo giờ bắt đầu
    ["09:00", "09:00", true],
    ["08:30", "09:00", false],
    ["10:00", "10:30", false],
    ["10:00", "09:00", false],
    ["08:30", "08:00", false],
  ];
  for (const [startTime, endTime, expected] of cases) {
    const slotId = await insertSlot({ doctorId: DOCTORS.HUNG, date, startTime, endTime });
    assert.equal(await isBlocked(slotId), expected, `${startTime}–${endTime}`);
  }
  const otherDoctor = await insertSlot({ doctorId: DOCTORS.MAI, date, startTime: "09:00", endTime: "09:30" });
  assert.equal(await isBlocked(otherDoctor), false);
});

test("[DA-BR-09] nghỉ trọn ba ngày ⇒ khóa tới khung cuối ngày thứ ba, không khóa khung đầu ngày thứ tư", async () => {
  const date = await nextWeekday(WEEKDAY.MON);
  const lastDate = await shiftDate(date, 2);
  await insertDayOff({ doctorId: DOCTORS.HUNG, date, lastDate });
  const slotAt = (day, startTime, endTime) => insertSlot({ doctorId: DOCTORS.HUNG, date: day, startTime, endTime });

  assert.equal(await isBlocked(await slotAt(lastDate, "00:00", "00:30")), true);
  assert.equal(await isBlocked(await slotAt(lastDate, "23:30", "24:00")), true);
  assert.equal(await isBlocked(await slotAt(await shiftDate(date, 3), "00:00", "00:30")), false);
});

test("[DA-BR-10] khoảng nghỉ đã hủy không khóa, khoảng nghỉ đã qua vẫn khóa, bất kể slots.status", async () => {
  const date = await nextWeekday(WEEKDAY.MON);
  const yesterday = (await sql("select to_char(current_date - 1, 'YYYY-MM-DD') as date"))[0].date;
  await insertDayOff({ doctorId: DOCTORS.HUNG, date, cancelledBy: USERS.MAI });
  await insertDayOff({ doctorId: DOCTORS.HUNG, date: yesterday });

  for (const status of ["available", "booked"]) {
    const range = { doctorId: DOCTORS.HUNG, startTime: "09:00", endTime: "09:30", status };
    assert.equal(await isBlocked(await insertSlot({ ...range, date })), false, status);
    assert.equal(await isBlocked(await insertSlot({ ...range, date: yesterday })), true, status);
  }
});

// ---------------------------------------------------------------- Khóa bác sĩ (DA-R-04)

test("[DA-FR-020] khóa bác sĩ theo mã hoặc theo khung giờ ⇒ trả bác sĩ, trả null khi không có", async () => {
  const date = await nextWeekday(WEEKDAY.MON);
  const slotId = await insertSlot({ doctorId: DOCTORS.TUAN, date, startTime: "09:00", endTime: "09:30" });

  await withTransaction(async (client) => {
    assert.deepEqual(await doctorRepository.lockForSchedule(client, DOCTORS.HUNG), { id: DOCTORS.HUNG });
    assert.equal(await doctorRepository.lockForSchedule(client, UNKNOWN_ID), null);
    assert.deepEqual(await doctorRepository.lockBySlot(client, slotId), { id: DOCTORS.TUAN });
    assert.equal(await doctorRepository.lockBySlot(client, UNKNOWN_ID), null);
  });
  await withTransaction(async (client) => {
    assert.deepEqual(await doctorRepository.lockBySlot(client, slotId, { exclusive: true }), { id: DOCTORS.TUAN });
  });
});

test("[DA-FR-020] hai khóa chia sẻ trên cùng bác sĩ không chặn nhau, khóa độc quyền thì phải chờ", async () => {
  const date = await nextWeekday(WEEKDAY.MON);
  const slotId = await insertSlot({ doctorId: DOCTORS.HUNG, date, startTime: "09:00", endTime: "09:30" });
  const order = [];
  let exclusive;

  await withTransaction(async (client) => {
    await doctorRepository.lockBySlot(client, slotId);
    await withTransaction((other) => doctorRepository.lockBySlot(other, slotId)); // chờ khóa thì treo ở đây
    exclusive = withTransaction(async (other) => {
      await doctorRepository.lockForSchedule(other, DOCTORS.HUNG);
      order.push("exclusive");
    });
    await waitForLockWaiters(1);
    order.push("shared");
  });
  await exclusive;

  assert.deepEqual(order, ["shared", "exclusive"]);
});

test("[DA-FR-020] [DA-BR-09] phải chờ khóa bác sĩ ⇒ bước kiểm nghỉ sau đó thấy khoảng nghỉ vừa được lưu", async () => {
  const date = await nextWeekday(WEEKDAY.MON);
  const slotId = await insertSlot({ doctorId: DOCTORS.HUNG, date, startTime: "09:00", endTime: "09:30" });
  let waiting;

  await withTransaction(async (client) => {
    await doctorRepository.lockForSchedule(client, DOCTORS.HUNG);
    waiting = withTransaction(async (other) => {
      await doctorRepository.lockBySlot(other, slotId);
      return slotRepository.isBlockedByTimeOff(other, slotId);
    });
    await waitForLockWaiters(1);
    await client.query(
      `insert into time_off (doctor_id, starts_at, ends_at, created_by)
       values ($1, $2::date, $2::date + 1, $3)`,
      [DOCTORS.HUNG, date, USERS.MAI],
    );
  });

  assert.equal(await waiting, true);
});

test("[DA-FR-017] withTransaction gặp lỗi ⇒ rollback, ném lại đúng lỗi và trả kết nối về pool", async () => {
  const date = await nextWeekday(WEEKDAY.MON);
  const failure = new Error("dừng giữa chừng");

  await assert.rejects(
    withTransaction(async (client) => {
      await client.query(
        "insert into slots (doctor_id, date, start_time, end_time) values (1, $1, '09:00', '09:30')",
        [date],
      );
      throw failure;
    }),
    (error) => error === failure,
  );

  assert.deepEqual(await sql("select 1 from slots where date = $1", [date]), []);
  assert.equal(pool.idleCount, pool.totalCount);
  assert.equal(await withTransaction(async () => "kết quả"), "kết quả");
});

// ---------------------------------------------------------------- Tác động lên khung giờ (T030)

const SLOT_TAKEN = "Khung giờ đã được đặt";

async function givenHungAndMonday() {
  return { doctor: await doctorUserId(DOCTORS.HUNG), monday: await nextWeekday(WEEKDAY.MON) };
}

async function declared(as, body) {
  const response = await declareTimeOff(as, body);
  assert.equal(response.status, 201, response.text);
  return response.body.data;
}

/** `availableSlots` trong danh sách bác sĩ; là chuỗi theo hợp đồng cũ (HT-GAP-16). */
async function availableCount(doctorId) {
  const response = await api("GET", "/api/doctors", { as: USERS.AN });
  const { availableSlots } = response.body.data.find((doctor) => doctor.id === doctorId);
  assert.equal(typeof availableSlots, "string");
  return Number(availableSlots);
}

/** Khung giờ trong `slotIds` mà bệnh nhân còn thấy, đối chiếu cả hai danh sách khung giờ trống. */
async function stillOffered(doctorId, slotIds) {
  const all = await availableSlotIds();
  const byDoctor = await api("GET", `/api/doctors/${doctorId}/slots`, { as: USERS.AN });
  const doctorIds = byDoctor.body.data.map((slot) => slot.id);
  const visible = slotIds.filter((id) => all.includes(id));
  assert.deepEqual(slotIds.filter((id) => doctorIds.includes(id)), visible, "hai danh sách phải khớp nhau");
  return visible;
}

/** Đặt thẳng khung giờ bị khóa phải nhận đúng lỗi của khung giờ đã có người đặt. */
async function assertBookingRefused(slotIds) {
  const taken = await bookSlot(USERS.AN, SLOTS.BOOKED_BY_APPT1);
  assertRejected(taken, 409, SLOT_TAKEN);
  for (const slotId of slotIds) {
    const response = await bookSlot(USERS.AN, slotId);
    assert.deepEqual([response.status, response.body], [taken.status, taken.body], `khung ${slotId}`);
  }
}

test("[DA-AC-3.1] [DA-BR-09] nghỉ trọn ngày có 8 khung trống ⇒ cả 8 biến mất, số giờ trống giảm 8, đặt thẳng bị từ chối", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const slotIds = await insertSlots({
    doctorId: DOCTORS.HUNG, date: monday,
    ranges: ["08:00-08:30", "08:30-09:00", "09:00-09:30", "09:30-10:00", "10:00-10:30", "10:30-11:00", "11:00-11:30", "11:30-12:00"],
  });
  const countBefore = await availableCount(DOCTORS.HUNG);
  assert.deepEqual(await stillOffered(DOCTORS.HUNG, slotIds), slotIds);

  await declared(doctor, { startDate: monday });

  assert.deepEqual(await stillOffered(DOCTORS.HUNG, slotIds), []);
  assert.equal(await availableCount(DOCTORS.HUNG), countBefore - 8);
  await assertBookingRefused(slotIds);
  assert.deepEqual(await sql("select 1 from appointments where slot_id = any($1)", [slotIds]), []);
});

test("[DA-AC-3.2] [DA-BR-01] nghỉ 09:00–10:00 ⇒ hai khung ở giữa bị khóa, hai khung chạm biên vẫn đặt được", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const slotIds = await insertSlots({
    doctorId: DOCTORS.HUNG, date: monday, ranges: ["08:30-09:00", "09:00-09:30", "09:30-10:00", "10:00-10:30"],
  });

  await declared(doctor, { startDate: monday, startTime: "09:00", endTime: "10:00" });

  assert.deepEqual(await stillOffered(DOCTORS.HUNG, slotIds), [slotIds[0], slotIds[3]]);
  await assertBookingRefused([slotIds[1], slotIds[2]]);
  for (const slotId of [slotIds[0], slotIds[3]]) assert.equal((await bookSlot(USERS.AN, slotId)).status, 201);
});

test("[DA-AC-3.3] [DA-BR-09] khung 08:45–09:15 giao một phần với nghỉ 09:00–10:00 ⇒ không đặt được", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const slotId = await insertSlot({ doctorId: DOCTORS.HUNG, date: monday, startTime: "08:45", endTime: "09:15" });

  await declared(doctor, { startDate: monday, startTime: "09:00", endTime: "10:00" });

  assert.deepEqual(await stillOffered(DOCTORS.HUNG, [slotId]), []);
  await assertBookingRefused([slotId]);
});

test("[DA-AC-3.4] nghỉ từ ngày thứ nhất đến hết ngày thứ ba ⇒ khóa cả ba ngày, ngày thứ tư không ảnh hưởng", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const slotIds = [];
  for (const offset of [0, 1, 2, 3]) {
    const date = await shiftDate(monday, offset);
    slotIds.push(...await insertSlots({ doctorId: DOCTORS.HUNG, date, ranges: ["00:00-00:30", "23:00-23:30"] }));
  }

  const { timeOff } = await declared(doctor, { startDate: monday, endDate: await shiftDate(monday, 2) });

  assert.deepEqual(
    [timeOff.startDate, timeOff.endDate, timeOff.startTime, timeOff.endTime, timeOff.allDay],
    [monday, await shiftDate(monday, 2), null, null, true],
  );
  assert.deepEqual(await stillOffered(DOCTORS.HUNG, slotIds), slotIds.slice(6));
  await assertBookingRefused(slotIds.slice(0, 6));
});

test("[DA-AC-3.12] [DA-BR-18] khung tay ngược giờ ⇒ xét theo giờ bắt đầu: 09:30 bị khóa, 10:00 không ảnh hưởng", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const slotIds = [];
  for (const startTime of ["09:30", "10:00"]) {
    const body = { doctorId: DOCTORS.HUNG, date: monday, startTime, endTime: "09:00" };
    slotIds.push((await api("POST", "/api/slots", { as: USERS.MAI, body })).body.data.id);
  }

  await declared(doctor, { startDate: monday, startTime: "09:00", endTime: "10:00" });

  assert.deepEqual(await stillOffered(DOCTORS.HUNG, slotIds), [slotIds[1]]);
  await assertBookingRefused([slotIds[0]]);
  assert.equal((await bookSlot(USERS.AN, slotIds[1])).status, 201);
});

test("[DA-AC-3.18] [DA-BR-20] nghỉ trọn 100 ngày liền từ ngày mai ⇒ được lưu và khung giờ ngày thứ 100 bị khóa", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const [startDate, endDate] = [await dbDate(1), await dbDate(100)];
  const inside = await insertSlot({ doctorId: DOCTORS.HUNG, date: endDate, startTime: "09:00", endTime: "09:30" });
  const after = await insertSlot({
    doctorId: DOCTORS.HUNG, date: await dbDate(101), startTime: "09:00", endTime: "09:30",
  });

  await declared(doctor, { startDate, endDate });

  assert.deepEqual(await stillOffered(DOCTORS.HUNG, [inside, after]), [after]);
  await assertBookingRefused([inside]);
});

// ---------------------------------------------------------------- Khai và hủy (T031)

const INVALID_DATE = "Ngày không hợp lệ, dùng dạng YYYY-MM-DD";
const INVALID_TIME = "Giờ không hợp lệ, dùng dạng HH:MM";
const TIME_OFF_NOT_FOUND = "Không tìm thấy khoảng nghỉ";
const MAX_REASON = 200;

test("[DA-AC-3.5] [DA-BR-20] ngày hoặc giờ đảo ngược, sai dạng, đã trôi qua, trùng khớp ⇒ từ chối đúng lý do, không lưu gì", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const hours = { startDate: monday, startTime: "09:00", endTime: "10:00" };
  await declared(doctor, hours);
  await declared(doctor, { startDate: monday });
  const cases = [
    [{ startDate: monday, endDate: await shiftDate(monday, -1) }, 400, "Ngày cuối không được trước ngày đầu"],
    [{ ...hours, startTime: "10:00", endTime: "09:00" }, 400, "Giờ kết thúc phải sau giờ bắt đầu"],
    [{ ...hours, startTime: "10:00", endTime: "10:00" }, 400, "Giờ kết thúc phải sau giờ bắt đầu"],
    [{ ...hours, endTime: "24:00" }, 400, INVALID_TIME],
    [{ ...hours, endTime: undefined }, 400, INVALID_TIME],
    [{ ...hours, startTime: undefined }, 400, INVALID_TIME],
    [{ ...hours, endDate: await shiftDate(monday, 1) }, 400, "Nghỉ theo giờ chỉ áp dụng trong một ngày"],
    [{}, 400, INVALID_DATE],
    [{ startDate: "2027-02-30" }, 400, INVALID_DATE],
    [{ startDate: monday, endDate: "mai" }, 400, INVALID_DATE],
    [{ startDate: await dbDate(-1) }, 400, "Khoảng nghỉ đã trôi qua"],
    [{ ...hours, startDate: await dbDate(-1) }, 400, "Khoảng nghỉ đã trôi qua"],
    [hours, 409, "Khoảng nghỉ này đã được khai"],
    [{ startDate: monday, endDate: monday }, 409, "Khoảng nghỉ này đã được khai"],
  ];
  for (const [body, status, message] of cases) {
    await assertRejectedUnchanged([DOCTORS.HUNG], () => declareTimeOff(doctor, body), status, message);
  }
});

test("[DA-FR-016] [DA-BR-20] nghỉ hôm nay đã bắt đầu nhưng chưa hết, nghỉ ngoài ca, khoảng nghỉ chồng nhau ⇒ được nhận", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  await declared(doctor, { startDate: await dbDate(0), startTime: "00:00", endTime: "23:59" });
  await declared(doctor, { startDate: await dbDate(-1), endDate: await dbDate(0) });
  await declared(doctor, { startDate: monday, startTime: "05:00", endTime: "06:00" }); // không có ca nào
  await declared(doctor, { startDate: monday, startTime: "05:30", endTime: "06:30" });
  assert.equal((await sql("select 1 from time_off")).length, 4);
});

test("[DA-FR-016] lý do 200 ký tự ⇒ được nhận nguyên văn, 201 ký tự hoặc không phải chữ ⇒ 400, bỏ trống ⇒ null", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const longest = "ế".repeat(MAX_REASON - 1) + "😀"; // ký tự ngoài BMP vẫn là một ký tự
  const reject = (reason, message) =>
    assertRejectedUnchanged([DOCTORS.HUNG], () => declareTimeOff(doctor, { startDate: monday, reason }), 400, message);

  await reject("a".repeat(MAX_REASON + 1), "Lý do tối đa 200 ký tự");
  await reject({ text: "x" }, "Lý do không hợp lệ");
  await reject("a\u0000b", "Lý do không hợp lệ"); // PostgreSQL không lưu được ký tự NUL

  assert.equal((await declared(doctor, { startDate: monday, reason: longest })).timeOff.reason, longest);
  const next = await shiftDate(monday, 1);
  assert.equal((await declared(doctor, { startDate: next, reason: "   " })).timeOff.reason, null);
});

/** Khung giờ của Hùng 09:00–11:00: [trống, trống, lịch đã đặt, lịch đã xác nhận]. */
async function givenFourSlots(monday) {
  const slotIds = await insertSlots({
    doctorId: DOCTORS.HUNG, date: monday, ranges: ["09:00-09:30", "09:30-10:00", "10:00-10:30", "10:30-11:00"],
  });
  const booked = await insertAppointment({ slotId: slotIds[2], patientId: PATIENT_IDS.AN });
  const confirmed = await insertAppointment({ slotId: slotIds[3], patientId: PATIENT_IDS.LINH, status: "confirmed" });
  return { slotIds, appointmentIds: [booked, confirmed] };
}

test("[DA-AC-3.6] [DA-BR-12] nghỉ trùm hai khung trống và hai lịch hẹn ⇒ nhận nghỉ, giữ lịch hẹn, liệt kê đúng hai lịch", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const { slotIds, appointmentIds } = await givenFourSlots(monday);
  const outside = await insertSlot({ doctorId: DOCTORS.HUNG, date: monday, startTime: "11:00", endTime: "11:30" });
  await insertAppointment({ slotId: outside, patientId: PATIENT_IDS.HUY });

  const result = await declared(doctor, { startDate: monday, startTime: "09:00", endTime: "11:00" });

  assert.deepEqual(result.affectedAppointments, [
    { date: monday, startTime: "10:00", endTime: "10:30" },
    { date: monday, startTime: "10:30", endTime: "11:00" },
  ]);
  assert.deepEqual(await stillOffered(DOCTORS.HUNG, slotIds), []);
  await assertBookingRefused(slotIds);
  const rows = await sql("select status from appointments where id = any($1) order by id", [appointmentIds]);
  assert.deepEqual(rows, [{ status: "booked" }, { status: "confirmed" }]);
  const mine = await api("GET", "/api/my-appointments", { as: USERS.AN });
  assert.ok(mine.body.data.some((item) => item.id === appointmentIds[0] && item.status === "booked"));
});

test("[DA-FR-019] [DA-BR-12] lịch hẹn đã hủy hoặc của bác sĩ khác trong khoảng nghỉ ⇒ không bị liệt kê", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const range = { date: monday, startTime: "09:00", endTime: "09:30" };
  const own = await insertSlot({ doctorId: DOCTORS.HUNG, ...range });
  const other = await insertSlot({ doctorId: DOCTORS.MAI, ...range });
  await insertAppointment({ slotId: own, patientId: PATIENT_IDS.AN, status: "cancelled" });
  await insertAppointment({ slotId: other, patientId: PATIENT_IDS.LINH });

  assert.deepEqual((await declared(doctor, { startDate: monday })).affectedAppointments, []);
});

test("[DA-AC-3.8] [DA-BR-10] hủy khoảng nghỉ ⇒ khung trống đặt lại được, khung bị chặn và khung có lịch hẹn giữ nguyên", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const [free, booked] = await insertSlots({
    doctorId: DOCTORS.HUNG, date: monday, ranges: ["09:00-09:30", "10:00-10:30"],
  });
  const blocked = await insertSlot({
    doctorId: DOCTORS.HUNG, date: monday, startTime: "09:30", endTime: "10:00", status: "booked",
  });
  const appointmentId = await insertAppointment({ slotId: booked, patientId: PATIENT_IDS.LINH });
  const { timeOff } = await declared(doctor, { startDate: monday });
  assert.deepEqual(await stillOffered(DOCTORS.HUNG, [free, blocked, booked]), []);

  const cancelled = await cancelTimeOff(doctor, timeOff.id);

  assert.equal(cancelled.status, 200, cancelled.text);
  assert.deepEqual(await stillOffered(DOCTORS.HUNG, [free, blocked, booked]), [free]);
  await assertBookingRefused([blocked, booked]);
  assert.equal((await bookSlot(USERS.AN, free)).status, 201);
  const [appointment] = await sql("select status, slot_id from appointments where id = $1", [appointmentId]);
  assert.deepEqual(appointment, { status: "booked", slot_id: booked });
});

test("[DA-AC-3.9] [DA-BR-10] [DA-BR-20] hai khoảng nghỉ chồng nhau ⇒ hủy một vẫn khóa, hủy cả hai mới đặt được", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const slotId = await insertSlot({ doctorId: DOCTORS.HUNG, date: monday, startTime: "09:00", endTime: "09:30" });
  const first = (await declared(doctor, { startDate: monday })).timeOff;
  const second = (await declared(doctor, { startDate: monday, startTime: "08:00", endTime: "10:00" })).timeOff;

  assert.equal((await cancelTimeOff(doctor, first.id)).status, 200);
  await assertBookingRefused([slotId]);
  assert.equal((await cancelTimeOff(doctor, second.id)).status, 200);
  assert.equal((await bookSlot(USERS.AN, slotId)).status, 201);
});

test("[DA-AC-3.10] [DA-BR-20] hủy khoảng nghỉ đã hủy, đã kết thúc hoặc không tồn tại ⇒ từ chối đúng lý do, không đổi gì", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const cancelled = await insertDayOff({ doctorId: DOCTORS.HUNG, date: monday, cancelledBy: USERS.MAI });
  const ended = await insertDayOff({ doctorId: DOCTORS.HUNG, date: await dbDate(-1) });
  const cases = [
    [cancelled, 409, "Khoảng nghỉ đã bị hủy"],
    [ended, 409, "Khoảng nghỉ đã kết thúc, không hủy được"],
    [UNKNOWN_ID, 404, TIME_OFF_NOT_FOUND],
    ["abc", 404, TIME_OFF_NOT_FOUND],
  ];
  for (const [id, status, message] of cases) {
    await assertRejectedUnchanged([DOCTORS.HUNG], () => cancelTimeOff(doctor, id), status, message);
  }
});

test("[DA-FR-023] [DA-BR-15] có bệnh nhân chờ phù hợp ⇒ hủy khoảng nghỉ không tạo đề xuất nào", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  await insertSlot({ doctorId: DOCTORS.HUNG, date: monday, startTime: "09:00", endTime: "09:30" });
  await insertWaiting({ patientId: PATIENT_IDS.LINH, specializationId: 1 });
  const { timeOff } = await declared(doctor, { startDate: monday });

  assert.equal((await cancelTimeOff(doctor, timeOff.id)).status, 200);

  assert.deepEqual(await sql("select * from appointment_offers"), []);
});

test("[DA-AC-3.13] [DA-BR-12] [DA-BR-16] nhân viên khai nghỉ cho bác sĩ B ⇒ thấy liên hệ bệnh nhân; bác sĩ B thấy và hủy được", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const [free, busy] = await insertSlots({
    doctorId: DOCTORS.HUNG, date: monday, ranges: ["09:00-09:30", "10:00-10:30"],
  });
  const appointmentId = await insertAppointment({ slotId: busy, patientId: PATIENT_IDS.AN });
  const body = { doctorId: DOCTORS.HUNG, startDate: monday };

  const result = await declared(USERS.KHANH, body);

  assert.deepEqual(result.affectedAppointments, [{
    appointmentId, status: "booked", patientName: "Nguyễn Minh An", patientPhone: "0901 000 001",
    date: monday, startTime: "10:00", endTime: "10:30",
  }]);
  await assertBookingRefused([free]);
  assert.deepEqual(await sql("select status from appointments where id = $1", [appointmentId]), [{ status: "booked" }]);
  const seen = await getOverview(doctor, { from: monday, to: monday });
  assert.deepEqual(seen.body.data.timeOff.map((item) => item.id), [result.timeOff.id]);

  assert.equal((await cancelTimeOff(doctor, result.timeOff.id)).status, 200);
  const again = (await declared(USERS.KHANH, body)).timeOff;
  assert.equal((await cancelTimeOff(USERS.LAN, again.id, { doctorId: DOCTORS.HUNG })).status, 200);
});

// ---------------------------------------------------------------- Quyền, người khai và người hủy (T032)

test("[DA-AC-3.11] [DA-BR-16] bác sĩ A hoặc bệnh nhân khai, hủy nghỉ của bác sĩ B ⇒ 403, lịch bác sĩ B không đổi", async () => {
  const { doctor: doctorA, monday } = await givenHungAndMonday();
  const id = await insertDayOff({ doctorId: DOCTORS.MAI, date: monday });
  const next = await shiftDate(monday, 1);
  const requests = [
    () => declareTimeOff(doctorA, { doctorId: DOCTORS.MAI, startDate: next }),
    () => cancelTimeOff(doctorA, id),
    () => cancelTimeOff(doctorA, id, { doctorId: DOCTORS.MAI }),
    () => cancelTimeOff(doctorA, id, { doctorId: DOCTORS.HUNG }),
    () => declareTimeOff(USERS.AN, { doctorId: DOCTORS.MAI, startDate: next }),
    () => cancelTimeOff(USERS.AN, id, { doctorId: DOCTORS.MAI }),
  ];
  for (const send of requests) {
    await assertRejectedUnchanged([DOCTORS.HUNG, DOCTORS.MAI], send, 403, "Không đủ quyền");
  }
});

test("[DA-AC-3.14] [DA-BR-16] nhân viên khai nghỉ mà thiếu bác sĩ ⇒ 400, bác sĩ không tồn tại ⇒ 404, không lưu gì", async () => {
  const startDate = await nextWeekday(WEEKDAY.MON);
  assertRejected(await declareTimeOff(USERS.MAI, { startDate }), 400, "Thiếu bác sĩ");
  for (const doctorId of [UNKNOWN_ID, "abc"]) {
    assertRejected(await declareTimeOff(USERS.MAI, { startDate, doctorId }), 404, "Không tìm thấy bác sĩ");
  }
  assert.deepEqual(await sql("select * from time_off"), []);
});

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

test("[DA-AC-3.15] [DA-BR-22] Mai khai nghỉ và cố ghi tên người khác ⇒ người khai vẫn là Mai, bác sĩ và nhân viên đều thấy", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const forged = {
    declaredBy: { name: "Lễ tân Lan", role: "staff" }, declaredAt: "2000-01-01T00:00:00.000Z",
    createdBy: USERS.LAN, created_by: USERS.LAN, cancelledBy: USERS.LAN, status: "cancelled",
  };

  const { timeOff } = await declared(USERS.MAI, {
    doctorId: DOCTORS.HUNG, startDate: monday, startTime: "09:00", endTime: "10:00", reason: "Họp khoa", ...forged,
  });

  assert.match(timeOff.declaredAt, ISO_INSTANT);
  assert.ok(Math.abs(Date.now() - Date.parse(timeOff.declaredAt)) < 60_000);
  assert.deepEqual(timeOff, {
    id: timeOff.id, startDate: monday, endDate: monday, startTime: "09:00", endTime: "10:00", allDay: false,
    reason: "Họp khoa", status: "active", canCancel: true,
    declaredBy: { name: "Điều phối viên Mai", role: "staff" }, declaredAt: timeOff.declaredAt,
    cancelledBy: null, cancelledAt: null,
  });
  assert.deepEqual(await sql("select created_by from time_off"), [{ created_by: USERS.MAI }]);
  for (const [as, params] of [[doctor, {}], [USERS.LAN, { doctorId: DOCTORS.HUNG }]]) {
    const overview = await getOverview(as, { ...params, from: monday, to: monday });
    assert.deepEqual(overview.body.data.timeOff, [timeOff]);
  }
});

test("[DA-AC-3.16] [DA-BR-22] bác sĩ hủy khoảng nghỉ do Mai khai, nhân viên hủy lại ⇒ 409, người hủy và thời điểm giữ nguyên", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const slotId = await insertSlot({ doctorId: DOCTORS.HUNG, date: monday, startTime: "09:00", endTime: "09:30" });
  const { timeOff } = await declared(USERS.MAI, { doctorId: DOCTORS.HUNG, startDate: monday });

  const cancelled = await cancelTimeOff(doctor, timeOff.id, { cancelledBy: USERS.LAN });

  assert.equal(cancelled.status, 200, cancelled.text);
  const { cancelledAt } = cancelled.body.data;
  assert.match(cancelledAt, ISO_INSTANT);
  const expected = {
    ...timeOff, status: "cancelled", canCancel: false,
    cancelledBy: { name: "BS. Phạm Mạnh Hùng", role: "doctor" }, cancelledAt,
  };
  assert.deepEqual(cancelled.body.data, expected);

  const again = () => cancelTimeOff(USERS.LAN, timeOff.id, { doctorId: DOCTORS.HUNG });
  await assertRejectedUnchanged([DOCTORS.HUNG], again, 409, "Khoảng nghỉ đã bị hủy");
  const overview = await getOverview(USERS.LAN, { doctorId: DOCTORS.HUNG, from: monday, to: monday });
  assert.deepEqual(overview.body.data.timeOff, [expected]);
  assert.equal((await bookSlot(USERS.AN, slotId)).status, 201);
});

test("[DA-FR-034] [DA-BR-22] danh sách gồm khoảng còn hiệu lực chưa kết thúc và khoảng đã hủy có phần chung với ngày đang xem", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const later = await shiftDate(monday, 30);
  const off = (date, rest = {}) => insertDayOff({ doctorId: DOCTORS.HUNG, date, ...rest });
  const cancelledInside = await off(monday, { cancelledBy: USERS.MAI });
  await off(later, { cancelledBy: USERS.MAI }); // đã hủy, ngoài khoảng xem
  await off(await shiftDate(monday, -1), { cancelledBy: USERS.MAI }); // chỉ chạm biên khoảng xem
  const activeLater = await off(later);
  const ended = await off(await dbDate(-3));
  const idsSeen = async (from, to) =>
    (await getOverview(doctor, { from, to })).body.data.timeOff.map((item) => item.id);

  assert.deepEqual(await idsSeen(monday, monday), [cancelledInside, activeLater]);
  assert.deepEqual(await idsSeen(await dbDate(-3), await dbDate(-3)), [ended, activeLater]);
  const [endedItem] = (await getOverview(doctor, { from: await dbDate(-3), to: await dbDate(-3) })).body.data.timeOff;
  assert.deepEqual([endedItem.status, endedItem.canCancel], ["active", false]);
});

test("[DA-FR-033] [DA-BR-20] [DA-BR-22] khai, hủy rồi khai lại đúng khoảng đó ⇒ hai dòng, mỗi dòng có người khai riêng", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const first = (await declared(USERS.MAI, { doctorId: DOCTORS.HUNG, startDate: monday })).timeOff;
  await cancelTimeOff(USERS.LAN, first.id, { doctorId: DOCTORS.HUNG });

  const second = (await declared(doctor, { startDate: monday })).timeOff;

  const { timeOff } = (await getOverview(doctor, { from: monday, to: monday })).body.data;
  const summary = timeOff.map((item) => [item.id, item.status, item.declaredBy.name, item.cancelledBy?.name ?? null]);
  assert.deepEqual(summary, [
    [first.id, "cancelled", "Điều phối viên Mai", "Lễ tân Lan"],
    [second.id, "active", "BS. Phạm Mạnh Hùng", null],
  ]);
});

test("[DA-AC-3.17] [DA-BR-16] nhân viên hủy nghỉ mà thiếu bác sĩ ⇒ 400, nêu bác sĩ khác hoặc không tồn tại ⇒ 404, vẫn hiệu lực", async () => {
  const monday = await nextWeekday(WEEKDAY.MON);
  const id = await insertDayOff({ doctorId: DOCTORS.MAI, date: monday });
  const cases = [
    [{}, 400, "Thiếu bác sĩ"],
    [{ doctorId: DOCTORS.HUNG }, 404, TIME_OFF_NOT_FOUND],
    [{ doctorId: UNKNOWN_ID }, 404, "Không tìm thấy bác sĩ"],
  ];
  for (const [body, status, message] of cases) {
    await assertRejectedUnchanged([DOCTORS.HUNG, DOCTORS.MAI], () => cancelTimeOff(USERS.MAI, id, body), status, message);
  }
  assert.deepEqual(await sql("select status from time_off where id = $1", [id]), [{ status: "active" }]);
});

test("[DA-FR-002] [DA-BR-16] bác sĩ gửi kèm doctorId của chính mình khi khai và hủy nghỉ ⇒ được nhận", async () => {
  const { doctor, monday } = await givenHungAndMonday();
  const { timeOff } = await declared(doctor, { startDate: monday, doctorId: DOCTORS.HUNG });
  assert.equal((await cancelTimeOff(doctor, timeOff.id, { doctorId: DOCTORS.HUNG })).status, 200);
});
