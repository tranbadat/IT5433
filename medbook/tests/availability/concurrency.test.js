// F04 — Nhiều yêu cầu cùng lúc trên lịch của một bác sĩ.
// Mỗi tình huống có một ca tất định (giữ khóa bác sĩ cho tới khi mọi yêu cầu đều đang chờ) và nhiều lượt chạy đua thật.

const { test, assert, useServer, sql, USERS } = require("../helpers/harness");
const { withTransaction } = require("../../src/db/pool");
const doctorRepository = require("../../src/repositories/doctorRepository");
const {
  CONCURRENT_ROUNDS, DOCTORS, WEEKDAY, createShift, doctorUserId, waitForLockWaiters,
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
