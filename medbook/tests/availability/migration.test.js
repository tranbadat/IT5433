// F04 — Nâng cấp cơ sở dữ liệu và dữ liệu mẫu: bảng mới, tài khoản bác sĩ, ràng buộc lớp cuối.
// Test ở tệp này không gắn DA-AC vì không đi qua API.

const { test, assert, useServer, api, sql, USERS, DEMO_PASSWORD } = require("../helpers/harness");
const { migrateAndSeed } = require("../../server");
const { DOCTORS, DOCTOR_EMAILS, WEEKDAY, doctorUserId, insertShift, insertTimeOff } = require("../helpers/availability");

useServer();

// Cấu trúc trước khi có F04 của những bảng mà migration mới sửa hoặc tham chiếu tới.
const OLD_SCHEMA = `
  drop schema public cascade; create schema public;
  create table patients (id serial primary key, name varchar(150) not null, phone varchar(30) not null);
  create table users (
    id serial primary key,
    name varchar(150) not null,
    email varchar(150) unique not null,
    demo_password varchar(80) not null default 'demo123',
    role varchar(20) not null check (role in ('patient', 'staff')),
    patient_id integer references patients(id)
  );
  insert into patients (id, name, phone) values (50, 'Bệnh nhân cũ', '0909 999 999');
  insert into users (id, name, email, role, patient_id) values
    (50, 'Bệnh nhân cũ', 'cu@medbook.local', 'patient', 50),
    (51, 'Nhân viên cũ', 'cu.staff@medbook.local', 'staff', null);
`;

/** Chạy một câu lệnh phải bị cơ sở dữ liệu chặn; trả mã lỗi PostgreSQL. */
async function rejectedCode(run) {
  try {
    await run();
  } catch (error) {
    return error.code;
  }
  return null;
}

const usersById = () => sql("select id, name, email, demo_password, role, patient_id from users order by id");

test("[DA-FR-025] nâng cấp từ schema cũ đang có dữ liệu ⇒ dữ liệu cũ còn nguyên, có đủ bảng và vai trò mới", async () => {
  await sql(OLD_SCHEMA);
  const before = await usersById();

  await migrateAndSeed();

  const after = await usersById();
  assert.deepEqual(after.filter((user) => user.id === 50 || user.id === 51), before);
  const tables = await sql(
    `select table_name from information_schema.tables
     where table_schema = 'public' and table_name in ('work_shifts', 'shift_breaks', 'time_off') order by 1`,
  );
  assert.deepEqual(tables.map((row) => row.table_name), ["shift_breaks", "time_off", "work_shifts"]);
  assert.equal(after.filter((user) => user.role === "doctor").length, 6);
});

test("[DA-FR-025] chạy lại migrate và seed ⇒ không lỗi, ca, khoảng nghỉ và số tài khoản không đổi", async () => {
  await insertShift({
    doctorId: DOCTORS.HUNG, weekday: WEEKDAY.MON, breaks: [{ startTime: "10:00", endTime: "10:15" }],
  });
  await insertTimeOff({ doctorId: DOCTORS.HUNG, startsAt: "2030-01-07 09:00", endsAt: "2030-01-07 10:00" });
  const read = async () => ({
    users: await sql("select * from users order by id"),
    lastUserId: await sql("select last_value from users_id_seq"),
    shifts: await sql("select * from work_shifts"),
    breaks: await sql("select * from shift_breaks"),
    timeOff: await sql("select * from time_off"),
  });
  const before = await read();

  await migrateAndSeed();
  await migrateAndSeed();

  assert.deepEqual(await read(), before);
});

test("[DA-FR-035] dữ liệu mẫu có sáu tài khoản bác sĩ, mỗi tài khoản gắn đúng một bác sĩ và đăng nhập được", async () => {
  for (const [doctorId, email] of Object.entries(DOCTOR_EMAILS)) {
    const [account] = await sql(
      `select u.role, u.doctor_id, u.name = d.name as "sameName"
       from users u join doctors d on d.id = u.doctor_id where u.email = $1`,
      [email],
    );
    assert.deepEqual(account, { role: "doctor", doctor_id: Number(doctorId), sameName: true });
    const login = await api("POST", "/api/demo-login", { body: { email, password: DEMO_PASSWORD } });
    assert.equal(login.status, 200, email);
  }
});

test("[DA-FR-035] tài khoản bác sĩ đã được sửa ⇒ nạp lại dữ liệu mẫu không ghi đè", async () => {
  const id = await doctorUserId(DOCTORS.HUNG);
  await sql("update users set name = 'Tên mới', demo_password = 'khac' where id = $1", [id]);

  await migrateAndSeed();

  const [account] = await sql("select name, demo_password from users where id = $1", [id]);
  assert.deepEqual(account, { name: "Tên mới", demo_password: "khac" });
});

test("[DA-FR-035] tài khoản bác sĩ đã đổi email ⇒ nạp lại dữ liệu mẫu không tạo tài khoản thứ hai", async () => {
  const id = await doctorUserId(DOCTORS.HUNG);
  await sql("update users set email = 'hung.moi@medbook.local' where id = $1", [id]);

  await migrateAndSeed();

  const accounts = await sql("select id, email from users where doctor_id = $1", [DOCTORS.HUNG]);
  assert.deepEqual(accounts, [{ id, email: "hung.moi@medbook.local" }]);
});

test("[DA-FR-035] tài khoản bác sĩ mẫu đã bị xóa ⇒ nạp lại dữ liệu mẫu tạo lại đúng một tài khoản", async () => {
  await sql("delete from users where doctor_id = $1", [DOCTORS.HUNG]);

  await migrateAndSeed();

  const accounts = await sql("select email from users where doctor_id = $1", [DOCTORS.HUNG]);
  assert.deepEqual(accounts, [{ email: DOCTOR_EMAILS[DOCTORS.HUNG] }]);
});

test("[DA-BR-16] cơ sở dữ liệu chặn vai trò lạ và tài khoản bác sĩ không gắn bác sĩ", async () => {
  const insertUser = (email, role, doctorId) =>
    sql("insert into users (name, email, role, doctor_id) values ('X', $1, $2, $3)", [email, role, doctorId]);

  assert.equal(await rejectedCode(() => insertUser("a@x", "admin", null)), "23514");
  assert.equal(await rejectedCode(() => insertUser("b@x", "doctor", null)), "23514");
  assert.equal(await rejectedCode(() => insertUser("c@x", "doctor", DOCTORS.MAI)), null);
});

test("[DA-BR-02] cơ sở dữ liệu chặn ca chồng giờ và ca ngược giờ, nhận ca chạm biên, khác thứ, khác bác sĩ", async () => {
  const base = { doctorId: DOCTORS.HUNG, weekday: WEEKDAY.MON };
  await insertShift({ ...base, startTime: "08:00", endTime: "12:00" });

  const overlapping = { ...base, startTime: "11:30", endTime: "14:00" };
  assert.equal(await rejectedCode(() => insertShift(overlapping)), "23P01");
  assert.equal(await rejectedCode(() => insertShift({ ...base, startTime: "15:00", endTime: "15:00" })), "23514");
  assert.equal(await rejectedCode(() => insertShift({ ...base, startTime: "12:00", endTime: "17:00" })), null);
  assert.equal(await rejectedCode(() => insertShift({ ...overlapping, weekday: WEEKDAY.TUE })), null);
  assert.equal(await rejectedCode(() => insertShift({ ...overlapping, doctorId: DOCTORS.MAI })), null);
});

test("[DA-BR-03] cơ sở dữ liệu chặn hai giờ nghỉ chồng nhau trong một ca và xóa giờ nghỉ theo ca", async () => {
  const shiftId = await insertShift({
    doctorId: DOCTORS.HUNG, weekday: WEEKDAY.MON, breaks: [{ startTime: "10:00", endTime: "10:15" }],
  });
  const insertBreak = (startTime, endTime) =>
    sql("insert into shift_breaks (shift_id, start_time, end_time) values ($1, $2, $3)", [shiftId, startTime, endTime]);

  assert.equal(await rejectedCode(() => insertBreak("10:10", "10:30")), "23P01");
  assert.equal(await rejectedCode(() => insertBreak("11:00", "11:00")), "23514");
  assert.equal(await rejectedCode(() => insertBreak("10:15", "10:30")), null);
  await sql("delete from work_shifts where id = $1", [shiftId]);
  assert.deepEqual(await sql("select * from shift_breaks"), []);
});

test("[DA-BR-04] cơ sở dữ liệu chặn lượt khám ngoài 10–120 phút hoặc dài hơn ca, mặc định 30 phút", async () => {
  const base = { doctorId: DOCTORS.HUNG, weekday: WEEKDAY.MON };
  for (const slotMinutes of [0, 7, 9, 121, 150]) {
    assert.equal(await rejectedCode(() => insertShift({ ...base, slotMinutes })), "23514", `${slotMinutes} phút`);
  }
  const shortShift = { ...base, startTime: "08:00", endTime: "08:20", slotMinutes: 30 };
  assert.equal(await rejectedCode(() => insertShift(shortShift)), "23514");
  for (const [weekday, slotMinutes] of [[WEEKDAY.TUE, 10], [WEEKDAY.WED, 120]]) {
    assert.equal(await rejectedCode(() => insertShift({ ...base, weekday, slotMinutes })), null);
  }
  const [row] = await sql(
    `insert into work_shifts (doctor_id, weekday, start_time, end_time)
     values ($1, $2, '08:00', '12:00') returning slot_minutes`,
    [DOCTORS.MAI, WEEKDAY.MON],
  );
  assert.equal(row.slot_minutes, 30);
});

test("[DA-BR-20] cơ sở dữ liệu chặn khoảng nghỉ trùng khớp còn hiệu lực, nhận khoảng chồng và khoảng khai lại sau khi hủy", async () => {
  const base = { doctorId: DOCTORS.HUNG, startsAt: "2030-01-07 09:00", endsAt: "2030-01-07 10:00" };
  await insertTimeOff({ ...base, cancelledBy: USERS.MAI });
  await insertTimeOff(base);

  assert.equal(await rejectedCode(() => insertTimeOff(base)), "23505");
  assert.equal(await rejectedCode(() => insertTimeOff({ ...base, endsAt: "2030-01-07 11:00" })), null);
  assert.equal(await rejectedCode(() => insertTimeOff({ ...base, doctorId: DOCTORS.MAI })), null);
  assert.equal(await rejectedCode(() => insertTimeOff({ ...base, endsAt: base.startsAt })), "23514");
});

test("[DA-BR-22] cơ sở dữ liệu buộc có người khai, và người hủy đi cùng trạng thái đã hủy", async () => {
  const base = { doctorId: DOCTORS.HUNG, startsAt: "2030-01-07 09:00", endsAt: "2030-01-07 10:00" };
  assert.equal(await rejectedCode(() => insertTimeOff({ ...base, createdBy: null })), "23502");
  assert.equal(await rejectedCode(() => insertTimeOff({ ...base, createdBy: 9999 })), "23503");

  const id = await insertTimeOff(base);
  const update = (assignment) => sql(`update time_off set ${assignment} where id = $1`, [id]);
  assert.equal(await rejectedCode(() => update("status = 'cancelled'")), "23514");
  assert.equal(await rejectedCode(() => update("cancelled_by = 2, cancelled_at = now()")), "23514");
  assert.equal(await rejectedCode(() => update("status = 'cancelled', cancelled_by = 2, cancelled_at = now()")), null);
});

test("[DA-FR-025] nạp lại dữ liệu mẫu ở chế độ reset ⇒ xóa sạch ca, giờ nghỉ và khoảng nghỉ", async () => {
  await insertShift({
    doctorId: DOCTORS.HUNG, weekday: WEEKDAY.MON, breaks: [{ startTime: "10:00", endTime: "10:15" }],
  });
  await insertTimeOff({ doctorId: DOCTORS.HUNG, startsAt: "2030-01-07 09:00", endsAt: "2030-01-07 10:00" });

  await migrateAndSeed({ reset: true });

  for (const table of ["work_shifts", "shift_breaks", "time_off"]) {
    assert.deepEqual(await sql(`select * from ${table}`), [], table);
  }
});
