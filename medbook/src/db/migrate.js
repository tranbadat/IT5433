const { pool } = require("./pool");

/** Bỏ rồi thêm lại ràng buộc trong cùng một lần gửi, nên không có lúc nào bảng thiếu ràng buộc. */
async function migrateDoctorAccounts() {
  await pool.query(`
    alter table users add column if not exists doctor_id integer references doctors(id);
    alter table users drop constraint if exists users_role_check;
    alter table users add constraint users_role_check check (
      role in ('patient', 'staff') or (role = 'doctor' and doctor_id is not null)
    );
  `);
}

async function migrateWorkShifts() {
  await pool.query(`
    -- Khoảng một phần tử int4range(x, x, '[]') thay cho phép so "=" để không cần extension btree_gist.
    -- Ngày 2000-01-01 chỉ để đổi giờ thành thời điểm cho kiểu khoảng.
    create table if not exists work_shifts (
      id serial primary key,
      doctor_id integer not null references doctors(id),
      weekday smallint not null check (weekday between 1 and 7),
      start_time time not null,
      end_time time not null,
      slot_minutes integer not null default 30 check (slot_minutes between 10 and 120),
      check (end_time > start_time),
      check (end_time - start_time >= slot_minutes * interval '1 minute'),
      constraint work_shifts_no_overlap exclude using gist (
        int4range(doctor_id, doctor_id, '[]') with &&,
        int4range(weekday, weekday, '[]') with &&,
        tsrange(date '2000-01-01' + start_time, date '2000-01-01' + end_time) with &&
      )
    );

    create table if not exists shift_breaks (
      id serial primary key,
      shift_id integer not null references work_shifts(id) on delete cascade,
      start_time time not null,
      end_time time not null,
      check (end_time > start_time),
      constraint shift_breaks_no_overlap exclude using gist (
        int4range(shift_id, shift_id, '[]') with &&,
        tsrange(date '2000-01-01' + start_time, date '2000-01-01' + end_time) with &&
      )
    );
  `);
}

async function migrateTimeOff() {
  await pool.query(`
    create table if not exists time_off (
      id serial primary key,
      doctor_id integer not null references doctors(id),
      starts_at timestamp not null,
      ends_at timestamp not null,
      reason varchar(200),
      status varchar(20) not null default 'active' check (status in ('active', 'cancelled')),
      created_by integer not null references users(id),
      created_at timestamptz not null default now(),
      cancelled_by integer references users(id),
      cancelled_at timestamptz,
      check (ends_at > starts_at),
      constraint time_off_cancel_recorded check (
        (status = 'active' and cancelled_by is null and cancelled_at is null)
        or (status = 'cancelled' and cancelled_by is not null and cancelled_at is not null)
      )
    );

    create unique index if not exists one_active_time_off_per_period
      on time_off(doctor_id, starts_at, ends_at)
      where status = 'active';
  `);
}

async function migrate() {
  await pool.query(`
    create table if not exists patients (
      id serial primary key,
      name varchar(150) not null,
      phone varchar(30) not null
    );

    create table if not exists users (
      id serial primary key,
      name varchar(150) not null,
      email varchar(150) unique not null,
      demo_password varchar(80) not null default 'demo123',
      role varchar(20) not null check (role in ('patient', 'staff')),
      patient_id integer references patients(id)
    );

    alter table users add column if not exists demo_password varchar(80) not null default 'demo123';

    create table if not exists specializations (
      id serial primary key,
      name varchar(120) unique not null
    );

    create table if not exists doctors (
      id serial primary key,
      name varchar(150) not null,
      title varchar(150) not null,
      room varchar(50) not null,
      specialization_id integer not null references specializations(id)
    );

    create table if not exists slots (
      id serial primary key,
      doctor_id integer not null references doctors(id),
      date date not null,
      start_time time not null,
      end_time time not null,
      status varchar(20) not null default 'available' check (status in ('available', 'booked'))
    );

    create table if not exists appointments (
      id serial primary key,
      patient_id integer not null references patients(id),
      slot_id integer not null references slots(id),
      status varchar(20) not null default 'booked' check (status in ('booked', 'confirmed', 'cancelled')),
      type varchar(20) not null default 'in_person' check (type in ('in_person', 'online')),
      created_at timestamptz not null default now()
    );

    create unique index if not exists one_active_appointment_per_slot
      on appointments(slot_id)
      where status in ('booked', 'confirmed');

    create table if not exists waitlist_entries (
      id serial primary key,
      patient_id integer not null references patients(id),
      specialization_id integer not null references specializations(id),
      doctor_id integer references doctors(id),
      priority varchar(10) not null check (priority in ('urgent', 'high', 'normal')),
      status varchar(20) not null default 'waiting' check (status in ('waiting', 'left', 'fulfilled')),
      created_at timestamptz not null default now()
    );

    create unique index if not exists one_active_waitlist_entry
      on waitlist_entries(patient_id, specialization_id, coalesce(doctor_id, 0))
      where status = 'waiting';

    create table if not exists appointment_offers (
      id serial primary key,
      slot_id integer not null references slots(id),
      waitlist_entry_id integer not null references waitlist_entries(id),
      patient_id integer not null references patients(id),
      status varchar(20) not null default 'pending'
        check (status in ('pending', 'accepted', 'declined', 'expired', 'superseded')),
      created_at timestamptz not null default now(),
      expires_at timestamptz not null
    );

    create unique index if not exists one_pending_offer_per_slot
      on appointment_offers(slot_id)
      where status = 'pending';

    create unique index if not exists one_pending_offer_per_patient
      on appointment_offers(patient_id)
      where status = 'pending';

  `);

  // F04: đặt sau cùng vì các bảng này tham chiếu tới doctors và users.
  await migrateDoctorAccounts();
  await migrateWorkShifts();
  await migrateTimeOff();
}

if (require.main === module) {
  migrate()
    .then(() => pool.end())
    .catch((error) => {
      console.error(error);
      pool.end().finally(() => process.exit(1));
    });
}

module.exports = { migrate };
