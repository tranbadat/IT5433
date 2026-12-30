# Phase 0 Research: Quản lý lịch làm việc và thời gian nghỉ của bác sĩ

**Đầu vào**: [spec.md](./spec.md) (DA-FR-001…035, DA-BR-01…26, sau clarify vòng 2), constitution v1.1.0, mã nguồn ngày 2026-12-30.

**Quy ước mã**: `DA-R-nn` là quyết định thiết kế trong tài liệu này. "Slot" là khung giờ, "ca" là ca làm việc.

**Cách kiểm chứng**: mục nào ghi *Đã thử* thì đã chạy thật ngày 2026-12-30 trên PostgreSQL 16.16 (container
`medbook-finalterm-db-1`), cơ sở dữ liệu tạm `medbook_plan`, đã xóa sau khi thử. Phần liên quan mã ứng dụng được
thử trên một bản sao dùng một lần ngoài repo; bản sao đó không phải mã bàn giao.

## 1. Quyết định kiến trúc chính

### DA-R-01 — Khóa khung giờ theo khoảng nghỉ bằng cách nào

DA-BR-10 yêu cầu trạng thái khóa phụ thuộc khoảng nghỉ còn hiệu lực và giờ hiện tại của slot, không phụ thuộc
`slots.status`. Ba nơi hiện tự đổi `slots.status` mà không biết gì về khoảng nghỉ: hủy lịch
(`appointmentService.cancelAppointment`), nạp dữ liệu mẫu (`seed.js`) và nhân viên sửa slot.

**Phương án A — Ghi trạng thái vào slot khi khai nghỉ.** Khai nghỉ đổi mọi slot giao nhau sang `booked`, hủy nghỉ thì
trả lại. Truy vấn đọc không đổi. Nhược điểm: hủy lịch và khởi động lại ghi đè mất khóa ngay; khi hủy nghỉ không biết
slot nào vốn bị nhân viên chặn (DA-AC-3.8) hay còn bị khoảng nghỉ khác trùm (DA-AC-3.9).

**Phương án B — Suy ra khi đọc bằng một biểu thức SQL dùng chung.** Khoảng nghỉ nằm ở bảng `time_off`. Mọi nơi cần
biết slot có bị khóa không đều ghép cùng một mệnh đề `exists (…)`. Không ghi gì vào `slots`.

**Phương án C — Bảng `slot_blocks` do trigger duy trì.** Trigger trên `time_off` và `slots` ghi cặp (slot, khoảng nghỉ).
Đọc nhanh, nhưng luật nghiệp vụ nằm trong trigger, trái lựa chọn của ADR-003, và thêm một dữ liệu suy ra nữa phải giữ
đồng bộ.

Thang 1 (kém) đến 5 (tốt). Trọng số ưu tiên tính đúng và dễ bảo trì, vì đây là bài tập nhóm có dữ liệu nhỏ.

| Tiêu chí | Trọng số | A | B | C |
| --- | ---: | ---: | ---: | ---: |
| Đúng khi hủy lịch, khởi động lại, hủy nghỉ | 35% | 1 | 5 | 4 |
| Đơn giản (ít bảng, ít tệp, dễ giải thích) | 25% | 4 | 4 | 2 |
| Không chạm hợp đồng và bảng cũ | 20% | 2 | 5 | 3 |
| Dễ kiểm thử | 10% | 3 | 5 | 2 |
| Tốc độ đọc | 10% | 5 | 4 | 5 |
| **Tổng** | 100% | **2,55** | **4,65** | **3,20** |

**Quyết định: B.** A không đạt DA-AC-3.8, 3.9, 4.1 và 4.5 nên bị loại dù điểm ra sao. C đúng nhưng nặng hơn nhu cầu.

*Đã thử*: sau khi chạy lại migrate và seed, slot mẫu 6 có `status = 'available'` nhưng biểu thức vẫn trả "bị khóa".

### DA-R-02 — Biểu thức khóa duy nhất

Đặt trong `src/repositories/timeOffSql.js`. Tham số là **bí danh bảng do mã viết sẵn**, không bao giờ là giá trị người
dùng, nên không trái nguyên tắc IV. Đây là cùng kiểu với `slotSelect(where)` đang có.

```js
// Slot ngược giờ (kết thúc ≤ bắt đầu) được xét như một điểm tại giờ bắt đầu (DA-BR-18).
function effectiveEnd(a) {
  return `greatest(${a}.date + ${a}.end_time, ${a}.date + ${a}.start_time + interval '1 microsecond')`;
}
function overlapsTimeOff(a) {
  return `o.doctor_id = ${a}.doctor_id and o.status = 'active'
      and o.starts_at < ${effectiveEnd(a)} and o.ends_at > ${a}.date + ${a}.start_time`;
}
function blockedByTimeOff(a) {
  return `exists (select 1 from time_off o where ${overlapsTimeOff(a)})`;
}
```

| Nơi dùng | Cách ghép |
| --- | --- |
| `slotRepository.listAvailable`, `listAvailableByDoctor` | `${bookable("s")}` trong `where`: còn trống, từ hôm nay, và không bị khóa do nghỉ |
| `doctorRepository.searchDoctors` (`availableSlots`) | cùng `bookable("s")` trong `count(…) filter (where …)` |
| Đặt lịch, `triggerForSlot`, `acceptOffer`, `POST /slots`, `PUT /slots/:id` | `slotRepository.isBlockedByTimeOff(client, slotId)` = `select ${blockedByTimeOff("s")} … where s.id = $1` |
| Đóng đề xuất, danh sách lịch hẹn bị ảnh hưởng, tổng quan | ghép vào `where` hoặc `lateral` |
| Mở khung giờ | áp lên CTE `candidate c` có đủ cột `doctor_id, date, start_time, end_time` |

**Phương án khác đã xét**: (a) hàm SQL `slot_blocked(...)` tạo trong migrate: cũng một định nghĩa, nhưng đưa luật vào
cơ sở dữ liệu và phải quản lý phiên bản hàm; (b) so chồng giờ bằng JavaScript sau khi đọc: không lọc được trong các
truy vấn danh sách và dễ sinh định nghĩa thứ hai.

*Đã thử* với khoảng nghỉ 09:00–10:00 và 15 slot. Bị khóa đúng các slot 09:00–09:30, 09:30–10:00, 08:45–09:15,
08:00–11:00, slot ngược 09:30–09:00 và slot 09:00–09:00. Không bị khóa: 08:30–09:00, 10:00–10:30, slot ngược
10:00–09:00, slot của bác sĩ khác. Khoảng nghỉ ba ngày khóa cả slot 23:30–24:00 và 00:00–00:30 ngày cuối, không khóa
00:00–00:30 ngày thứ tư. Mệnh đề con trong `count() filter` chạy được.

### DA-R-03 — Biểu diễn khoảng nghỉ

**Quyết định**: hai cột `starts_at`, `ends_at` kiểu `timestamp` không múi giờ, gồm đầu và không gồm cuối. Nghỉ trọn ngày
từ D1 đến D2 lưu thành `D1 00:00` đến `(D2 + 1) 00:00`. Cờ `allDay` suy ra từ `ends_at::time = '00:00'`; không nhầm được
vì nghỉ theo giờ chỉ nhận giờ kết thúc 00:01–23:59.

**Phương án khác**: bốn cột `start_date, end_date, start_time, end_time` với giờ để trống khi nghỉ trọn ngày. Gần cách
nhập liệu hơn nhưng biểu thức khóa phải rẽ nhánh, và chỉ mục chống trùng phải xử lý giá trị trống.

### DA-R-04 — Khóa đồng thời theo bác sĩ

**Vấn đề**: ở mức READ COMMITTED, khóa dòng slot không đủ. Khai nghỉ không sửa slot, nên người đặt lịch và người khai
nghỉ không gặp nhau ở khóa nào.

| Phương án | Ưu | Nhược |
| --- | --- | --- |
| **A. Khóa dòng `doctors`**: `for share` ở luồng gắn bệnh nhân vào slot, `for update` ở luồng đổi lịch | Cùng kiểu với ADR-004; nhìn thấy trong câu SQL; cho biết luôn bác sĩ có tồn tại không | Mọi thay đổi lịch của một bác sĩ xếp hàng |
| B. Advisory lock theo mã bác sĩ | Không đụng dòng nào | Khái niệm mới; phải tự quản lý vùng số khóa; luồng quên gọi thì không có dấu hiệu gì |
| C. Mức SERIALIZABLE và tự thử lại | Không phải nghĩ thứ tự khóa | Phải viết vòng thử lại cho cả luồng cũ, dễ đổi mã lỗi cũ |

**Quyết định: A**, với hai chế độ dễ nhớ:

- **Chia sẻ (S)** — `select … for share of d`: đặt lịch, đồng ý đề xuất, tạo đề xuất.
- **Độc quyền (X)** — `select … for update`: mọi thao tác đổi lịch bác sĩ, gồm ca, khoảng nghỉ, mở khung giờ, và nhân viên
  tạo hoặc sửa slot.

Hai bệnh nhân đặt hai slot khác nhau của cùng bác sĩ vẫn chạy song song vì S không chặn S.

**Hai quy tắc bắt buộc khi viết mã:**

1. **Dòng `doctors` luôn được khóa đầu tiên**, trước đề xuất và slot.
2. **Kiểm khoảng nghỉ bằng câu lệnh riêng, sau câu lệnh khóa.** Ở READ COMMITTED, mỗi câu lệnh lấy ảnh dữ liệu lúc nó bắt
   đầu. Câu lệnh phải chờ khóa vẫn dùng ảnh cũ với các bảng khác.

*Đã thử*:

| Thử nghiệm | Kết quả |
| --- | --- |
| Kiểm khoảng nghỉ ngay trong câu lệnh `for share` đang chờ khóa | Trả "không bị khóa" — **sai** |
| Kiểm bằng câu lệnh kế tiếp | Trả "bị khóa" — đúng |
| 200 lượt đặt lịch × khai nghỉ, có khóa bác sĩ | 142 đặt được và đều được liệt kê, 58 bị từ chối, 0 bỏ sót |
| 200 lượt như trên, bỏ khóa bác sĩ ở luồng đặt | **47 lịch hẹn bị bỏ sót** |
| 200 lượt đồng ý đề xuất × khai nghỉ, khóa bác sĩ trước đề xuất | 0 bỏ sót, 0 bế tắc |
| 200 lượt như trên, khóa đề xuất trước bác sĩ | **174 lần bế tắc** (`40P01`) |

### DA-R-05 — Bảng khóa của tất cả luồng

Đọc từ trái sang phải là thứ tự lấy khóa. "S/X" là khóa dòng `doctors`.

| # | Luồng | `doctors` | Tiếp theo | Thay đổi so với hiện tại |
| ---: | --- | :---: | --- | --- |
| 1 | Đặt lịch `bookAppointment` | S | slot X → kiểm nghỉ → sửa slot, thêm lịch hẹn | thêm S và kiểm nghỉ |
| 2 | Đồng ý đề xuất `acceptOffer` | S | đề xuất X → slot X → kiểm nghỉ → ghi | thêm S **trước** khóa đề xuất |
| 3 | Tạo đề xuất `triggerForSlot` | S | slot X → kiểm nghỉ → thêm đề xuất | thêm S và kiểm nghỉ |
| 4 | Hủy lịch `cancelAppointment` | — | lịch hẹn X → sửa slot | không đổi khóa |
| 5 | Xác nhận lịch | — | một câu cập nhật có điều kiện | không đổi |
| 6 | Từ chối đề xuất | — | đề xuất X → commit → luồng 3 | không đổi |
| 7 | Quét đề xuất hết hạn | — | các đề xuất X **theo `id` tăng dần** → commit → luồng 3 | thêm thứ tự `id` |
| 8 | `POST /api/slots` | X | thêm slot → kiểm nghỉ (bị khóa thì rollback) | nay nằm trong giao dịch |
| 9 | `PUT /api/slots/:id` | X | slot X → đếm lịch hẹn → sửa → kiểm nghỉ → đóng đề xuất theo `id` | nay nằm trong giao dịch |
| 10 | Khai nghỉ | X | thêm khoảng nghỉ → đóng đề xuất theo `id` → đọc lịch hẹn bị ảnh hưởng | mới |
| 11 | Hủy khoảng nghỉ | — | một câu cập nhật có điều kiện, ghi luôn người hủy | mới |
| 12 | Mở khung giờ | X | đọc ca → thêm slot | mới |
| 13 | Thêm, sửa, xóa ca | X | dòng ca và giờ nghỉ giữa ca | mới |
| 14 | Nhân viên thêm danh sách chờ | khóa FK tự động | không giữ gì khác | không đổi |

**Vì sao không bế tắc.** Bế tắc cần một vòng mà mỗi giao dịch vừa giữ khóa vừa chờ khóa của người khác.

1. Mỗi luồng khóa nhiều nhất **một** dòng `doctors` và khóa nó trước tiên. Lúc chờ khóa này, luồng chưa giữ gì, nên không
   thể nằm trong vòng tại bước đó. Không luồng nào nâng S lên X.
2. Luồng giữ X (8, 9, 10, 12, 13) không chạy cùng lúc với luồng giữ S (1, 2, 3) hay X khác của cùng bác sĩ. Vì vậy thứ tự
   "slot rồi đề xuất" ở luồng 9 không va với "đề xuất rồi slot" ở luồng 2.
3. Còn lại các luồng không khóa bác sĩ. Luồng 5 và 11 chỉ khóa một dòng nghiệp vụ. Luồng 6 và 7 chỉ giữ đề xuất và không chờ gì
   khác ngoài đề xuất; luồng 7, 9 và 10 cùng khóa theo `id` tăng dần nên không chờ chéo. Luồng 4 giữ lịch hẹn rồi chờ
   slot; không luồng nào giữ slot mà chờ khóa dòng lịch hẹn (luồng 9 chỉ đếm, không khóa).
4. Các luồng S với nhau: 2 giữ đề xuất rồi chờ slot. Luồng 3 giữ slot; nếu slot đã có đề xuất đang mở thì nó dừng ngay,
   không chờ. Đây là lý do có sẵn của `hasPendingForSlot`; bước kiểm nghỉ đặt trước bước đó không làm thay đổi điều này.

*Đã thử*: 200 lượt, mỗi lượt 15 thao tác trộn các luồng 1–4, 6–10, 12, 13 trên cùng một bác sĩ: 0 bế tắc, 0 vi phạm bất biến
(không còn đề xuất mở trên slot bị khóa, đúng một ca được lưu, không slot trống nào đang có lịch hẹn). Bế tắc giữa luồng 7
và 10 khi không sắp `id` là suy luận, **chưa tái hiện**; việc sắp thứ tự gần như không tốn gì nên vẫn làm.

**Khóa phụ do khóa ngoại tới `users`** (DA-R-21): luồng 10 và 11 còn lấy khóa `KEY SHARE` trên dòng tài khoản của người khai hoặc
người hủy. Khóa này không chặn nhau và không chặn cập nhật thường trên `users`; ứng dụng không có luồng nào xóa tài khoản hay đổi
`id`. Vì vậy lập luận trên không đổi. *Đã thử*: khi một giao dịch khai nghỉ chưa commit, `update users set name = …` trên chính tài
khoản đó vẫn chạy ngay; chạy lại 200 lượt trộn 15 thao tác với cột mới: 0 bế tắc, 0 vi phạm.

**Hệ quả tốt**: luồng 9 đóng luôn khe hở HT-GAP-10. Response không đổi.

### DA-R-06 — Lớp phòng thủ cuối ở cơ sở dữ liệu

| Bất biến | Ràng buộc |
| --- | --- |
| Hai ca cùng thứ của một bác sĩ không chồng nhau (DA-BR-02) | Exclusion constraint `work_shifts_no_overlap` |
| Hai giờ nghỉ trong một ca không chồng nhau (DA-BR-03) | Exclusion constraint `shift_breaks_no_overlap` |
| Không khai trùng khoảng nghỉ còn hiệu lực (DA-BR-20) | Unique index từng phần `one_active_time_off_per_period` |
| Mỗi slot tối đa một lịch hẹn | `one_active_appointment_per_slot`, đã có |

**Exclusion constraint không cần `btree_gist`.** Extension này có sẵn trong image nhưng cần quyền tạo. Thay vào đó, viết
điều kiện bằng nhau dưới dạng khoảng một phần tử, vì PostgreSQL có sẵn chỉ mục GiST cho kiểu khoảng:

```sql
exclude using gist (
  int4range(doctor_id, doctor_id, '[]') with &&,
  int4range(weekday, weekday, '[]') with &&,
  tsrange(date '2000-01-01' + start_time, date '2000-01-01' + end_time) with &&
)
```

**Phương án khác**: (a) `create extension btree_gist`: cú pháp ngắn hơn, thêm phụ thuộc vào quyền của tài khoản DB;
(b) unique index trên (bác sĩ, thứ, giờ bắt đầu): không chặn được 08:00–12:00 với 10:00–14:00.

*Đã thử*: tạo được khi chỉ có extension `plpgsql`; chạy lại lần hai không lỗi; ca chạm biên, khác bác sĩ và khác thứ được
nhận; ca chồng bị chặn với mã `23P01`. Nếu **chỉ** dựa vào ràng buộc này mà không khóa bác sĩ, 11 trong 100 lượt thêm hai
ca đồng thời kết thúc bằng bế tắc. Vì vậy khóa X vẫn cần, ràng buộc chỉ là lớp cuối.

**Hai bất biến không có ràng buộc ở DB**, đưa vào Complexity Tracking của `plan.md`:

- *Mở khung giờ không tạo slot chồng nhau.* Bảng `slots` phải tiếp tục nhận slot chồng và ngược giờ (HT-GAP-05, test
  CHARACTERIZATION). Ràng buộc từng phần chỉ cho slot do lịch sinh ra cũng không dùng được: nhân viên sửa giờ slot đó qua
  `PUT` có thể va ràng buộc và nhận lỗi 500 mới.
- *Lịch hẹn mới không rơi vào khoảng nghỉ.* Ràng buộc trải trên ba bảng; chỉ trigger làm được, mà ADR-003 đã chọn không
  dùng trigger. Khóa S/X bảo vệ, có kiểm thử đồng thời.

## 2. Quyết định theo từng phần

### DA-R-07 — Vai trò bác sĩ và migration

**Quyết định**: thêm giá trị `doctor` cho `users.role` và cột `users.doctor_id`. Trong `migrate.js`, sau khi đã tạo bảng
`doctors`:

```sql
alter table users add column if not exists doctor_id integer references doctors(id);
alter table users drop constraint if exists users_role_check;
alter table users add constraint users_role_check check (
  role in ('patient', 'staff') or (role = 'doctor' and doctor_id is not null)
);
```

**Phương án khác**: (a) bảng tài khoản bác sĩ riêng: phải viết lại đăng nhập và middleware; (b) khối `do $$` chỉ sửa khi
ràng buộc còn cũ: tránh khóa bảng `users` mỗi lần khởi động, nhưng dài hơn mà bảng chỉ vài dòng.

*Đã thử*: chạy trên DB tạo bằng mã cũ, đã có 8 tài khoản; chạy hai lần không lỗi, dữ liệu còn nguyên; vai trò lạ hoặc
bác sĩ thiếu `doctor_id` bị chặn.

### DA-R-08 — Tài khoản mẫu của bác sĩ

**Quyết định**: sáu tài khoản, mỗi bác sĩ mẫu một tài khoản, email dạng `<tên>.bs@medbook.local`: `hung`, `mai`, `quan`,
`tuan`, `ha`, `bao`. Câu chèn đặt **sau** các lệnh `setval`, không nêu `id`, chỉ chèn khi email chưa có và bác sĩ đó chưa có
tài khoản nào, và **không** có `do update`. Nhờ vậy chạy lại không ghi đè, không đốt số thứ tự, và không sinh tài khoản thứ hai
khi email của bác sĩ đã được đổi. Điều kiện thứ hai được thêm sau rà soát T054 (commit d9983d4).

**Phương án khác**: nêu `id` 9–14 với `on conflict (id) do update` như dữ liệu mẫu cũ. Bị loại vì ghi đè dữ liệu người dùng,
điều constitution cấm.

*Đã thử*: sau mỗi lần reset, sáu tài khoản nhận `id` 9–14 theo thứ tự bác sĩ. Kiểm thử vẫn tra `id` theo email thay vì ghi
cứng.

### DA-R-09 — Giữ nguyên hợp đồng tài khoản cũ

- `GET /api/demo-users`: thêm `where role in ('patient', 'staff')`.
- `stripPrivateUserFields` bỏ khóa `doctorId` khi vai trò không phải `doctor`; `authenticateByHeader`, `login` và
  `listDemoUsers` đều đi qua hàm này. Tài khoản cũ giữ đúng năm khóa `id, name, email, role, patientId`. Bác sĩ có thêm
  `doctorId`.
- Màn hình đăng nhập: thêm khối `<details>` "Tài khoản bác sĩ" liệt kê sáu email, đặt ngoài mọi `<label>`. Ô chọn nhanh
  không đổi.

**Phương án khác cho màn hình đăng nhập**: endpoint riêng trả danh sách tài khoản bác sĩ. Bị loại vì thêm một API công khai
chỉ để hiện sáu dòng chữ cố định.

*Đã thử*: 29 test của `auth-rbac.test.js` đạt trên bản sao.

### DA-R-10 — Vai trò bác sĩ với endpoint cũ

| Endpoint | Bác sĩ gọi thì | Cần sửa |
| --- | --- | :---: |
| `GET /health`, `/demo-users`, `POST /demo-login`, `GET /me` | như mọi người | — |
| `GET /specializations`, `/doctors`, `/doctors/:id/slots`, `/slots/available` | 200, chỉ thấy slot đặt được, như bệnh nhân | — |
| `GET /slots`, `POST /slots`, `PUT /slots/:id` | 403 do `requireRole("staff")` | — |
| `POST /appointments`, `GET /my-appointments` | 403 do `requireRole("patient")` | — |
| `GET /appointments`, `POST /appointments/:id/confirm` | 403 do `requireRole("staff")` | — |
| **`POST /appointments/:id/cancel`** | **hủy được lịch của mọi người** | **Có** |
| `GET /offers`, `POST /waitlist`, `GET /waitlist` | 403 do `requireRole("staff")` | — |
| `POST /offers/:id/accept`, `/decline`, `DELETE /waitlist/:id` | 403 vì `patientId` rỗng không khớp chủ sở hữu | — |
| `GET /my-offers`, `/my-waitlist` | 200, mảng rỗng, như nhân viên hiện nay | — |

**Quyết định**: đầu `cancelAppointment` thêm danh sách vai trò được phép:
`if (!["patient", "staff"].includes(user.role)) throw httpError(403, "Không đủ quyền")`. Đặt ở service theo mục G3; vai trò
mới sau này mặc định bị từ chối.

**Phương án khác**: thêm `requireRole` ở route. Cũng chặn được, nhưng service vẫn hở nếu có nơi gọi khác.

### DA-R-11 — Từ chối 409 khi nhân viên tạo hoặc mở lại slot (DA-FR-024)

**Quyết định: ghi trước, kiểm sau, bị khóa thì rollback.** Trong cùng giao dịch, thêm hoặc sửa slot như cũ, rồi gọi
`isBlockedByTimeOff`. Cách này dùng lại đúng một biểu thức, tự xét theo giờ sau khi sửa, và để mọi lỗi cũ xuất hiện trước.

**Phương án khác**: kiểm trước bằng tham số ngày giờ do client gửi. Phải viết biểu thức thứ hai nhận tham số, và ngày giờ
sai định dạng sẽ báo lỗi ở câu lệnh khác với hiện nay.

Thứ tự trong `PUT /api/slots/:id`:

1. Trạng thái không hợp lệ → 400 (trước khi mở giao dịch, như cũ).
2. Khóa bác sĩ qua slot, khóa slot. Slot không tồn tại thì **chưa** báo lỗi.
3. `status = available` và còn lịch hẹn hoạt động → 409 thông báo cũ.
4. Câu `update` như cũ. Giờ sai định dạng → lỗi cũ. Không có dòng nào → 404 cũ.
5. `status = available` và bị khóa → 409 `Bác sĩ nghỉ trong khoảng giờ này`.
6. Đóng đề xuất đang mở trên slot bị khóa (chỉ có tác dụng khi việc sửa giờ đưa slot vào khoảng nghỉ).

Route không đổi: `{ id: req.params.id, ...req.body }` giữ nguyên nên HT-GAP-07 giữ nguyên; service khóa theo đúng `id` đó.
`countActiveBySlot` phải nhận `client`. Nếu để nó mượn thêm kết nối trong lúc giao dịch đang giữ một kết nối, mười yêu cầu
cùng lúc có thể dùng hết pool và treo.

*Đã thử*: 18 test `slot-management` và 14 test gốc đạt trên bản sao.

### DA-R-12 — Đóng đề xuất khi khai nghỉ

**Quyết định**: `offerRepository.supersedeBlockedByTimeOff(client, doctorId)`, gọi sau khi thêm khoảng nghỉ trong cùng giao
dịch:

```sql
update appointment_offers set status = 'superseded'
where id in (
  select f.id from appointment_offers f join slots s on s.id = f.slot_id
  where s.doctor_id = $1 and f.status = 'pending' and f.expires_at > now()
    and <blockedByTimeOff("s")>
  order by f.id for update of f
)
```

Điều kiện `expires_at > now()` để lại đề xuất đã quá hạn nhưng chưa được quét. Bộ quét sẽ ghi chúng là `expired`, nhờ đó
bệnh nhân không được mời lại đúng slot đó (001/FR-015). Đồng ý đề xuất loại này vẫn bị từ chối như cũ.

**Phương án khác**: không đóng, để `acceptOffer` tự từ chối. Đơn giản hơn nhưng trái DA-FR-023 "chuyển ngay", và bệnh nhân
còn thấy lời mời vô hiệu.

`acceptOffer` vẫn kiểm nghỉ lần nữa: bị khóa thì ghi `superseded` và trả 409 `Khung giờ đã được đặt`.

### DA-R-13 — Chia ca và mở khung giờ

**Quyết định**: hai bước tách biệt.

1. Hàm thuần `planSlots({ from, to, shifts })` trong `src/utils/schedule.js` trả mảng `{ date, startTime, endTime }`. Không đọc
   đồng hồ, không đụng DB. Tính theo phút trong ngày; duyệt ngày bằng `Date.UTC` để không phụ thuộc múi giờ máy chủ.
2. Một câu SQL nhận ba mảng `$2::date[], $3::time[], $4::time[]` qua `unnest`, phân loại từng ứng viên rồi chèn loại
   `created`. Nhiều nhất 31 ngày × 144 khung = 4.464 dòng.

Lý do bỏ qua, mỗi ứng viên tính **một** lần theo thứ tự: `past` → `timeOff` → `overlap`. Thứ tự
này nhóm 11 đã chấp nhận (DA-Q-12 (b), DA-BR-24).

Khi xét `overlap`, giờ kết thúc của slot đã có lấy qua `effectiveEnd` (DA-R-02), để slot tay bị ngược giờ vẫn được tính theo giờ
bắt đầu (DA-BR-18).

"Bây giờ" là `localtimestamp`, "hôm nay" là `current_date`, đều từ DB chạy UTC (DA-BR-17).

**Phương án khác**: sinh khung bằng `generate_series` trong SQL. Ít mã JavaScript hơn, nhưng logic trừ giờ nghỉ và bỏ phần dư
khó đọc và không kiểm thử đơn vị được.

*Đã thử*: bảy ứng viên gồm đủ loại, kết quả đúng 2 `created`, 3 `overlap`, 1 `past`, 1 `timeOff`. 40 lượt mở hai lần đồng thời
kèm một lượt tạo tay: không có slot chồng nào do chức năng mở tạo ra.

### DA-R-14 — Giờ nghỉ giữa ca đi cùng ca

**Quyết định**: ca và danh sách giờ nghỉ được gửi và thay cả cụm trong một yêu cầu. Thêm, sửa, xóa giờ nghỉ đều là
`PUT /shifts/:id` với danh sách `breaks` mới. Lưu ở bảng riêng `shift_breaks`.

**Phương án khác**: (a) ba endpoint riêng cho giờ nghỉ: thêm endpoint và phải kiểm lại quan hệ với ca ở từng nơi;
(b) cột `jsonb` trên ca: bớt một bảng, mất ràng buộc chống chồng ở DB.

**Đánh đổi đã chấp nhận**: hai người cùng sửa một ca thì người gửi sau thắng. Kết quả luôn hợp lệ nhưng thay đổi của người
trước có thể mất. Nhóm 11 đã chấp nhận (DA-Q-12 (f), DA-BR-26).

### DA-R-15 — Thiết kế API

**Quyết định**: bảy endpoint dưới tiền tố `/api/availability` (xem [contracts](./contracts/availability-api.md)). Chỉ vai trò
`doctor` và `staff` được gọi.

- Bác sĩ: mã bác sĩ lấy từ tài khoản. Với thao tác ghi, gửi kèm `doctorId` khác của mình → 403. Với `GET`, đó là xem lịch đồng
  nghiệp (DA-R-22).
- Nhân viên: bắt buộc nêu `doctorId` ở mọi yêu cầu, kể cả khi sửa hoặc hủy một mục đã có mã (DA-FR-031, DA-Q-12 (e)). Mục không
  thuộc bác sĩ đã nêu → 404.

**Phương án khác**: đặt mã bác sĩ trên đường dẫn `/api/doctors/:id/availability/...`. Rõ ràng hơn với nhân viên, nhưng thiếu
mã thì thành 404 "Không tìm thấy API" thay vì báo thiếu bác sĩ, và chen vào tiền tố của endpoint cũ.

### DA-R-16 — Lỗi an toàn cho endpoint mới

**Quyết định**: middleware `src/middleware/safeErrors.js` gắn bằng `app.use("/api/availability", safeErrors)` sau các route và
trước bộ xử lý lỗi chung. Lỗi không có `statusCode` → 500 `Lỗi máy chủ`, lỗi gốc vẫn ghi vào log. Lỗi đọc body hoặc
đường dẫn mã hóa hỏng → `Dữ liệu gửi lên không đọc được`, giữ mã gốc (400, 413 hoặc 415). Bộ xử lý chung không đổi, nên endpoint cũ giữ nguyên hành vi.

**Phương án khác**: sửa bộ xử lý chung. Sửa được HT-GAP-06 nhưng đổi response của endpoint cũ, trái nguyên tắc I.

*Đã thử* với Express trong repo: lỗi JSON hỏng trên tiền tố mới nhận thông báo tiếng Việt, trên `/api/slots` giữ như cũ.

### DA-R-17 — Tình trạng khung giờ trong tổng quan

Bốn tình trạng, xét theo thứ tự: có lịch hẹn hoạt động → `booked`; bị khoảng nghỉ trùm → `timeOff`; `slots.status = 'booked'`
→ `blocked`; còn lại → `available`. Thêm cờ `inTimeOff` để khung giờ có lịch hẹn nằm trong khoảng nghỉ vẫn nhận ra được.
Nhóm 11 đã chấp nhận thứ tự này (DA-Q-12 (a), DA-BR-23).

**Phương án khác**: cho `timeOff` đứng trước `booked`. Bị loại vì bác sĩ sẽ không thấy khung giờ đó còn bệnh nhân.

`GET /api/slots` cũ của nhân viên vẫn trả `status` lưu trong DB (DA-FR-029); tình trạng khóa chỉ có ở màn hình mới.

### DA-R-18 — Giao diện

**Quyết định**: một `<section id="availabilityView" class="view">` dùng chung, vẽ bởi `public/js/views/availability.js`.

- Bác sĩ: chỉ thấy màn hình này. `main.js` đổi từ "patient hay không" sang tra theo vai trò; `NAV` thêm mục `doctor`. Ô chọn bác
  sĩ mặc định là chính mình; chọn đồng nghiệp thì màn hình chuyển sang chỉ xem (DA-R-22).
- Nhân viên: thấy nó bên dưới màn hình cũ, có ô chọn bác sĩ. Giá trị ban đầu là "Chọn bác sĩ", không tự chọn hộ
  (DA-FR-031).
- Dùng lại `panel`, `newslot`, `field`, `chip`, `renderRail`. Chỉ thêm CSS cho hàng nhập giờ nghỉ.
- **Tránh phá E2E cũ**: `staff.spec.js` và `auth.spec.js` tìm tiêu đề chứa "Lịch làm việc" ở chế độ một kết quả. Tiêu đề mới
  không được chứa cụm này. Dùng "Ca hằng tuần", "Mở khung giờ", "Khoảng nghỉ", "Tổng quan khung giờ", "Lịch hẹn cần xử lý".

**Phương án khác**: hai màn hình riêng cho bác sĩ và nhân viên. Lặp gần như toàn bộ mã.

### DA-R-19 — Kiểm thử và cổng truy vết

**Quyết định**: thêm `scripts/check-availability-trace.js`, đọc mã DA-AC và DA-BR từ spec, đối chiếu tiêu đề test trong
`tests/availability/` và `tests/e2e/availability.spec.js`. Thiếu một mã nào thì thoát với mã lỗi 1. Nối vào `test:trace` bằng
`&&`, sau cổng cũ. Cả hai tệp CI đã gọi `npm run test:trace`, `test:coverage` và `test:e2e` nên tự chạy phần mới.

`check-traceability.js` không sửa. Sau khi rà soát, đăng ký E2E mới vào `manifest.json` bằng `--update-manifest`; diff của
manifest chỉ được có dòng thêm.

**Phương án khác**: mở rộng script cũ để đọc cả hai bộ mã. Một lỗi khi sửa có thể làm yếu cổng đang bảo vệ chức năng cũ.

### DA-R-20 — Các điểm từng để ngỏ: đã chốt

Bản trước của mục này liệt kê bảy điểm AI đề xuất và chờ xác nhận. Nhóm 11 đã trả lời ngày 2026-12-30 (clarify vòng 2).

| # | Nội dung | AI đề xuất | Nhóm 11 chốt | Mã |
| ---: | --- | --- | --- | --- |
| 1 | Bác sĩ xem lịch của bác sĩ khác | Không cho xem | **Khác**: xem được, ẩn lý do nghỉ | DA-Q-09 → DA-R-22 |
| 2 | Lưu ai khai và ai hủy khoảng nghỉ | Không lưu | **Khác**: có lưu và hiển thị | DA-Q-10 → DA-R-21 |
| 3 | Danh sách slot cũ của nhân viên có hiện tình trạng khóa không | Không; vẫn trả `status` trong DB | Theo DA-FR-029, không cần hỏi riêng | DA-R-17 |
| 4 | Thứ tự lý do bỏ qua khi mở khung giờ | Đã qua giờ → nghỉ → chồng | Theo | DA-Q-12 (b) |
| 5 | Thứ tự bốn tình trạng khung giờ | Lịch hẹn → nghỉ → chặn → trống | Theo | DA-Q-12 (a) |
| 6 | Phạm vi ngày của lịch hẹn cần xử lý | Từ hôm nay, không phụ thuộc ngày đang xem | Theo | DA-Q-12 (d) |
| 7 | Nhân viên sửa giờ khiến slot có đề xuất rơi vào khoảng nghỉ | Đóng đề xuất ngay | Theo | DA-Q-11 |

Phần nào của điểm 1 và 2 do AI diễn giải thêm được ghi ở cột nguồn của DA-BR-21 và DA-BR-22 trong spec.

### DA-R-21 — Lưu người khai, người hủy và hiện khoảng nghỉ đã hủy (DA-FR-033, DA-FR-034)

**Quyết định**: thêm bốn thông tin ngay trên bảng `time_off`: `created_by` (bắt buộc) và `created_at`, `cancelled_by` và
`cancelled_at`. Hai cột `*_by` là khóa ngoại tới `users(id)`. Ràng buộc `time_off_cancel_recorded` buộc dòng `active` không có người
hủy và dòng `cancelled` có đủ người hủy, thời điểm hủy.

- Service truyền `user.id` của phiên đăng nhập. Không đọc trường nào về người khai, người hủy từ body.
- Việc hủy vẫn là **một** câu cập nhật có điều kiện, nên người hủy luôn là người của lần hủy thành công:

  ```sql
  update time_off set status = 'cancelled', cancelled_by = $2, cancelled_at = now()
  where id = $1 and doctor_id = $3 and status = 'active' and ends_at > localtimestamp
  returning id
  ```

- `GET` trả một danh sách `timeOff` có `status`. Khoảng còn hiệu lực lấy theo `ends_at > least(from, bây giờ)`; khoảng đã hủy chỉ lấy
  khi có phần chung với `from`–`to`, để danh sách không dài mãi.
- Trả `{ name, role }` của người khai và người hủy, không trả `id` hay email.

| Phương án | Ưu | Nhược |
| --- | --- | --- |
| **A. Cột trên `time_off`** | Không thêm bảng; ràng buộc DB kiểm được | Chỉ ghi được một lần khai, một lần hủy (đủ, vì khoảng nghỉ không sửa được) |
| B. Bảng nhật ký `time_off_events` | Mở rộng được cho ca và khung giờ | Thêm bảng và phép ghép cho nhu cầu chưa có (ngoài phạm vi trong spec) |
| C. Lưu tên dạng chữ | Không cần khóa ngoại | Không truy ngược được tài khoản; dữ liệu lặp |

Cách hiện khoảng nghỉ đã hủy, phương án khác: tham số `includeCancelled` hoặc endpoint lịch sử riêng. Bị loại vì giao diện luôn cần
cả hai.

**Ảnh hưởng của khóa ngoại tới `users`** — *Đã thử* ngày 2026-12-30 trên `medbook_plan` (tạo lại rồi xóa):

| Lo ngại | Kết quả |
| --- | --- |
| `resetData()` truncate `users` | `truncate … cascade` có sẵn kéo theo `time_off`, kể cả khi không liệt kê bảng này |
| Test xóa schema (`drop schema public cascade`) | Chạy được, tạo lại được |
| Nạp lại dữ liệu mẫu khi tài khoản đang được tham chiếu | `on conflict do update` chạy bình thường |
| Tập khóa trả về của tài khoản cũ | Không đổi, vì không thêm cột nào vào `users` ngoài `doctor_id` (DA-R-09) |
| Thiếu người khai; tài khoản lạ; hủy mà không ghi người hủy; còn hiệu lực mà có người hủy | Bị chặn: `23502`, `23503`, `23514`, `23514` |
| Hai người cùng hủy, 100 lượt | Luôn đúng một lần thành công, người hủy lưu lại khớp lần đó |

154 test cũ đạt trên bản sao có các cột này.

### DA-R-22 — Xem lịch đồng nghiệp (DA-FR-032)

**Quyết định**: dùng lại `GET /api/availability`. Khi bác sĩ nêu `doctorId` của người khác, service trả bản rút gọn: `doctor`, `from`,
`to`, `canEdit: false`, `shifts` và `timeOff` chỉ gồm khoảng còn hiệu lực. Không có khóa `slots` và `affectedAppointments`.

- Tách hàm quyền thành hai: `resolveEditableDoctorId` cho thao tác ghi (người khác → 403) và `resolveViewTarget` cho `GET`
  (trả thêm `isColleague`). Tên hàm nói rõ quyền, nên khó gọi nhầm ở luồng ghi.
- Bản rút gọn được **dựng từ danh sách trường cho phép** (`toColleagueTimeOff`), không phải xóa trường khỏi bản đầy đủ. Trường
  thêm vào sau này mặc định không lộ cho đồng nghiệp.
- Với đồng nghiệp, service không chạy truy vấn khung giờ và lịch hẹn.
- Bác sĩ nêu mã bác sĩ không tồn tại ở `GET` → 404.

**Phương án khác**: (a) endpoint riêng `/api/availability/colleagues/:id`: tách bạch hơn, nhưng thêm một đường và lặp phần đọc ca;
(b) trả bản đầy đủ và để giao diện giấu lý do: bị loại vì lý do nghỉ vẫn nằm trong response, trái DA-FR-032.

## 3. Môi trường

- `scripts/run-tests.js` dùng `--test-concurrency`, Node 20.9.0 (bản mặc định trên máy đang dùng) báo `bad option`. Cần Node
  20.10 trở lên; máy này có sẵn 20.16.0. CI lấy bản 20 mới nhất nên không bị.
- Không thêm dependency runtime hay dev. Kiểm thử đơn vị dùng `node:test` sẵn có.
