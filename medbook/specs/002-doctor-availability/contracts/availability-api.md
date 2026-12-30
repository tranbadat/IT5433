# Contract: Lịch làm việc và khoảng nghỉ (`/api/availability`)

**Trạng thái**: bảy endpoint **mới**. Route: `src/routes/availability.routes.js`, gắn tại
`app.use("/api/availability", …)` trong `server.js`. Thay đổi ở endpoint cũ nằm trong
[existing-endpoints.md](./existing-endpoints.md).

## Quy ước chung

- Thành công `{ "data": … }`, lỗi `{ "error": "<tiếng Việt>" }`, header `X-Demo-User-Id` bắt buộc.
- Ngày `YYYY-MM-DD`, giờ `HH:MM` từ `00:00` đến `23:59`. `weekday` từ 1 (thứ Hai) đến 7 (Chủ nhật).
- **Bác sĩ nào** (DA-FR-002, DA-FR-031): tham số `doctorId` nằm ở body với `POST`/`PUT`, ở query với `GET`/`DELETE`.
  - Bác sĩ: không cần gửi, hệ thống lấy từ tài khoản; gửi mã của chính mình vẫn được nhận. Chỉ `GET` nhận `doctorId` của
    người khác, để xem lịch đồng nghiệp.
  - Nhân viên: bắt buộc ở **mọi** endpoint, kể cả khi đường dẫn đã có mã ca hoặc mã khoảng nghỉ.

| Method | Đường dẫn | Việc |
| --- | --- | --- |
| GET | `/api/availability` | Xem tổng hợp lịch; bản rút gọn khi bác sĩ xem đồng nghiệp |
| POST | `/api/availability/shifts` | Thêm ca |
| PUT | `/api/availability/shifts/:id` | Sửa ca, gồm cả thêm, sửa, xóa giờ nghỉ giữa ca |
| DELETE | `/api/availability/shifts/:id` | Xóa ca |
| POST | `/api/availability/slots` | Mở khung giờ |
| POST | `/api/availability/time-off` | Khai nghỉ |
| POST | `/api/availability/time-off/:id/cancel` | Hủy khoảng nghỉ |

### Lỗi dùng chung, xét theo thứ tự

| HTTP | Khi nào | Thông báo |
| :---: | --- | --- |
| 400 | Body không phải JSON hợp lệ, hoặc đường dẫn mã hóa hỏng; body quá lớn thì 413, kiểu mã hóa không hỗ trợ thì 415 | `Dữ liệu gửi lên không đọc được` |
| 401 | Thiếu hoặc sai header | như hệ thống hiện tại |
| 403 | Người gọi là bệnh nhân; hoặc bác sĩ nêu `doctorId` của người khác ở endpoint ghi | `Không đủ quyền` |
| 400 | Nhân viên không nêu `doctorId` | `Thiếu bác sĩ` |
| 400 | Dữ liệu sai, xem từng endpoint | theo từng endpoint |
| 404 | `doctorId` không tồn tại hoặc không phải số nguyên dương | `Không tìm thấy bác sĩ` |
| 500 | Lỗi không lường trước | `Lỗi máy chủ` (không kèm thông báo của PostgreSQL) |

Mọi yêu cầu bị từ chối đều không lưu gì.

**Giới hạn đã biết**: `X-Demo-User-Id` lớn hơn 2147483647 trả 500 `Lỗi máy chủ` thay vì 401. Lỗi có sẵn trong `authService`
(HT-GAP-06), hàm dùng chung với endpoint cũ, nên giữ nguyên theo DA-FR-029.

## `GET /api/availability?doctorId=&from=&to=`

`from` mặc định là hôm nay theo DB, `to` mặc định là `from` cộng 6 ngày; tối đa 31 ngày. Được phép xem ngày đã qua.
Tham số rỗng (`from=`, `to=`) coi như không gửi.

**200**:

```json
{
  "data": {
    "doctor": { "id": 1, "name": "BS. Phạm Mạnh Hùng", "specialization": "Tim mạch", "room": "A-201" },
    "from": "2027-01-04",
    "to": "2027-01-10",
    "canEdit": true,
    "shifts": [
      {
        "id": 3, "weekday": 1, "startTime": "08:00", "endTime": "12:00", "slotMinutes": 30,
        "breaks": [{ "startTime": "10:00", "endTime": "10:15" }]
      }
    ],
    "timeOff": [
      {
        "id": 5, "startDate": "2027-01-04", "endDate": "2027-01-04",
        "startTime": "09:00", "endTime": "10:00", "allDay": false,
        "reason": "Họp khoa", "status": "active", "canCancel": true,
        "declaredBy": { "name": "Điều phối viên Mai", "role": "staff" }, "declaredAt": "2026-12-30T03:15:00.000Z",
        "cancelledBy": null, "cancelledAt": null
      }
    ],
    "slots": [
      { "id": 40, "date": "2027-01-04", "startTime": "08:00", "endTime": "08:30", "state": "available", "inTimeOff": false },
      { "id": 42, "date": "2027-01-04", "startTime": "09:00", "endTime": "09:30", "state": "booked", "inTimeOff": true }
    ],
    "affectedAppointments": [
      { "date": "2027-01-04", "startTime": "09:00", "endTime": "09:30" }
    ]
  }
}
```

- `shifts`: toàn bộ lịch tuần, sắp theo thứ rồi giờ bắt đầu.
- `timeOff`: gồm hai loại, phân biệt bằng `status`, sắp theo ngày giờ bắt đầu. Khi `allDay` là `true` thì `startTime` và
  `endTime` là `null`.
  - `active`: chưa kết thúc, hoặc kết thúc sau `from`.
  - `cancelled`: chỉ những khoảng có phần chung với `from`–`to`. Có đủ `cancelledBy`, `cancelledAt`; `canCancel` là `false`.
- `declaredBy`, `cancelledBy`: tên và vai trò (`doctor` hoặc `staff`) của tài khoản đã thao tác. `declaredAt`, `cancelledAt` là thời
  điểm ISO 8601 có múi giờ, khác giờ trên lịch.
- `slots`: khung giờ từ `from` đến `to`, sắp theo ngày rồi giờ bắt đầu. `state` là một trong `available`, `booked` (có lịch hẹn), `blocked` (nhân viên chặn),
  `timeOff` (khóa do nghỉ). Thuộc nhiều tình trạng thì lấy theo thứ tự `booked`, `timeOff`, `blocked`, `available` (DA-BR-23).
- `affectedAppointments`: lịch hẹn đang hoạt động, từ hôm nay trở đi và không phụ thuộc `from`–`to`, nằm trong khoảng nghỉ bất kỳ
  còn hiệu lực (DA-BR-25), sắp theo ngày rồi giờ bắt đầu. **Bác sĩ** chỉ
  nhận `date`, `startTime`, `endTime`. **Nhân viên** nhận thêm `appointmentId`, `status`, `patientName`, `patientPhone`.

**Lỗi riêng** (400): `Ngày không hợp lệ, dùng dạng YYYY-MM-DD`; `Ngày cuối không được trước ngày đầu`;
`Khoảng ngày tối đa 31 ngày`.

### Bác sĩ xem lịch đồng nghiệp

Khi người gọi là bác sĩ và `doctorId` là của người khác, **200** trả đúng các khóa sau, không có khóa nào khác:

```json
{
  "data": {
    "doctor": { "id": 2, "name": "BS. Nguyễn Thu Mai", "specialization": "…", "room": "…" },
    "from": "2027-01-04", "to": "2027-01-10", "canEdit": false,
    "shifts": [
      { "id": 8, "weekday": 1, "startTime": "08:00", "endTime": "12:00", "slotMinutes": 30, "breaks": [] }
    ],
    "timeOff": [
      { "id": 9, "startDate": "2027-01-05", "endDate": "2027-01-05", "startTime": null, "endTime": null, "allDay": true }
    ]
  }
}
```

`timeOff` ở đây theo cùng điều kiện `active` như trên, nên khoảng nghỉ đã hết trong ngày `from` vẫn có mặt.

Không có `slots`, `affectedAppointments`, lý do, người khai, người hủy, và không có khoảng nghỉ đã hủy (DA-BR-21). Bác sĩ không tồn
tại → 404 `Không tìm thấy bác sĩ`.

*DA-AC-1.11 (bác sĩ xem lại lịch), 3.15, 3.16, 4.16, 5.1–5.8.*

## `POST /api/availability/shifts` và `PUT /api/availability/shifts/:id`

`PUT` thay **toàn bộ** ca, gồm cả danh sách giờ nghỉ. Không gửi `breaks` nghĩa là ca không có giờ nghỉ. Hai người cùng sửa thì
lần gửi sau thắng (DA-BR-26).

```json
{
  "doctorId": 1, "weekday": 1, "startTime": "08:00", "endTime": "12:00", "slotMinutes": 30,
  "breaks": [{ "startTime": "10:00", "endTime": "10:15" }]
}
```

`slotMinutes` bỏ trống thì là 30, kể cả với `PUT`: không giữ giá trị cũ của ca.

**Thành công**: `POST` → `201`, `PUT` → `200`, `{ "data": shift }` cùng hình dạng phần tử `shifts` ở trên.

| HTTP | Khi nào | Thông báo |
| :---: | --- | --- |
| 400 | `weekday` ngoài 1–7 | `Thứ trong tuần không hợp lệ` |
| 400 | Giờ sai định dạng hoặc muộn hơn 23:59 (`25:99`, `24:00`) | `Giờ không hợp lệ, dùng dạng HH:MM` |
| 400 | Kết thúc không sau bắt đầu | `Giờ kết thúc phải sau giờ bắt đầu` |
| 400 | Lượt khám ngoài 10–120, không nguyên, hoặc dài hơn ca | `Độ dài lượt khám phải là số nguyên từ 10 đến 120 phút và không dài hơn ca` |
| 400 | `breaks` không phải danh sách | `Danh sách giờ nghỉ không hợp lệ` |
| 400 | Giờ nghỉ ra ngoài ca | `Giờ nghỉ 11:45–12:15 nằm ngoài ca 08:00–12:00` |
| 400 | Hai giờ nghỉ chồng nhau | `Giờ nghỉ 10:10–10:30 chồng với giờ nghỉ 10:00–10:15` |
| 403 | `PUT` ca của bác sĩ khác (người gọi là bác sĩ) | `Không đủ quyền` |
| 404 | `PUT` ca không tồn tại, hoặc không thuộc bác sĩ nhân viên đã nêu | `Không tìm thấy ca làm việc` |
| 409 | Chồng ca khác cùng thứ | `Ca bị chồng giờ với ca 08:00–12:00 cùng thứ` |

Lần thêm bị thua trong hai yêu cầu đồng thời cũng nhận 409 này. Nếu ràng buộc của DB chặn trước, thông báo là
`Ca bị chồng giờ với ca khác cùng thứ`. Khung giờ và lịch hẹn đã có không đổi (DA-FR-007).

*DA-AC-1.1–1.15.*

## `DELETE /api/availability/shifts/:id?doctorId=`

**200** `{ "data": { "id": 3 } }`. Lỗi 403 và 404 như `PUT`.

## `POST /api/availability/slots` — mở khung giờ

```json
{ "doctorId": 1, "from": "2027-01-04", "to": "2027-01-31" }
```

**200**:

```json
{ "data": { "created": 26, "skipped": { "past": 0, "timeOff": 4, "overlap": 2 }, "hasShift": true } }
```

- Mỗi khung bị bỏ qua chỉ tính một lần, theo thứ tự `past` (đã tới giờ), `timeOff` (giao khoảng nghỉ), `overlap` (chồng khung
  giờ đã có).
- `hasShift: false` khi khoảng ngày không trùng ca nào; giao diện hiện `Khoảng ngày này không có ca làm việc`.
- Không tạo được khung nào vẫn là 200, vì đó là kết quả hợp lệ (mở lại lần hai).
- Không kích hoạt danh sách chờ (DA-BR-15).

| HTTP | Khi nào | Thông báo |
| :---: | --- | --- |
| 400 | Thiếu hoặc sai ngày | `Ngày không hợp lệ, dùng dạng YYYY-MM-DD` |
| 400 | `to` trước `from` | `Ngày cuối không được trước ngày đầu` |
| 400 | Dài hơn 31 ngày, tính cả hai đầu | `Khoảng ngày tối đa 31 ngày` |
| 400 | `from` trước hôm nay | `Chỉ mở được khung giờ từ hôm nay trở đi` |

*DA-AC-2.1–2.15.*

## `POST /api/availability/time-off` — khai nghỉ

```json
{ "doctorId": 1, "startDate": "2027-01-04", "endDate": "2027-01-06", "reason": "Nghỉ phép" }
{ "doctorId": 1, "startDate": "2027-01-04", "startTime": "09:00", "endTime": "10:00" }
```

Dạng thứ nhất là nghỉ trọn ngày, `endDate` bỏ trống nghĩa là một ngày; không giới hạn số ngày. Dạng thứ hai là nghỉ theo giờ trong
một ngày. Người khai là tài khoản trong `X-Demo-User-Id`; mọi trường như `declaredBy` hay `createdBy` trong body bị bỏ qua.

**201** `{ "data": { "timeOff": …, "affectedAppointments": [ … ] } }`. `timeOff` có hình dạng như ở `GET`.
`affectedAppointments` là các lịch hẹn đang hoạt động nằm trong **khoảng nghỉ vừa khai**, cùng quy tắc trường theo vai trò như
ở `GET`. Lịch hẹn không bị đổi. Đề xuất đang chờ trên khung giờ vừa bị khóa chuyển sang `superseded` trong cùng giao dịch.

| HTTP | Khi nào | Thông báo |
| :---: | --- | --- |
| 400 | Thiếu hoặc sai ngày | `Ngày không hợp lệ, dùng dạng YYYY-MM-DD` |
| 400 | Sai giờ, hoặc chỉ gửi một trong hai giờ | `Giờ không hợp lệ, dùng dạng HH:MM` |
| 400 | `endDate` trước `startDate` | `Ngày cuối không được trước ngày đầu` |
| 400 | Kết thúc không sau bắt đầu | `Giờ kết thúc phải sau giờ bắt đầu` |
| 400 | Có giờ nhưng `endDate` khác `startDate` | `Nghỉ theo giờ chỉ áp dụng trong một ngày` |
| 400 | `reason` không phải chuỗi, hoặc chứa ký tự NUL | `Lý do không hợp lệ` |
| 400 | Lý do dài hơn 200 ký tự, đếm sau khi bỏ khoảng trắng hai đầu | `Lý do tối đa 200 ký tự` |
| 400 | Đã trôi qua hoàn toàn | `Khoảng nghỉ đã trôi qua` |
| 409 | Trùng khớp khoảng nghỉ còn hiệu lực | `Khoảng nghỉ này đã được khai` |

*DA-AC-3.1–3.7, 3.11–3.15, 3.18, 4.2, 4.3.*

## `POST /api/availability/time-off/:id/cancel`

Body của nhân viên: `{ "doctorId": 1 }`. **200** `{ "data": timeOff }` cùng hình dạng phần tử `timeOff` đầy đủ ở `GET`, với
`status: "cancelled"`, `cancelledBy` và `cancelledAt`. Người hủy là tài khoản trong `X-Demo-User-Id`. Lần hủy bị từ chối không đổi
người hủy đã lưu. Không kích hoạt danh sách chờ (DA-BR-15).

| HTTP | Khi nào | Thông báo |
| :---: | --- | --- |
| 403 | Khoảng nghỉ của bác sĩ khác (người gọi là bác sĩ) | `Không đủ quyền` |
| 404 | Không tồn tại, hoặc không thuộc bác sĩ nhân viên đã nêu | `Không tìm thấy khoảng nghỉ` |
| 409 | Đã hủy | `Khoảng nghỉ đã bị hủy` |
| 409 | Đã kết thúc | `Khoảng nghỉ đã kết thúc, không hủy được` |

*DA-AC-3.8–3.11, 3.13, 3.16, 3.17.*
