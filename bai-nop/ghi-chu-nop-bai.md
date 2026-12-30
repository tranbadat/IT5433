# Ghi chú nộp bài

Dành cho thành viên bấm nộp. Hạn cuối **23:59 ngày 05/01/2027** (giờ Việt Nam); hệ thống khóa lúc 00:00 ngày 06/01/2027. Trước hạn vẫn cập nhật được bài.

## 1. Chốt phiên bản

Làm sau khi đã commit và push mọi thay đổi, ở thư mục gốc của kho.

```sh
git status --short                                  # phải rỗng
git rev-parse HEAD                                  # SHA cần điền
git fetch origin && git branch -r --contains HEAD   # phải in ra một nhánh origin/…
```

## 2. Tạo tệp ZIP

`git archive` chỉ lấy tệp đã commit, nên không kèm `node_modules` hay kết quả test. ZIP không có lịch sử git, nên lệnh dưới thêm một tệp ghi các commit
F04, để người chấm không mở được kho vẫn thấy thứ tự các bước. Tệp đó không chứa tên hay email.

```sh
git log --reverse --date=iso-local --format='%n%h  %ad  %s' --stat 71136c1..HEAD > ../lich-su-commit.txt
git archive --format=zip --prefix=medbook-nhom11/ --add-file=../lich-su-commit.txt -o ../medbook-nhom11.zip HEAD
ls -lh ../medbook-nhom11.zip                        # giới hạn 20 MB; tại def8122 khoảng 0,6 MB, chưa tính bai-nop/
```

Tạo lại ZIP mỗi khi đổi SHA.

## 3. Điền trang nộp

| Trường | Nội dung |
| --- | --- |
| Commit / phiên bản bài nộp | `[NHÓM ĐIỀN: SHA đầy đủ từ mục 1]` |
| Link repository / minh chứng HTTPS | `[NHÓM ĐIỀN: https://github.com/<chủ kho>/<tên kho>/tree/<SHA>]`, địa chỉ kho lấy bằng `git remote get-url origin` |
| Tệp bài nộp | `medbook-nhom11.zip` |
| Ghi chú hướng dẫn chạy / xem bài | Đoạn dưới |

```text
Đề F04 Doctor Availability Management, nhóm 11. Bắt đầu từ bai-nop/README.md: có bảng 7 tiêu chí kèm minh chứng.

Đặc tả: medbook/specs/002-doctor-availability/ (spec.md, plan.md, tasks.md, data-model.md, contracts/).
Constitution: medbook/.specify/memory/constitution.md.
Truy vết: bai-nop/truy-vet.md. Nhật ký AI: bai-nop/nhat-ky-ai.md.
Test F04: medbook/tests/availability/ và medbook/tests/e2e/availability.spec.js.
Phần F04 là các commit sau 71136c1.

Chạy: cần Docker. cd medbook && docker compose up --build, mở http://localhost:4300.
Tài khoản mẫu, mật khẩu demo123: hung.bs@medbook.local (bác sĩ), mai.staff@medbook.local (nhân viên), an@medbook.local (bệnh nhân).
Test: cần Node.js từ 20.10, làm theo README.md mục 8.3. Test xóa sạch DB nó nối tới, phải đặt DATABASE_URL.
Dữ liệu bệnh nhân là giả lập.

Change Request: [NHÓM ĐIỀN: "chưa được phát tính tới ngày …" hoặc bai-nop/change-request/CR-01.md]
Còn thiếu: [NHÓM ĐIỀN: chép các mục còn đúng từ "Phần còn thiếu" trong bai-nop/README.md]
```

## 4. Kiểm trước khi nộp

Việc nhóm phải làm:

- [ ] Điền bảng thành viên trong [README.md](./README.md) và mục Giải trình cá nhân trong [nhat-ky-ai.md](./nhat-ky-ai.md)
- [ ] Mỗi thành viên có đóng góp thật bằng tài khoản GitHub của mình
- [ ] Một thành viên không điều phối F04 đọc duyệt mã
- [ ] Một người bấm giờ DA-SC-01 theo [quickstart.md](../medbook/specs/002-doctor-availability/quickstart.md) mục 5
- [ ] Ghi nhận sai lệch thứ tự ở CHK014 của [pre-merge.md](../medbook/specs/002-doctor-availability/checklists/pre-merge.md) kèm lý do
- [ ] Hỏi lại giảng viên về Change Request; nếu có thì làm theo [change-request/](./change-request/README.md)
- [ ] Push, chờ CI xanh, dán link lần chạy vào CHK019 của pre-merge.md
- [ ] Quyết định merge vào `main` hay nộp nhánh `002-doctor-availability`
- [ ] Cập nhật số test, "Phần còn thiếu" và trạng thái CR trong `bai-nop/` nếu có thay đổi

Kiểm lần cuối:

- [ ] SHA trên trang nộp có trên GitHub và trùng với phiên bản dùng tạo ZIP
- [ ] Kho để Private, giảng viên có quyền đọc. Chỉ cấp cho nhóm 10 và 12 nếu giảng viên cho phép
- [ ] Giải nén ZIP vào thư mục trống, chạy được theo README gốc
- [ ] Không còn chỗ chưa điền: `grep -rn "NHÓM ĐIỀN" bai-nop --exclude=ghi-chu-nop-bai.md`
- [ ] Không có token, mã truy cập nhóm, email thật hay dữ liệu bệnh nhân thật
- [ ] Trang nộp báo đã lưu, đúng SHA và đúng tệp
