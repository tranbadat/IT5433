# ADR-008: Khóa khung giờ khi bác sĩ nghỉ - suy ra lúc đọc, khóa đồng thời theo bác sĩ

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-30
- **Liên quan:** [ADR-003](./003-slot-status-denormalized.md), [ADR-004](./004-transaction-lock-booking.md); chi tiết và số đo: DA-R-01, DA-R-02, DA-R-04, DA-R-05 trong [research.md](../../specs/002-doctor-availability/research.md)

## Bối cảnh

Bác sĩ (hoặc nhân viên làm thay) khai một **khoảng nghỉ**. Quy tắc cần giữ:

> **Khung giờ giao với khoảng nghỉ còn hiệu lực thì không ai đặt được, qua bất kỳ đường nào.**

Có hai câu hỏi phải trả lời.

**Câu 1 - Ghi việc "bị khóa" ở đâu?** Cột `slots.status` đã có sẵn, nhưng ba nơi đang tự đổi nó mà không biết gì về khoảng nghỉ: hủy lịch trả slot về `available`, `seed()` chạy lại mỗi lần khởi động, và nhân viên bấm "Mở lại".

**Câu 2 - Người đặt lịch và người khai nghỉ gặp nhau ở khóa nào?** ADR-004 khóa **dòng slot**. Khai nghỉ không sửa dòng slot nào, nên hai bên không chờ nhau:

| Thời điểm | Bệnh nhân An | Nhân viên Mai |
| --- | --- | --- |
| t1 | Khóa slot 09:00, thấy bác sĩ không nghỉ ✓ | |
| t2 | | Lưu khoảng nghỉ 09:00-10:00, liệt kê lịch hẹn bị ảnh hưởng → **chưa thấy lịch của An** |
| t3 | Tạo lịch hẹn, `COMMIT` | |

Kết quả: An có lịch hẹn trong giờ bác sĩ nghỉ, và **không ai được báo** để gọi cho An.

## Các phương án đã cân nhắc

### Ghi việc bị khóa ở đâu

| Phương án | Ưu | Nhược |
| --- | --- | --- |
| **A. Ghi `booked` vào slot khi khai nghỉ** | Truy vấn đọc không đổi | **Sai.** Hủy lịch hoặc khởi động lại là mất khóa. Khi hủy nghỉ không biết slot nào vốn bị nhân viên chặn |
| **B. Suy ra lúc đọc bằng một biểu thức SQL** ✅ | Không có dữ liệu thứ hai để lệch; hủy nghỉ là tự mở khóa | Mọi câu SQL cần biết "đặt được không" phải nhớ ghép biểu thức |
| **C. Bảng `slot_blocks` do trigger duy trì** | Đọc nhanh | Luật nghiệp vụ nằm trong trigger, trái lựa chọn của ADR-003 |

### Khóa đồng thời

| Phương án | Ưu | Nhược |
| --- | --- | --- |
| **Khóa dòng `doctors`** ✅ | Cùng kiểu với ADR-004, nhìn thấy ngay trong câu SQL | Mọi thay đổi lịch của một bác sĩ phải xếp hàng |
| **Advisory lock theo mã bác sĩ** | Không đụng dòng nào | Khái niệm mới; luồng nào quên gọi thì không có dấu hiệu gì |
| **Mức `SERIALIZABLE` và tự thử lại** | Không phải nghĩ thứ tự khóa | Phải viết vòng thử lại cho cả luồng cũ, dễ đổi mã lỗi cũ |

## Quyết định

**Khoảng nghỉ nằm ở bảng `time_off`. Việc slot bị khóa được suy ra lúc đọc, bằng một biểu thức duy nhất trong `src/repositories/timeOffSql.js`. Dòng `doctors` là điểm hẹn khóa giữa luồng gắn bệnh nhân vào slot và luồng đổi lịch bác sĩ.**

### Một biểu thức, dùng ở mọi nơi

```js
const blockedByTimeOff = (a) => `exists (select 1 from time_off o where ${overlapsTimeOff(a)})`;
const bookable = (a) => `${a}.status = 'available' and ${a}.date >= current_date and not ${blockedByTimeOff(a)}`;
```

`a` là bí danh bảng viết sẵn trong mã, **không bao giờ** là giá trị người dùng. Không tự viết lại điều kiện chồng giờ ở nơi khác.

### Hai chế độ khóa trên dòng `doctors`

| Chế độ | Ai dùng | Câu SQL |
| --- | --- | --- |
| **Chia sẻ** | Đặt lịch, đồng ý đề xuất, tạo đề xuất | `SELECT ... FOR SHARE OF d` |
| **Độc quyền** | Khai nghỉ, thêm/sửa/xóa ca, mở khung giờ, nhân viên tạo hoặc sửa slot | `SELECT ... FOR UPDATE` |

Khóa chia sẻ không chặn nhau, nên hai bệnh nhân đặt hai slot khác nhau của cùng bác sĩ vẫn chạy song song.

Hủy khoảng nghỉ không cần khóa bác sĩ: đó là một câu `UPDATE` có điều kiện, và nó chỉ làm slot đặt được trở lại.

### Hai quy tắc bắt buộc khi viết mã

**Quy tắc 1 - Khóa dòng `doctors` trước tiên**, trước đề xuất và slot. Đảo thứ tự là bế tắc (deadlock).

**Quy tắc 2 - Kiểm khoảng nghỉ bằng câu lệnh riêng, SAU câu lệnh khóa.** Ở mức `READ COMMITTED`, mỗi câu lệnh chụp ảnh dữ liệu lúc nó **bắt đầu**. Câu lệnh phải chờ khóa vẫn đọc các bảng khác theo ảnh cũ, nên gộp hai việc vào một câu sẽ không thấy khoảng nghỉ vừa lưu.

```js
await doctorRepository.lockBySlot(client, slotId);                  // 1. khóa bác sĩ
const slot = await slotRepository.findForUpdate(client, slotId);    // 2. khóa slot
if (await slotRepository.isBlockedByTimeOff(client, slotId)) ...    // 3. mới kiểm khoảng nghỉ
```

## Hệ quả

### Tích cực

- **Khóa không mất** khi hủy lịch, khởi động lại app hay nạp lại dữ liệu mẫu, vì không có gì được ghi vào `slots`.
- **Hủy nghỉ là xong.** Không có bước "trả slot về như cũ"; slot nhân viên chặn vẫn bị chặn, slot còn bị khoảng nghỉ khác trùm vẫn bị khóa.
- **Không bỏ sót lịch hẹn.** Đo trên bản thử lúc thiết kế, 200 lượt đặt lịch và khai nghỉ cùng lúc: có khóa bác sĩ thì sót 0, bỏ khóa thì sót 47. Đảo thứ tự khóa ở luồng đồng ý đề xuất gây 174 lần bế tắc.
- **Có test bảo vệ.** `tests/availability/concurrency.test.js` chạy đồng thời đặt lịch, đồng ý đề xuất và khai nghỉ; `tests/availability/legacy-guards.test.js` kiểm hủy lịch, chạy lại seed và nhân viên mở lại slot.
- **Đóng luôn khe hở cũ của `updateSlot()`**: đếm lịch hẹn rồi mới sửa nay nằm trong một transaction có khóa.

### Tiêu cực

- **Dễ quên.** Câu SQL mới liệt kê slot trống mà không dùng `bookable()` sẽ hiện cả slot bị khóa. Database không chặn thay được.
- **Không có ràng buộc ở database** cho quy tắc này, khác ADR-004: nó trải trên ba bảng, chỉ trigger làm được. Script chạy tay vẫn tạo được lịch hẹn trong khoảng nghỉ.
- **`slots.status` không còn đủ để biết slot đặt được hay không.** `GET /api/slots` của nhân viên vẫn trả `available` cho slot bị khóa, vì hợp đồng cũ được giữ nguyên. Muốn biết tình trạng thật thì xem `GET /api/availability`.
- **Thay đổi lịch của một bác sĩ phải xếp hàng**, và trong lúc đó bệnh nhân đặt lịch với bác sĩ ấy cũng chờ.
- **Đọc chậm hơn** vì mỗi slot thêm một `EXISTS`. Với dữ liệu demo không đáng kể; chưa đo với dữ liệu lớn.

### Khi nào cần xem lại quyết định này

- Khi bảng `time_off` hoặc `slots` lớn đến mức `EXPLAIN ANALYZE` cho thấy `EXISTS` là điểm nghẽn. Bước đầu là thêm index, chưa phải đổi phương án.
- Khi có luồng phải khóa **hai** bác sĩ cùng lúc (ví dụ chuyển lịch hẹn sang bác sĩ khác): phải khóa theo `id` tăng dần.
- Khi bỏ cột `slots.status` theo hướng nêu ở ADR-003: nên gộp hai cách tính trạng thái làm một.
