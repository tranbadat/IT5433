# Contract: Lịch làm việc và khoảng nghỉ (`/api/availability`)

**Trạng thái**: bảy endpoint **mới**. Route: `src/routes/availability.routes.js`, gắn tại
`app.use("/api/availability", …)` trong `server.js`. Thay đổi ở endpoint cũ nằm trong
[existing-endpoints.md](./existing-endpoints.md).

## Quy ước chung

- Thành công `{ "data": … }`, lỗi `{ "error": "<tiếng Việt>" }`, header `X-Demo-User-Id` bắt buộc.
- Ngày `YYYY-MM-DD`, giờ `HH:MM` từ `00:00` đến `23:59`. `weekday` từ 1 (thứ Hai) đến 7 (Chủ nhật).
- **Bác sĩ nào** (DA-FR-002, DA-FR-031): tham số `doctorId` nằm ở body với `POST`/`PUT`, ở query với `GET`/`DELETE`.
  - Bác sĩ: không cần gửi, hệ thống lấy từ tài khoản.
  - Nhân viên: bắt buộc ở **mọi** endpoint, kể cả khi đường dẫn đã có mã ca hoặc mã khoảng nghỉ.

| Method | Đường dẫn | Việc |
| --- | --- | --- |
| GET | `/api/availability` | Xem tổng hợp lịch |
| POST | `/api/availability/shifts` | Thêm ca |
| PUT | `/api/availability/shifts/:id` | Sửa ca, gồm cả thêm, sửa, xóa giờ nghỉ giữa ca |
| DELETE | `/api/availability/shifts/:id` | Xóa ca |
| POST | `/api/availability/slots` | Mở khung giờ |
| POST | `/api/availability/time-off` | Khai nghỉ |
| POST | `/api/availability/time-off/:id/cancel` | Hủy khoảng nghỉ |

### Lỗi dùng chung, xét theo thứ tự

| HTTP | Khi nào | Thông báo |
| :---: | --- | --- |
| 400 | Body không phải JSON hợp lệ | `Dữ liệu gửi lên không đọc được` |
| 401 | Thiếu hoặc sai header | như hệ thống hiện tại |
| 403 | Người gọi là bệnh nhân; hoặc bác sĩ nêu `doctorId` của người khác | `Không đủ quyền` |
| 400 | Nhân viên không nêu `doctorId` | `Thiếu bác sĩ` |
| 400 | Dữ liệu sai, xem từng endpoint | theo từng endpoint |
| 404 | `doctorId` không tồn tại hoặc không phải số nguyên dương | `Không tìm thấy bác sĩ` |
| 500 | Lỗi không lường trước | `Lỗi máy chủ` (không kèm thông báo của PostgreSQL) |

Mọi yêu cầu bị từ chối đều không lưu gì.

## `GET /api/availability?doctorId=&from=&to=`

`from` mặc định là hôm nay theo DB, `to` mặc định là `from` cộng 6 ngày; tối đa 31 ngày. Được phép xem ngày đã qua.

**200**:

```json
{
  "data": {
    "doctor": { "id": 1, "name": "BS. Phạm Mạnh Hùng", "specialization": "Tim mạch", "room": "A-201" },
    "from": "2027-01-04",
    "to": "2027-01-10",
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
        "reason": "Họp khoa", "canCancel": true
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
- `timeOff`: khoảng nghỉ còn hiệu lực và chưa kết thúc, cộng khoảng nghỉ còn hiệu lực kết thúc sau `from`. Khi `allDay` là
  `true` thì `startTime` và `endTime` là `null`.
- `slots`: khung giờ từ `from` đến `to`. `state` là một trong `available`, `booked` (có lịch hẹn), `blocked` (nhân viên chặn),
  `timeOff` (khóa do nghỉ).
- `affectedAppointments`: lịch hẹn đang hoạt động, từ hôm nay trở đi, nằm trong khoảng nghỉ bất kỳ còn hiệu lực. **Bác sĩ** chỉ
  nhận `date`, `startTime`, `endTime`. **Nhân viên** nhận thêm `appointmentId`, `status`, `patientName`, `patientPhone`.

**Lỗi riêng** (400): `Ngày không hợp lệ, dùng dạng YYYY-MM-DD`; `Ngày cuối không được trước ngày đầu`;
`Khoảng ngày tối đa 31 ngày`.

*DA-AC-1.11 (bác sĩ xem lại lịch), 5.1–5.4.*

## `POST /api/availability/shifts` và `PUT /api/availability/shifts/:id`

`PUT` thay **toàn bộ** ca, gồm cả danh sách giờ nghỉ. Không gửi `breaks` nghĩa là ca không có giờ nghỉ.

```json
{
  "doctorId": 1, "weekday": 1, "startTime": "08:00", "endTime": "12:00", "slotMinutes": 30,
  "breaks": [{ "startTime": "10:00", "endTime": "10:15" }]
}
```

`slotMinutes` bỏ trống thì là 30.

**Thành công**: `POST` → `201`, `PUT` → `200`, `{ "data": shift }` cùng hình dạng phần tử `shifts` ở trên.

| HTTP | Khi nào | Thông báo |
| :---: | --- | --- |
| 400 | `weekday` ngoài 1–7 | `Thứ trong tuần không hợp lệ` |
| 400 | Giờ sai định dạng (`25:99`) | `Giờ không hợp lệ, dùng dạng HH:MM` |
| 400 | Kết thúc không sau bắt đầu | `Giờ kết thúc phải sau giờ bắt đầu` |
| 400 | Lượt khám ngoài 10–120, không nguyên, hoặc dài hơn ca | `Độ dài lượt khám phải là số nguyên từ 10 đến 120 phút và không dài hơn ca` |
| 400 | `breaks` không phải danh sách | `Danh sách giờ nghỉ không hợp lệ` |
| 400 | Giờ nghỉ ra ngoài ca | `Giờ nghỉ 11:45–12:15 nằm ngoài ca 08:00–12:00` |
| 400 | Hai giờ nghỉ chồng nhau | `Giờ nghỉ 10:10–10:30 chồng với giờ nghỉ 10:00–10:15` |
| 403 | `PUT` ca của bác sĩ khác (người gọi là bác sĩ) | `Không đủ quyền` |
| 404 | `PUT` ca không tồn tại, hoặc không thuộc bác sĩ nhân viên đã nêu | `Không tìm thấy ca làm việc` |
| 409 | Chồng ca khác cùng thứ | `Ca bị chồng giờ với ca 08:00–12:00 cùng thứ` |

Lần thêm bị thua trong hai yêu cầu đồng thời cũng nhận 409 này. Khung giờ và lịch hẹn đã có không đổi (DA-FR-007).

*DA-AC-1.1–1.12.*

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

*DA-AC-2.1–2.14.*

## `POST /api/availability/time-off` — khai nghỉ

```json
{ "doctorId": 1, "startDate": "2027-01-04", "endDate": "2027-01-06", "reason": "Nghỉ phép" }
{ "doctorId": 1, "startDate": "2027-01-04", "startTime": "09:00", "endTime": "10:00" }
```

Dạng thứ nhất là nghỉ trọn ngày, `endDate` bỏ trống nghĩa là một ngày. Dạng thứ hai là nghỉ theo giờ trong một ngày.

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
| 400 | Lý do dài hơn 200 ký tự | `Lý do tối đa 200 ký tự` |
| 400 | Đã trôi qua hoàn toàn | `Khoảng nghỉ đã trôi qua` |
| 409 | Trùng khớp khoảng nghỉ còn hiệu lực | `Khoảng nghỉ này đã được khai` |

*DA-AC-3.1–3.7, 3.11–3.14, 4.2, 4.3.*

## `POST /api/availability/time-off/:id/cancel`

Body của nhân viên: `{ "doctorId": 1 }`. **200** `{ "data": { "id": 5, "status": "cancelled" } }`. Không kích hoạt danh sách
chờ (DA-BR-15).

| HTTP | Khi nào | Thông báo |
| :---: | --- | --- |
| 403 | Khoảng nghỉ của bác sĩ khác (người gọi là bác sĩ) | `Không đủ quyền` |
| 404 | Không tồn tại, hoặc không thuộc bác sĩ nhân viên đã nêu | `Không tìm thấy khoảng nghỉ` |
| 409 | Đã hủy | `Khoảng nghỉ đã bị hủy` |
| 409 | Đã kết thúc | `Khoảng nghỉ đã kết thúc, không hủy được` |

*DA-AC-3.8–3.11, 3.13.*
