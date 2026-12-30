// F04 — Nhiều yêu cầu cùng lúc trên lịch của một bác sĩ.
// Mỗi tình huống có một ca tất định (giữ khóa bác sĩ cho tới khi mọi yêu cầu đều đang chờ) và nhiều lượt chạy đua thật.

const { test, assert, useServer, sql, USERS } = require("../helpers/harness");
const { withTransaction } = require("../../src/db/pool");
const doctorRepository = require("../../src/repositories/doctorRepository");
const {
  CONCURRENT_ROUNDS, DOCTORS, WEEKDAY, createShift, doctorUserId, insertShift, nextWeekday, openSlots, shiftDate,
  waitForLockWaiters,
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
