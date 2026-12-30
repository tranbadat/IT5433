// F04 — DA-US-1: ca làm việc hằng tuần; kèm quyền chung và lỗi an toàn của /api/availability.

const { test, assert, useServer, api, dbDate, sql, USERS } = require("../helpers/harness");
const {
  DOCTORS, WEEKDAY, assertRejected, assertRejectedUnchanged, bookSlot, createShift, doctorUserId, getOverview,
  insertShift, nextWeekday, removeShift, snapshotDoctor, updateShift,
} = require("../helpers/availability");

useServer();

const ENDPOINTS = [
  ["GET", "/api/availability"],
  ["POST", "/api/availability/shifts"],
  ["PUT", "/api/availability/shifts/1"],
  ["DELETE", "/api/availability/shifts/1"],
  ["POST", "/api/availability/slots"],
  ["POST", "/api/availability/time-off"],
  ["POST", "/api/availability/time-off/1/cancel"],
];
const BROKEN_JSON = '{"weekday": 1,';
const HUGE_USER_ID = "99999999999"; // vượt giới hạn integer nên PostgreSQL báo lỗi không lường trước

// ---------------------------------------------------------------- Quyền chung và lỗi an toàn (DA-R-16)

test("[DA-FR-002] [DA-FR-028] bệnh nhân gọi bất kỳ endpoint lịch nào ⇒ 403, thiếu tài khoản ⇒ 401", async () => {
  for (const [method, path] of ENDPOINTS) {
    const body = method === "GET" || method === "DELETE" ? undefined : { doctorId: DOCTORS.HUNG };
    assertRejected(await api(method, path, { as: USERS.AN, body }), 403, "Không đủ quyền");
    assertRejected(await api(method, path, { body }), 401, "Thiếu tài khoản demo");
  }
});

test("[DA-FR-030] body không phải JSON hợp lệ ⇒ 400 tiếng Việt, không lưu gì", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const before = await snapshotDoctor(DOCTORS.HUNG);

  for (const path of ["/api/availability/shifts", "/api/availability/time-off"]) {
    const response = await api("POST", path, { as: doctor, rawBody: BROKEN_JSON });
    assertRejected(response, 400, "Dữ liệu gửi lên không đọc được");
  }

  assert.deepEqual(await snapshotDoctor(DOCTORS.HUNG), before);
});

test("[DA-FR-030] body khai nén sai hoặc kiểu nén không hỗ trợ ⇒ thông báo tiếng Việt, không lộ lỗi giải nén", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const rawBody = JSON.stringify({ weekday: WEEKDAY.MON, startTime: "08:00", endTime: "12:00" });

  for (const [encoding, status] of [["gzip", 400], ["deflate", 400], ["unknown", 415]]) {
    const response = await api("POST", "/api/availability/shifts", {
      as: doctor, rawBody, headers: { "Content-Encoding": encoding },
    });
    assertRejected(response, status, "Dữ liệu gửi lên không đọc được");
  }
  assert.deepEqual(await sql("select id from work_shifts"), []);
});

test("[DA-FR-030] đường dẫn mã hóa hỏng ⇒ 400 tiếng Việt, không lộ thông báo của Express", async () => {
  const response = await api("DELETE", "/api/availability/shifts/%E0%A4%A", { as: USERS.MAI });
  assertRejected(response, 400, "Dữ liệu gửi lên không đọc được");
});

test("[DA-FR-030] lỗi không lường trước ⇒ 500 'Lỗi máy chủ', không lộ PostgreSQL", async () => {
  const response = await api("GET", "/api/availability", { as: HUGE_USER_ID });
  assertRejected(response, 500, "Lỗi máy chủ");
});

test("[DA-FR-029] endpoint cũ giữ nguyên thông báo lỗi JSON và lỗi máy chủ như trước", async () => {
  const broken = await api("POST", "/api/slots", { as: USERS.MAI, rawBody: BROKEN_JSON });
  assert.equal(broken.status, 400);
  assert.match(broken.body.error, /JSON/);
  const unexpected = await api("GET", "/api/slots", { as: HUGE_USER_ID });
  assert.equal(unexpected.status, 500);
  assert.match(unexpected.body.error, /out of range/);
});

// ---------------------------------------------------------------- Khai ca (T016)

const MORNING = Object.freeze({
  weekday: WEEKDAY.MON, startTime: "08:00", endTime: "12:00", slotMinutes: 30, breaks: [],
});
const INVALID_TIME = "Giờ không hợp lệ, dùng dạng HH:MM";
const END_BEFORE_START = "Giờ kết thúc phải sau giờ bắt đầu";
const INVALID_LENGTH = "Độ dài lượt khám phải là số nguyên từ 10 đến 120 phút và không dài hơn ca";
const SHIFT_NOT_FOUND = "Không tìm thấy ca làm việc";

async function shiftsOf(doctorId) {
  const response = await getOverview(USERS.MAI, { doctorId });
  assert.equal(response.status, 200, response.text);
  return response.body.data.shifts;
}

/** Yêu cầu do bác sĩ Hùng gửi phải bị từ chối 400/409 và lịch của bác sĩ không đổi. */
const rejectShift = (doctor, body, status, message) =>
  assertRejectedUnchanged([DOCTORS.HUNG], () => createShift(doctor, body), status, message);

test("[DA-AC-1.1] bác sĩ thêm ca thứ Hai 08:00–12:00, lượt 30 phút ⇒ 201 và hiện đúng khi xem lại", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);

  const created = await createShift(doctor, MORNING);

  assert.equal(created.status, 201, created.text);
  assert.deepEqual(created.body, { data: { id: created.body.data.id, ...MORNING } });
  const overview = await getOverview(doctor);
  assert.equal(overview.status, 200);
  assert.deepEqual(overview.body.data.shifts, [created.body.data]);
  assert.deepEqual(overview.body.data.doctor, {
    id: DOCTORS.HUNG, name: "BS. Phạm Mạnh Hùng", specialization: "Tim mạch", room: "A-201",
  });
  assert.equal(overview.body.data.canEdit, true);
});

test("[DA-AC-1.1] lịch tuần sắp theo thứ rồi giờ, giờ nghỉ sắp theo giờ, bỏ trống slotMinutes thì là 30", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const breaks = [{ startTime: "16:00", endTime: "16:15" }, { startTime: "14:00", endTime: "14:15" }];
  await createShift(doctor, { weekday: WEEKDAY.TUE, startTime: "07:00", endTime: "09:00" });
  await createShift(doctor, { weekday: WEEKDAY.MON, startTime: "13:00", endTime: "17:00", breaks });
  await createShift(doctor, MORNING);

  const shifts = await shiftsOf(DOCTORS.HUNG);

  assert.deepEqual(shifts.map((s) => [s.weekday, s.startTime]), [[1, "08:00"], [1, "13:00"], [2, "07:00"]]);
  assert.deepEqual(shifts[1].breaks, [breaks[1], breaks[0]]);
  assert.equal(shifts[2].slotMinutes, 30);
});

test("[DA-AC-1.2] [DA-BR-01] [DA-BR-02] thêm ca 12:00–17:00 chạm biên ca 08:00–12:00 ⇒ được nhận", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  await createShift(doctor, MORNING);

  const next = await createShift(doctor, { ...MORNING, startTime: "12:00", endTime: "17:00" });

  assert.equal(next.status, 201, next.text);
  assert.equal((await shiftsOf(DOCTORS.HUNG)).length, 2);
});

test("[DA-AC-1.2] [DA-BR-01] [DA-BR-02] thêm ca 08:00–12:00 chạm biên ca 12:00–17:00 đã có ⇒ được nhận", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  await createShift(doctor, { ...MORNING, startTime: "12:00", endTime: "17:00" });

  const earlier = await createShift(doctor, MORNING);

  assert.equal(earlier.status, 201, earlier.text);
  assert.equal((await shiftsOf(DOCTORS.HUNG)).length, 2);
});

test("[DA-AC-1.3] [DA-BR-02] thêm hoặc sửa ca thành chồng giờ ca cùng thứ ⇒ 409 nêu ca bị chồng, lịch cũ không đổi", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  await createShift(doctor, MORNING);
  const message = "Ca bị chồng giờ với ca 08:00–12:00 cùng thứ";

  await rejectShift(doctor, { ...MORNING, startTime: "11:30", endTime: "14:00" }, 409, message);

  const other = await createShift(doctor, { ...MORNING, startTime: "13:00", endTime: "17:00" });
  const move = () => updateShift(doctor, other.body.data.id, { ...MORNING, startTime: "11:00", endTime: "17:00" });
  await assertRejectedUnchanged([DOCTORS.HUNG], move, 409, message);
});

test("[DA-AC-1.4] [DA-BR-02] giờ ngược, giờ bằng nhau, giờ sai định dạng hoặc thứ sai ⇒ 400 đúng lý do, không lưu gì", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const cases = [
    [{ startTime: "09:00", endTime: "09:00" }, END_BEFORE_START],
    [{ startTime: "10:00", endTime: "09:00" }, END_BEFORE_START],
    [{ startTime: "25:99" }, INVALID_TIME],
    [{ endTime: "8h30" }, INVALID_TIME],
    [{ endTime: undefined }, INVALID_TIME],
    [{ weekday: 0 }, "Thứ trong tuần không hợp lệ"],
    [{ weekday: 8 }, "Thứ trong tuần không hợp lệ"],
    [{ weekday: "Hai" }, "Thứ trong tuần không hợp lệ"],
    [{ weekday: undefined }, "Thứ trong tuần không hợp lệ"],
  ];
  for (const [change, message] of cases) await rejectShift(doctor, { ...MORNING, ...change }, 400, message);
});

test("[DA-AC-1.5] [DA-BR-03] giờ nghỉ 10:00–10:15 và 11:30–12:00 chạm biên ca ⇒ cả hai được lưu", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const shift = (await createShift(doctor, MORNING)).body.data;
  const breaks = [{ startTime: "10:00", endTime: "10:15" }, { startTime: "11:30", endTime: "12:00" }];

  const updated = await updateShift(doctor, shift.id, { ...MORNING, breaks });

  assert.equal(updated.status, 200, updated.text);
  assert.deepEqual(updated.body.data, { ...shift, breaks });
  assert.deepEqual(await shiftsOf(DOCTORS.HUNG), [{ ...shift, breaks }]);
});

test("[DA-AC-1.6] [DA-BR-03] giờ nghỉ vượt ra ngoài ca, chồng nhau, ngược giờ hoặc sai dạng ⇒ 400, lịch cũ không đổi", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const existing = { startTime: "10:00", endTime: "10:15" };
  const shift = (await createShift(doctor, { ...MORNING, breaks: [existing] })).body.data;
  const cases = [
    [[existing, { startTime: "11:45", endTime: "12:15" }], "Giờ nghỉ 11:45–12:15 nằm ngoài ca 08:00–12:00"],
    [[existing, { startTime: "10:10", endTime: "10:30" }], "Giờ nghỉ 10:10–10:30 chồng với giờ nghỉ 10:00–10:15"],
    [[existing, { startTime: "11:00", endTime: "10:30" }], END_BEFORE_START],
    [[{ startTime: "24:00", endTime: "24:30" }], INVALID_TIME],
    [[null], "Danh sách giờ nghỉ không hợp lệ"],
    ["10:00-10:15", "Danh sách giờ nghỉ không hợp lệ"],
  ];
  for (const [breaks, message] of cases) {
    const update = () => updateShift(doctor, shift.id, { ...MORNING, breaks });
    await assertRejectedUnchanged([DOCTORS.HUNG], update, 400, message);
  }
});

test("[DA-AC-1.6] [DA-BR-03] ba giờ nghỉ mà chỉ cặp sau chồng nhau ⇒ 400 nêu đúng cặp đó, không lưu gì", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const breaks = [
    { startTime: "08:30", endTime: "08:45" },
    { startTime: "10:00", endTime: "10:30" },
    { startTime: "10:15", endTime: "10:45" },
  ];

  await rejectShift(doctor, { ...MORNING, breaks }, 400, "Giờ nghỉ 10:15–10:45 chồng với giờ nghỉ 10:00–10:30");
});

test("[DA-FR-006] [DA-BR-03] sửa ca khiến giờ nghỉ đã có rơi ra ngoài ⇒ 400, ca không đổi", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const breaks = [{ startTime: "11:00", endTime: "11:15" }];
  const shift = (await createShift(doctor, { ...MORNING, breaks })).body.data;

  const shrink = () => updateShift(doctor, shift.id, { ...MORNING, endTime: "11:00", breaks });

  await assertRejectedUnchanged([DOCTORS.HUNG], shrink, 400, "Giờ nghỉ 11:00–11:15 nằm ngoài ca 08:00–11:00");
});

test("[DA-AC-1.7] [DA-BR-04] lượt khám 0, 7, 150 phút, không nguyên hoặc dài hơn ca ⇒ 400 nêu giới hạn", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  for (const slotMinutes of [0, 7, 9, 121, 150, -30, 30.5, "ba mươi"]) {
    await rejectShift(doctor, { ...MORNING, slotMinutes }, 400, INVALID_LENGTH);
  }
  await rejectShift(doctor, { ...MORNING, endTime: "08:20" }, 400, INVALID_LENGTH);

  for (const [weekday, slotMinutes] of [[WEEKDAY.TUE, 10], [WEEKDAY.WED, 120]]) {
    assert.equal((await createShift(doctor, { ...MORNING, weekday, slotMinutes })).status, 201);
  }
});

test("[DA-AC-1.8] [DA-BR-11] sửa rồi xóa ca ⇒ khung giờ và lịch hẹn đã có giữ nguyên", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const date = await nextWeekday(WEEKDAY.MON);
  const shift = (await createShift(doctor, MORNING)).body.data;
  for (const startTime of ["09:00", "11:00"]) {
    const body = { doctorId: DOCTORS.HUNG, date, startTime, endTime: `${startTime.slice(0, 2)}:30` };
    const slot = await api("POST", "/api/slots", { as: USERS.MAI, body });
    if (startTime === "11:00") assert.equal((await bookSlot(USERS.AN, slot.body.data.id)).status, 201);
  }
  const { slots, appointments } = await snapshotDoctor(DOCTORS.HUNG);

  assert.equal((await updateShift(doctor, shift.id, { ...MORNING, endTime: "10:00" })).status, 200);
  assert.deepEqual((await removeShift(doctor, shift.id)).body, { data: { id: shift.id } });

  const after = await snapshotDoctor(DOCTORS.HUNG);
  assert.deepEqual([after.slots, after.appointments], [slots, appointments]);
  assert.deepEqual(after.shifts, []);
});

test("[DA-AC-1.15] [DA-BR-02] ca kết thúc 24:00 ⇒ 400, kết thúc 23:59 ⇒ được lưu", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const evening = { ...MORNING, startTime: "18:00" };

  await rejectShift(doctor, { ...evening, endTime: "24:00" }, 400, INVALID_TIME);

  assert.equal((await createShift(doctor, { ...evening, endTime: "23:59" })).status, 201);
  assert.equal((await shiftsOf(DOCTORS.HUNG))[0].endTime, "23:59");
});

// ---------------------------------------------------------------- Quyền và nhân viên làm thay (T017)

test("[DA-AC-1.10] [DA-BR-16] bác sĩ A thêm, sửa, xóa ca của bác sĩ B ⇒ 403, lịch của cả hai không đổi", async () => {
  const doctorA = await doctorUserId(DOCTORS.HUNG);
  const shiftB = await insertShift({ doctorId: DOCTORS.MAI, weekday: WEEKDAY.MON });
  const forB = { ...MORNING, weekday: WEEKDAY.TUE, doctorId: DOCTORS.MAI };
  const requests = [
    () => createShift(doctorA, forB),
    () => updateShift(doctorA, shiftB, forB),
    () => updateShift(doctorA, shiftB, { ...MORNING, endTime: "10:00" }), // không nêu bác sĩ
    () => updateShift(doctorA, shiftB, { ...MORNING, doctorId: DOCTORS.HUNG }), // nêu chính mình
    () => removeShift(doctorA, shiftB),
    () => removeShift(doctorA, shiftB, `?doctorId=${DOCTORS.MAI}`),
  ];
  for (const send of requests) {
    await assertRejectedUnchanged([DOCTORS.HUNG, DOCTORS.MAI], send, 403, "Không đủ quyền");
  }
});

test("[DA-AC-1.10] [DA-BR-16] bệnh nhân thêm, sửa, xóa ca ⇒ 403, lịch không đổi", async () => {
  const shiftId = await insertShift({ doctorId: DOCTORS.MAI, weekday: WEEKDAY.MON });
  const body = { ...MORNING, weekday: WEEKDAY.TUE, doctorId: DOCTORS.MAI };
  const requests = [
    () => createShift(USERS.AN, body),
    () => updateShift(USERS.AN, shiftId, body),
    () => removeShift(USERS.AN, shiftId, `?doctorId=${DOCTORS.MAI}`),
  ];
  for (const send of requests) await assertRejectedUnchanged([DOCTORS.MAI], send, 403, "Không đủ quyền");
});

test("[DA-AC-1.11] [DA-BR-16] nhân viên thêm, sửa rồi xóa ca cho bác sĩ B ⇒ bác sĩ B thấy đúng, bác sĩ khác không đổi", async () => {
  const doctorB = await doctorUserId(DOCTORS.MAI);
  const breaks = [{ startTime: "10:00", endTime: "10:15" }];
  const others = [DOCTORS.HUNG, DOCTORS.QUAN];
  const before = await Promise.all(others.map(snapshotDoctor));
  const seenByB = async () => (await getOverview(doctorB)).body.data.shifts;

  const created = await createShift(USERS.MAI, { ...MORNING, breaks, doctorId: DOCTORS.MAI });
  assert.equal(created.status, 201, created.text);
  const { id } = created.body.data;
  assert.deepEqual(await seenByB(), [{ id, ...MORNING, breaks }]);

  const changed = { ...MORNING, weekday: WEEKDAY.FRI, slotMinutes: 20 };
  assert.equal((await updateShift(USERS.MAI, id, { ...changed, doctorId: DOCTORS.MAI })).status, 200);
  assert.deepEqual(await seenByB(), [{ id, ...changed }]);

  assert.equal((await removeShift(USERS.MAI, id, `?doctorId=${DOCTORS.MAI}`)).status, 200);
  assert.deepEqual(await seenByB(), []);
  assert.deepEqual(await Promise.all(others.map(snapshotDoctor)), before);
});

test("[DA-AC-1.12] [DA-BR-16] nhân viên thêm ca mà thiếu bác sĩ ⇒ 400, bác sĩ không tồn tại ⇒ 404, không lưu gì", async () => {
  for (const doctorId of [undefined, null, ""]) {
    assertRejected(await createShift(USERS.MAI, { ...MORNING, doctorId }), 400, "Thiếu bác sĩ");
  }
  for (const doctorId of [9999, "abc", 0, -1, "1abc", "99999999999"]) {
    assertRejected(await createShift(USERS.MAI, { ...MORNING, doctorId }), 404, "Không tìm thấy bác sĩ");
  }
  assertRejected(await getOverview(USERS.MAI), 400, "Thiếu bác sĩ");
  assertRejected(await getOverview(USERS.MAI, { doctorId: 9999 }), 404, "Không tìm thấy bác sĩ");
  assert.deepEqual(await sql("select * from work_shifts"), []);
});

test("[DA-AC-1.13] [DA-BR-26] bác sĩ rồi nhân viên cùng sửa một ca ⇒ cả hai thành công, lần gửi sau thay toàn bộ", async () => {
  const doctorB = await doctorUserId(DOCTORS.MAI);
  const id = await insertShift({ doctorId: DOCTORS.MAI, weekday: WEEKDAY.MON });

  const first = await updateShift(doctorB, id, { ...MORNING, breaks: [{ startTime: "10:00", endTime: "10:15" }] });
  const withoutBreaks = { ...MORNING, endTime: "11:00", breaks: undefined, doctorId: DOCTORS.MAI };
  const second = await updateShift(USERS.MAI, id, withoutBreaks);

  assert.deepEqual([first.status, second.status], [200, 200]);
  assert.deepEqual(await shiftsOf(DOCTORS.MAI), [{ id, ...MORNING, endTime: "11:00", breaks: [] }]);
});

test("[DA-FR-008] [DA-BR-26] sửa hoặc xóa ca đã bị xóa, hoặc mã ca không hợp lệ ⇒ 404", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const id = await insertShift({ doctorId: DOCTORS.HUNG, weekday: WEEKDAY.MON });
  assert.equal((await removeShift(doctor, id)).status, 200);

  for (const missing of [id, 9999, "abc", "99999999999"]) {
    assertRejected(await updateShift(doctor, missing, MORNING), 404, SHIFT_NOT_FOUND);
    assertRejected(await removeShift(doctor, missing), 404, SHIFT_NOT_FOUND);
  }
  assert.deepEqual(await shiftsOf(DOCTORS.HUNG), []);
});

test("[DA-AC-1.14] [DA-BR-16] nhân viên sửa, xóa ca mà thiếu bác sĩ ⇒ 400, nêu bác sĩ khác ⇒ 404, ca không đổi", async () => {
  const id = await insertShift({ doctorId: DOCTORS.MAI, weekday: WEEKDAY.MON });
  const changed = { ...MORNING, endTime: "10:00" };
  const doctors = [DOCTORS.HUNG, DOCTORS.MAI];

  await assertRejectedUnchanged(doctors, () => updateShift(USERS.MAI, id, changed), 400, "Thiếu bác sĩ");
  await assertRejectedUnchanged(doctors, () => removeShift(USERS.MAI, id), 400, "Thiếu bác sĩ");
  const asHung = { ...changed, doctorId: DOCTORS.HUNG };
  await assertRejectedUnchanged(doctors, () => updateShift(USERS.MAI, id, asHung), 404, SHIFT_NOT_FOUND);
  const removeAsHung = () => removeShift(USERS.MAI, id, `?doctorId=${DOCTORS.HUNG}`);
  await assertRejectedUnchanged(doctors, removeAsHung, 404, SHIFT_NOT_FOUND);
});

// ---------------------------------------------------------------- Chi tiết hợp đồng mà giao diện dựa vào

test("[DA-FR-026] from, to rỗng hoặc không gửi ⇒ cùng khoảng mặc định: hôm nay và 6 ngày tiếp theo", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const [today, last] = [await dbDate(0), await dbDate(6)];
  for (const params of [{}, { from: "", to: "" }, { from: today, to: "" }, { from: "", to: last }]) {
    const response = await getOverview(doctor, params);
    assert.equal(response.status, 200, response.text);
    assert.deepEqual([response.body.data.from, response.body.data.to], [today, last]);
  }
});

test("[DA-FR-004] [DA-BR-04] [DA-BR-26] sửa ca mà không gửi slotMinutes ⇒ về mặc định 30, không giữ giá trị cũ", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const id = await insertShift({ doctorId: DOCTORS.HUNG, weekday: WEEKDAY.MON, slotMinutes: 60 });

  const updated = await updateShift(doctor, id, { ...MORNING, slotMinutes: undefined });

  assert.deepEqual([updated.status, updated.body.data.slotMinutes], [200, 30]);
});

test("[DA-FR-002] [DA-BR-16] bác sĩ gửi kèm doctorId của chính mình khi thêm, sửa, xóa ca ⇒ được nhận", async () => {
  const doctor = await doctorUserId(DOCTORS.HUNG);
  const body = { ...MORNING, doctorId: DOCTORS.HUNG };
  const created = await createShift(doctor, body);
  assert.equal(created.status, 201, created.text);
  const { id } = created.body.data;
  assert.equal((await updateShift(doctor, id, { ...body, doctorId: String(DOCTORS.HUNG) })).status, 200);
  assert.equal((await removeShift(doctor, id, `?doctorId=${DOCTORS.HUNG}`)).status, 200);
});
