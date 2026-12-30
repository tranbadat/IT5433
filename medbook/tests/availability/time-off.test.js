// F04 — DA-US-3: khoảng nghỉ của bác sĩ.

const { test, assert, useServer, sql, USERS } = require("../helpers/harness");
const { pool, withTransaction } = require("../../src/db/pool");
const doctorRepository = require("../../src/repositories/doctorRepository");
const slotRepository = require("../../src/repositories/slotRepository");
const {
  DOCTORS, WEEKDAY, nextWeekday, shiftDate, insertTimeOff, insertDayOff, insertSlot, waitForLockWaiters,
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
