# Quickstart: Quản lý lịch làm việc và thời gian nghỉ của bác sĩ

Cách xác nhận tính năng chạy đúng sau khi làm xong. Hình dạng dữ liệu nằm ở [contracts](./contracts/availability-api.md).

## 0. Chuẩn bị

```bash
docker compose up --build        # trong thư mục medbook/
```

Mở <http://localhost:4300>. Mật khẩu chung `demo123`.

| Vai trò | Email | Ghi chú |
| --- | --- | --- |
| Bác sĩ | `hung.bs@medbook.local` | BS. Phạm Mạnh Hùng, bác sĩ 1 |
| Nhân viên | `mai.staff@medbook.local` | người dùng 2 |
| Bệnh nhân | `an@medbook.local` | người dùng 1 |

Các lệnh dưới dùng một ngày thứ Hai cách ít nhất một tuần và lấy mã tài khoản bác sĩ bằng đăng nhập:

```bash
API=http://localhost:4300/api
D=$(node -e 'const d=new Date();d.setUTCDate(d.getUTCDate()+7);while(d.getUTCDay()!==1)d.setUTCDate(d.getUTCDate()+1);console.log(d.toISOString().slice(0,10))')
call() { curl -s -X "$2" "$API$3" -H "Content-Type: application/json" -H "X-Demo-User-Id: $1" ${4:+-d "$4"}; echo; }
BS=$(curl -s "$API/demo-login" -H "Content-Type: application/json" -d '{"email":"hung.bs@medbook.local","password":"demo123"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).data.user.id')
```

## 1. Lịch tuần và mở khung giờ (DA-US-1, DA-US-2)

```bash
call $BS POST /availability/shifts '{"weekday":1,"startTime":"08:00","endTime":"12:00","breaks":[{"startTime":"10:00","endTime":"10:15"}]}'
call $BS POST /availability/slots "{\"from\":\"$D\",\"to\":\"$D\"}"     # created 7
call $BS POST /availability/slots "{\"from\":\"$D\",\"to\":\"$D\"}"     # created 0, overlap 7
call 1 GET "/doctors/1/slots?date=$D"                                    # bệnh nhân thấy 7 khung
```

Kết quả mong đợi: bốn khung từ 08:00 đến 10:00 và ba khung từ 10:15 đến 11:45.

Thử lỗi: ca thứ Hai 11:30–14:00 → 409 nêu ca bị chồng; giờ `25:99` → 400 tiếng Việt.

## 2. Khai nghỉ khi đã có lịch hẹn (DA-US-3)

```bash
SLOT=$(call 1 GET "/doctors/1/slots?date=$D" | node -pe 'JSON.parse(require("fs").readFileSync(0)).data.find(s=>s.startTime==="09:00").id')
call 1 POST /appointments "{\"slotId\":$SLOT}"
call 2 POST /availability/time-off "{\"doctorId\":1,\"startDate\":\"$D\",\"startTime\":\"09:00\",\"endTime\":\"10:00\",\"reason\":\"Họp khoa\"}"
```

- Trả 201, một lịch hẹn bị ảnh hưởng lúc 09:00 kèm tên và số điện thoại vì người khai là nhân viên.
- Bệnh nhân không còn thấy khung 09:30–10:00; các khung khác không đổi.
- Lịch hẹn vẫn "Chờ xác nhận" trong "Lịch của tôi".
- `declaredBy` là "Điều phối viên Mai", vai trò `staff`, dù người có lịch là bác sĩ 1.

## 3. Khoảng nghỉ giữ vững trước chức năng cũ (DA-US-4)

1. Nhân viên thêm bệnh nhân Linh vào danh sách chờ Tim mạch, rồi hủy lịch hẹn ở bước 2. Hủy thành công; khung 09:00 vẫn không
   đặt được; `GET /api/my-offers` của Linh không có đề xuất mới.
2. Nhân viên tạo tay khung 09:30–10:00 cho bác sĩ 1 vào ngày đó → 409 `Bác sĩ nghỉ trong khoảng giờ này`.
3. Nhân viên tạo khung 13:00–13:30 → 201.
4. `docker compose restart app`, kiểm lại: khoảng nghỉ và ca còn nguyên, khung giờ vẫn khóa.
5. Bác sĩ hủy khoảng nghỉ → khung 09:00 và 09:30 đặt được lại; Linh vẫn không nhận đề xuất.
   `GET /api/availability?from=$D&to=$D` của bác sĩ vẫn hiện khoảng nghỉ đó với `status: "cancelled"`, người khai là Mai và người hủy
   là BS. Phạm Mạnh Hùng.

## 4. Phân quyền

| Thao tác | Kết quả |
| --- | --- |
| Bác sĩ 1 gửi `doctorId: 2` tới bất kỳ endpoint **ghi** nào của `/availability` | 403 |
| Bác sĩ 1 gọi `GET /api/availability?doctorId=2` | 200, chỉ có ca và khoảng nghỉ; không có lý do, người khai, khung giờ, lịch hẹn |
| Nhân viên không gửi `doctorId` | 400 `Thiếu bác sĩ` |
| Bệnh nhân gọi `GET /api/availability?doctorId=1` | 403 |
| Bác sĩ gọi `POST /api/appointments/1/cancel` | 403, lịch hẹn không đổi |
| `GET /api/demo-users` | đúng 8 tài khoản |

## 5. Giao diện

1. Đăng nhập bác sĩ: vào thẳng màn hình lịch của bác sĩ, không thấy lịch hẹn của nhân viên.
2. Khai tuần làm việc năm ngày và mở khung giờ cho bốn tuần; bấm giờ, phải dưới 5 phút (DA-SC-01).
3. Đăng nhập nhân viên: mục lịch bác sĩ chưa chọn ai cho tới khi người dùng chọn.
4. Bác sĩ chọn một đồng nghiệp ở ô chọn bác sĩ: thấy nhãn "Chỉ xem", không có form hay nút hủy, không thấy lý do nghỉ.
5. Danh sách khoảng nghỉ nêu người khai; khoảng đã hủy nêu thêm người hủy và không có nút.
6. Màn hình đăng nhập ghi sáu email bác sĩ; ô chọn nhanh vẫn có 8 tài khoản.
7. Thử giao diện tối và cửa sổ hẹp.

## 6. Kiểm thử tự động

```bash
docker compose exec -T db psql -U medbook -d medbook -c "create database medbook_test"       # bỏ qua nếu đã có
docker compose exec -T db psql -U medbook -d medbook -c "create database medbook_test_e2e"   # bỏ qua nếu đã có
export DATABASE_URL=postgres://medbook:medbook@localhost:55432/medbook_test               # test xóa sạch DB này
npm run lint && npm run test:trace && npm run test:coverage
DATABASE_URL=postgres://medbook:medbook@localhost:55432/medbook_test_e2e npm run test:e2e
```

Cần Node 20.10 trở lên. Test cũ phải đạt mà không bị sửa:

```bash
git diff --stat main -- tests/api.test.js tests/waitlist.test.js 'tests/regression/*.test.js'   # phải rỗng
```
