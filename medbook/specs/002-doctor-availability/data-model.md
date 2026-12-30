# Phase 1 Data Model: Quản lý lịch làm việc và thời gian nghỉ của bác sĩ

**Nguồn**: mục Key Entities, DA-FR và DA-BR trong [spec.md](./spec.md); lý do thiết kế trong [research.md](./research.md).

Thay đổi: **ba bảng mới** và **một cột mới** ở `users`. Bảng `slots`, `appointments`, `appointment_offers` không đổi cấu
trúc. Tất cả thêm vào cuối câu lệnh trong `src/db/migrate.js`, chạy lại nhiều lần được.

```mermaid
erDiagram
    DOCTORS ||--o{ USERS : "tài khoản bác sĩ (users.doctor_id)"
    DOCTORS ||--o{ WORK_SHIFTS : "ca hằng tuần"
    WORK_SHIFTS ||--o{ SHIFT_BREAKS : "giờ nghỉ giữa ca"
    DOCTORS ||--o{ TIME_OFF : "khoảng nghỉ"
    USERS ||--o{ TIME_OFF : "người khai, người hủy"
    DOCTORS ||--o{ SLOTS : "đã có"
```

`TIME_OFF` và `SLOTS` không có khóa ngoại với nhau. Quan hệ "bị khóa" được tính khi đọc (DA-R-01).

## 1. `work_shifts` — Ca làm việc

| Cột | Kiểu | Null | Ghi chú |
| --- | --- | :---: | --- |
| `id` | serial | ✗ | PK |
| `doctor_id` | integer | ✗ | FK → `doctors(id)` |
| `weekday` | smallint | ✗ | 1 = thứ Hai … 7 = Chủ nhật (chuẩn ISO) |
| `start_time`, `end_time` | time | ✗ | `end_time > start_time` |
| `slot_minutes` | integer | ✗ | Mặc định 30, từ 10 đến 120, không dài hơn ca |

```sql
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
```

Ngày `2000-01-01` chỉ để đổi giờ thành thời điểm cho kiểu khoảng; giá trị không có ý nghĩa nghiệp vụ.

## 2. `shift_breaks` — Giờ nghỉ giữa ca

```sql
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
```

"Giờ nghỉ nằm trọn trong ca" trải trên hai bảng nên service kiểm. Ca và giờ nghỉ luôn được ghi trong cùng giao dịch, khi đang
giữ khóa bác sĩ.

## 3. `time_off` — Khoảng nghỉ

| Cột | Kiểu | Null | Ghi chú |
| --- | --- | :---: | --- |
| `id` | serial | ✗ | PK |
| `doctor_id` | integer | ✗ | FK → `doctors(id)` |
| `starts_at`, `ends_at` | timestamp | ✗ | Gồm đầu, không gồm cuối; `ends_at > starts_at` |
| `reason` | varchar(200) | ✓ | Lý do, không bắt buộc |
| `status` | varchar(20) | ✗ | `active` (mặc định) hoặc `cancelled` |
| `created_by` | integer | ✗ | FK → `users(id)`; người khai, lấy từ phiên đăng nhập |
| `created_at` | timestamptz | ✗ | `now()`; thời điểm khai |
| `cancelled_by` | integer | ✓ | FK → `users(id)`; người hủy, lấy từ phiên đăng nhập |
| `cancelled_at` | timestamptz | ✓ | Thời điểm hủy |

```sql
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
```

| Người dùng nhập | `starts_at` | `ends_at` |
| --- | --- | --- |
| Trọn ngày 04/01 | `2027-01-04 00:00` | `2027-01-05 00:00` |
| Trọn ngày 04/01 đến 06/01 | `2027-01-04 00:00` | `2027-01-07 00:00` |
| 04/01, 09:00–10:00 | `2027-01-04 09:00` | `2027-01-04 10:00` |

**Vòng đời**:

```text
[*] → active       : khai nghỉ
active → cancelled : hủy khi ends_at còn ở tương lai (một câu cập nhật có điều kiện, ghi luôn người hủy và thời điểm)
cancelled → [*]    : trạng thái cuối
```

"Đã kết thúc" không phải trạng thái lưu, mà là `active` có `ends_at <= localtimestamp`: vẫn khóa slot trong quá khứ, không
hủy được. Sau khi hủy, khai lại đúng khoảng đó được, vì chỉ mục duy nhất chỉ xét dòng `active`.

Hai cột `created_at` và `cancelled_at` là thời điểm thật (`timestamptz`), khác `starts_at` và `ends_at` là giờ trên lịch. Không cột
nào về người khai được cập nhật sau khi thêm. Ảnh hưởng của khóa ngoại tới `users` nằm ở DA-R-21.

## 4. `users` — thêm vai trò bác sĩ

| Thay đổi | Nội dung |
| --- | --- |
| Cột mới `doctor_id` | integer, có thể trống, FK → `doctors(id)` |
| `users_role_check` | Nhận thêm `doctor`, với điều kiện `doctor_id` có giá trị. SQL ở DA-R-07 |

Tài khoản mẫu (mật khẩu `demo123`), chỉ chèn khi email chưa có và bác sĩ đó chưa có tài khoản nào:

| Email | Bác sĩ | `doctor_id` |
| --- | --- | ---: |
| `hung.bs@medbook.local` | BS. Phạm Mạnh Hùng | 1 |
| `mai.bs@medbook.local` | BS. Nguyễn Thu Mai | 2 |
| `quan.bs@medbook.local` | BS. Lê Minh Quân | 3 |
| `tuan.bs@medbook.local` | BS. Hoàng Anh Tuấn | 4 |
| `ha.bs@medbook.local` | BS. Vũ Ngọc Hà | 5 |
| `bao.bs@medbook.local` | BS. Đặng Quốc Bảo | 6 |

Không tạo sẵn ca hay khoảng nghỉ, để dữ liệu mẫu không làm đổi kết quả của test cũ (DA-FR-029).

`resetData()` thêm `time_off, shift_breaks, work_shifts` vào đầu danh sách `truncate`. Mệnh đề `cascade` vốn đã kéo theo ba
bảng này (qua cả `doctors` lẫn `users`), nhưng liệt kê rõ để người đọc không phải suy ra.

## 5. Giá trị suy ra, không lưu

| Giá trị | Cách tính |
| --- | --- |
| Slot bị khóa do nghỉ | `blockedByTimeOff("s")`, DA-R-02 |
| Tình trạng khung giờ (`available`, `booked`, `blocked`, `timeOff`) | DA-R-17 |
| Lịch hẹn bị ảnh hưởng | Lịch hẹn `booked`/`confirmed` có slot thỏa `overlapsTimeOff`. Tính mỗi lần đọc nên tự biến mất khi lịch hẹn hoặc khoảng nghỉ bị hủy (DA-AC-5.3). Tổng quan lấy từ hôm nay (DA-BR-25) |
| Bản lịch cho đồng nghiệp | Dựng từ danh sách trường cho phép, DA-R-22 |

## 6. Quy tắc và nơi chịu trách nhiệm

Mỗi quy tắc có một nơi thực thi chính. Cột cuối là lớp phòng thủ hoặc phần hỗ trợ.

| Mã | Nơi thực thi chính | Lớp cuối hoặc hỗ trợ |
| --- | --- | --- |
| DA-BR-01 | So sánh nửa mở trong `schedule.js` và `timeOffSql.js` | `tsrange` mặc định `[)` |
| DA-BR-02 | `availabilityService` kiểm ca chồng sau khi khóa bác sĩ | `work_shifts_no_overlap`, `check` |
| DA-BR-03 | `availabilityService.validateShift` | `shift_breaks_no_overlap` |
| DA-BR-04 | `availabilityService.validateShift` | `check` và giá trị mặc định của cột |
| DA-BR-05 | `schedule.planSlots` | — |
| DA-BR-06 | `schedule.planSlots` không biết khoảng nghỉ; SQL loại sau | — |
| DA-BR-07 | `availabilityRepository.insertPlannedSlots` | Khóa X trên bác sĩ |
| DA-BR-08 | `availabilityService.openSlots` | — |
| DA-BR-09, 10, 18 | `timeOffSql.js` | — |
| DA-BR-11 | Không có mã nào so slot với ca khi đặt lịch; sửa ca không ghi vào `slots` | — |
| DA-BR-12 | `availabilityService.declareTimeOff` | Khóa S/X |
| DA-BR-13 | `offerService.triggerForSlot` | `timeOffSql.js` |
| DA-BR-14 | `offerRepository.supersedeBlockedByTimeOff`, gọi từ `declareTimeOff` và `slotService.updateSlot` | `acceptOffer` kiểm lại |
| DA-BR-15 | `openSlots` và `cancelTimeOff` không gọi `triggerForSlot` | — |
| DA-BR-16 | `availabilityService.resolveEditableDoctorId`; `cancelAppointment` cho phần lịch hẹn | `requireRole` ở route |
| DA-BR-17 | `current_date`, `localtimestamp` trong repository | — |
| DA-BR-19 | `slotService.createSlot`, `slotService.updateSlot` | — |
| DA-BR-20 | `availabilityService.declareTimeOff`, `cancelTimeOff` | `one_active_time_off_per_period` |
| DA-BR-21 | `availabilityService.resolveViewTarget`, `toColleagueTimeOff` | `requireRole` ở route chặn bệnh nhân |
| DA-BR-22 | `availabilityService.declareTimeOff`, `cancelTimeOff` truyền `user.id` | `created_by not null`, `time_off_cancel_recorded`, khóa ngoại |
| DA-BR-23 | Biểu thức `case` trong `availabilityRepository.listSlotStates` | — |
| DA-BR-24 | `availabilityRepository.insertPlannedSlots` | — |
| DA-BR-25 | `availabilityRepository.listAffectedAppointments` | — |
| DA-BR-26 | `availabilityService.saveShift` thay cả cụm trong một giao dịch | Khóa X trên bác sĩ |
