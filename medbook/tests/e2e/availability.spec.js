// DA-US-1…5 — Lịch làm việc và thời gian nghỉ của bác sĩ (hành vi giao diện).
// Đặc tả: specs/002-doctor-availability/spec.md. Hợp đồng: contracts/availability-api.md.
const {
  test,
  expect,
  ACCOUNTS,
  PASSWORD,
  sql,
  dbToday,
  viDay,
  loginAs,
  doctorCard,
  railRow,
} = require("./fixtures");

/** Sáu tài khoản bác sĩ mẫu (data-model.md, mục 4). */
const DOCTORS = {
  hung: { email: "hung.bs@medbook.local", name: "BS. Phạm Mạnh Hùng", doctorId: 1 },
  mai: { email: "mai.bs@medbook.local", name: "BS. Nguyễn Thu Mai", doctorId: 2 },
  quan: { email: "quan.bs@medbook.local", name: "BS. Lê Minh Quân", doctorId: 3 },
  tuan: { email: "tuan.bs@medbook.local", name: "BS. Hoàng Anh Tuấn", doctorId: 4 },
  ha: { email: "ha.bs@medbook.local", name: "BS. Vũ Ngọc Hà", doctorId: 5 },
  bao: { email: "bao.bs@medbook.local", name: "BS. Đặng Quốc Bảo", doctorId: 6 },
};

const MORNING_SHIFT = { weekday: 1, startTime: "08:00", endTime: "12:00", slotMinutes: 30 };

/* ─────────────────────────────  Dựng tiền điều kiện  ───────────────────────────── */

/** Ngày thứ Hai theo giờ DB, cách hôm nay ít nhất 7 ngày để tránh khung giờ của dữ liệu mẫu. */
async function nextMonday() {
  const [row] = await sql(`
    select to_char(d, 'YYYY-MM-DD') as d
      from generate_series(current_date + 7, current_date + 13, interval '1 day') d
     where extract(isodow from d) = 1`);
  return row.d;
}

/** Mã tài khoản tra bằng đăng nhập thật, không ghi cứng (DA-R-08). */
async function userIdOf(request, email) {
  const res = await request.post("/api/demo-login", { data: { email, password: PASSWORD } });
  expect(res.ok(), `đăng nhập được bằng ${email}`).toBe(true);
  return (await res.json()).data.user.id;
}

/** Gọi API với tư cách một tài khoản. */
async function callAs(request, email, method, path, data) {
  const id = await userIdOf(request, email);
  return request.fetch(path, { method, data, headers: { "X-Demo-User-Id": String(id) } });
}

/** Như callAs nhưng dùng để dựng tiền điều kiện: phải thành công. */
async function setupAs(request, email, method, path, data) {
  const res = await callAs(request, email, method, path, data);
  expect(res.ok(), `${method} ${path}: ${await res.text()}`).toBe(true);
  return (await res.json()).data;
}

/** Thêm một khung giờ (và lịch hẹn nếu có `patientId`), trả về mã khung giờ. */
async function addSlot({ doctorId, date, start, end, status = "available", patientId, apptStatus = "booked" }) {
  const [slot] = await sql(
    `insert into slots (doctor_id, date, start_time, end_time, status)
     values ($1, $2, $3, $4, $5) returning id`,
    [doctorId, date, start, end, status],
  );
  if (patientId) {
    await sql(
      "insert into appointments (patient_id, slot_id, status, type) values ($1, $2, $3, 'in_person')",
      [patientId, slot.id, apptStatus],
    );
  }
  return slot.id;
}

/* ─────────────────────────────  Thao tác trên màn hình  ───────────────────────────── */

async function logout(page) {
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page.locator("#appShell")).toBeHidden();
}

/** Đăng xuất người đang dùng rồi đăng nhập người khác. */
async function switchTo(page, email) {
  await logout(page);
  await loginAs(page, email);
}

async function chooseDoctor(page, doctor) {
  await page.locator("#availabilityForm").getByLabel("Bác sĩ").selectOption(String(doctor.doctorId));
  await expect(page.locator("#availabilityWho")).toContainText(doctor.name);
}

async function viewRange(page, from, to) {
  const form = page.locator("#availabilityForm");
  await form.getByLabel("Từ ngày").fill(from);
  await form.getByLabel("Đến ngày").fill(to);
  await form.getByRole("button", { name: "Xem lịch" }).click();
}

/**
 * Giữ phản hồi của yêu cầu đầu tiên khớp `method` và `pattern`, để tạo lại tình huống mạng chậm mà
 * không phụ thuộc thời gian. `arrived` xong khi máy chủ đã xử lý; `release()` trả phản hồi về trang
 * và chờ trang xử lý xong. `status`, `body` thay phản hồi thật bằng một lỗi.
 */
async function holdResponse(page, method, pattern, { status, body } = {}) {
  let markArrived;
  let open;
  let markDone;
  const arrived = new Promise((resolve) => { markArrived = resolve; });
  const gate = new Promise((resolve) => { open = resolve; });
  const done = new Promise((resolve) => { markDone = resolve; });
  let isUsed = false;
  await page.route(pattern, async (route) => {
    if (isUsed || route.request().method() !== method) {
      await route.fallback();
      return;
    }
    isUsed = true;
    const response = await route.fetch();
    markArrived();
    await gate;
    await route.fulfill(status ? { status, json: body } : { response });
    markDone();
  });
  return {
    arrived,
    release: async () => {
      open();
      await done;
      // Hai khung hình: đủ để trang đọc phản hồi và chạy hết phần xử lý sau đó.
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    },
  };
}

const rows = (page, listId) => page.locator(`#${listId} .rail-row`);
const toastText = (page) => page.locator("#toast");
const viDate = (iso) => iso.split("-").reverse().join("/");

/* ═════════════════════════════  Tài khoản bác sĩ  ═════════════════════════════ */

test.describe("DA-US-5 Tài khoản bác sĩ ở màn hình đăng nhập", () => {
  test("[DA-AC-5.9] màn hình đăng nhập ghi 6 email bác sĩ, 3 vai trò, 14 tài khoản; ô chọn nhanh vẫn đúng 8 tài khoản cũ", async ({ page }) => {
    await page.goto("/");

    for (const { email, name } of Object.values(DOCTORS)) {
      const row = page.locator("#doctorAccounts li").filter({ hasText: email });
      await expect(row).toBeVisible();
      await expect(row).toContainText(name);
    }
    await expect(page.locator("#doctorAccounts li")).toHaveCount(6);

    const fact = (label) => page.locator(".auth-facts > div").filter({ hasText: label }).locator("dd");
    await expect(fact("Vai trò")).toHaveText("3");
    await expect(fact("Tài khoản demo")).toHaveText("14");

    await expect(page.locator("#quickAccount option")).toHaveCount(8);
    await expect(page.locator("#quickAccount")).not.toContainText(".bs@medbook.local");
  });

  test("[DA-AC-5.9] đăng nhập được bằng cả 6 email bác sĩ ghi trên màn hình", async ({ page }) => {
    for (const { email, name } of Object.values(DOCTORS)) {
      await loginAs(page, email);
      await expect(page.locator("#currentName")).toHaveText(name);
      await expect(page.locator("#roleBadge")).toHaveText("Bác sĩ");
      await expect(page.locator("#availabilityWho")).toContainText(name);
      await logout(page);
    }
  });
});

test.describe("DA-US-4 Bác sĩ không có quyền của nhân viên và bệnh nhân", () => {
  test("[DA-AC-4.8] [DA-BR-16] bác sĩ chỉ thấy màn hình lịch bác sĩ: không có lịch hẹn, nút xác nhận, hủy, đặt chỗ hay chặn giờ", async ({ page }) => {
    // Dữ liệu mẫu có lịch hẹn hôm nay của chính BS. Hùng (An, 08:30).
    await loginAs(page, DOCTORS.hung.email);

    await expect(page.locator("#availabilityView")).toBeVisible();
    await expect(page.locator("#staffView")).toBeHidden();
    await expect(page.locator("#patientView")).toBeHidden();
    await expect(page.locator("#appShell")).not.toContainText("Nguyễn Minh An");
    for (const name of ["Hủy", "Xác nhận", "Giữ chỗ", "Chặn giờ", "Mở lại", "Thêm khung giờ", "Tải lịch"]) {
      await expect(page.getByRole("button", { name, exact: true })).toHaveCount(0);
    }
    await expect(page.locator("#nav").getByRole("button", { name: "Lịch hẹn", exact: true })).toHaveCount(0);
    await expect(page.locator("#nav").getByRole("button", { name: "Tìm bác sĩ" })).toHaveCount(0);
  });

  test("[DA-AC-4.8] [DA-BR-16] bệnh nhân không thấy màn hình lịch bác sĩ", async ({ page }) => {
    await loginAs(page, ACCOUNTS.an.email);

    await expect(page.locator("#patientView")).toBeVisible();
    await expect(page.locator("#availabilityView")).toBeHidden();
    await expect(page.locator("#nav").getByRole("button", { name: "Khoảng nghỉ" })).toHaveCount(0);
  });
});

/* ═════════════════════════════  DA-US-1  ═════════════════════════════ */

test.describe("DA-US-1 Ca hằng tuần", () => {
  test("[DA-AC-1.1] bác sĩ thêm ca thứ Hai 08:00–12:00 có giờ nghỉ ⇒ thấy ca trong lịch, tải lại trang vẫn đúng", async ({ page }) => {
    await loginAs(page, DOCTORS.hung.email);
    await expect(page.getByText("Chưa có ca làm việc nào.")).toBeVisible();

    const form = page.locator("#shiftForm");
    await form.getByRole("combobox", { name: "Thứ", exact: true }).selectOption({ label: "Thứ Hai" });
    await form.getByLabel("Bắt đầu").fill("08:00");
    await form.getByLabel("Kết thúc").fill("12:00");
    await expect(form.getByLabel("Lượt khám (phút)")).toHaveValue("30");
    await form.getByRole("button", { name: "Thêm giờ nghỉ" }).click();
    await form.getByLabel("Nghỉ từ").fill("10:00");
    await form.getByLabel("Nghỉ đến").fill("10:15");
    await form.getByRole("button", { name: "Thêm ca" }).click();

    await expect(toastText(page)).toHaveText("Đã thêm ca làm việc");
    const expectShift = async () => {
      await expect(page.locator("#shiftList .rail-day")).toHaveText(["Thứ Hai"]);
      await expect(rows(page, "shiftList")).toHaveCount(1);
      await expect(rows(page, "shiftList").locator(".rail-time")).toHaveText(/^\s*08:00\s*12:00\s*$/);
      await expect(rows(page, "shiftList")).toContainText("Lượt khám 30 phút");
      await expect(rows(page, "shiftList")).toContainText("Nghỉ 10:00–10:15");
    };
    await expectShift();

    await page.reload();
    await expect(page.locator("#apiStatus")).toHaveText("Đã kết nối");
    await expectShift();
  });

  test("[DA-AC-1.1] nhân viên chưa chọn bác sĩ thì chưa có form nào; chọn rồi mới khai được ca, đúng cho bác sĩ đó", async ({ page }) => {
    await loginAs(page, ACCOUNTS.mai.email);

    const picker = page.locator("#availabilityForm").getByLabel("Bác sĩ");
    await expect(picker).toHaveValue("");
    await expect(picker.locator("option:checked")).toHaveText("Chọn bác sĩ");
    for (const id of ["shiftForm", "openSlotsForm", "timeOffForm"]) {
      await expect(page.locator(`#${id}`)).toBeHidden();
    }

    await chooseDoctor(page, DOCTORS.mai);
    const form = page.locator("#shiftForm");
    await form.getByRole("combobox", { name: "Thứ", exact: true }).selectOption({ label: "Thứ Tư" });
    await form.getByLabel("Bắt đầu").fill("13:00");
    await form.getByLabel("Kết thúc").fill("17:00");
    await form.getByRole("button", { name: "Thêm ca" }).click();

    await expect(rows(page, "shiftList")).toHaveCount(1);
    await expect(page.locator("#shiftList .rail-day")).toHaveText(["Thứ Tư"]);
    expect(await sql("select doctor_id, weekday, slot_minutes from work_shifts")).toEqual([
      { doctor_id: DOCTORS.mai.doctorId, weekday: 3, slot_minutes: 30 },
    ]);
  });

  test("[DA-FR-004] [DA-FR-005] [DA-FR-006] sửa ca, xóa giờ nghỉ, ca bị chồng giờ thì báo lỗi và giữ nội dung đang nhập, rồi xóa ca", async ({ page, request }) => {
    await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/shifts", {
      ...MORNING_SHIFT,
      breaks: [
        { startTime: "09:00", endTime: "09:15" },
        { startTime: "10:00", endTime: "10:15" },
      ],
    });
    await loginAs(page, DOCTORS.hung.email);
    const form = page.locator("#shiftForm");

    // Ca chồng giờ: lỗi hiện thành thông báo, dữ liệu vừa nhập còn nguyên để sửa.
    await form.getByLabel("Bắt đầu").fill("11:30");
    await form.getByLabel("Kết thúc").fill("14:00");
    await form.getByRole("button", { name: "Thêm ca" }).click();
    await expect(toastText(page)).toHaveText("Ca bị chồng giờ với ca 08:00–12:00 cùng thứ");
    await expect(form.getByLabel("Bắt đầu")).toHaveValue("11:30");
    await expect(rows(page, "shiftList")).toHaveCount(1);

    // Sửa: form nạp đúng ca đang có; bỏ giờ nghỉ thứ nhất và rút ngắn ca.
    await rows(page, "shiftList").getByRole("button", { name: "Sửa ca" }).click();
    await expect(form.getByLabel("Bắt đầu")).toHaveValue("08:00");
    await expect(form.getByLabel("Nghỉ từ")).toHaveCount(2);
    await form.getByRole("button", { name: "Xóa giờ nghỉ" }).first().click();
    await expect(form.getByLabel("Nghỉ từ")).toHaveValue("10:00");
    await form.getByLabel("Kết thúc").fill("11:00");
    await form.getByRole("button", { name: "Lưu ca" }).click();
    await expect(toastText(page)).toHaveText("Đã lưu ca làm việc");
    await expect(rows(page, "shiftList").locator(".rail-time")).toHaveText(/^\s*08:00\s*11:00\s*$/);
    await expect(rows(page, "shiftList")).toContainText("Nghỉ 10:00–10:15");
    await expect(rows(page, "shiftList")).not.toContainText("09:00–09:15");
    await expect(form.getByRole("button", { name: "Thêm ca" })).toBeVisible();

    await rows(page, "shiftList").getByRole("button", { name: "Xóa ca" }).click();
    await expect(toastText(page)).toHaveText("Đã xóa ca làm việc");
    await expect(page.getByText("Chưa có ca làm việc nào.")).toBeVisible();
    expect(await sql("select count(*)::int as n from work_shifts")).toEqual([{ n: 0 }]);
  });

  test("[DA-FR-004] mạng chậm: bấm sửa ca khác khi lần lưu trước chưa xong ⇒ nội dung đang sửa không bị xóa và lưu đúng ca", async ({ page, request }) => {
    await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/shifts", MORNING_SHIFT);
    await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/shifts", {
      ...MORNING_SHIFT, weekday: 2, startTime: "13:00", endTime: "17:00",
    });
    await loginAs(page, DOCTORS.hung.email);
    const form = page.locator("#shiftForm");
    const held = await holdResponse(page, "PUT", /\/api\/availability\/shifts\/\d+$/);

    await page.getByRole("button", { name: "Sửa ca Thứ Hai" }).click();
    await form.getByLabel("Kết thúc").fill("11:00");
    await form.getByRole("button", { name: "Lưu ca" }).click();
    await held.arrived;
    await page.getByRole("button", { name: "Sửa ca Thứ Ba" }).click();
    await form.getByLabel("Kết thúc").fill("18:00");
    await held.release();

    await expect(toastText(page)).toHaveText("Đã lưu ca làm việc");
    await expect(page.locator("#shiftFormTitle")).toHaveText("Đang sửa ca Thứ Ba 13:00–17:00");
    await expect(form.getByLabel("Bắt đầu")).toHaveValue("13:00");
    await expect(form.getByLabel("Kết thúc")).toHaveValue("18:00");
    await form.getByRole("button", { name: "Lưu ca" }).click();
    await expect(rows(page, "shiftList").nth(1).locator(".rail-time")).toHaveText(/^\s*13:00\s*18:00\s*$/);
    expect(await sql("select weekday, to_char(end_time, 'HH24:MI') as e from work_shifts order by weekday")).toEqual([
      { weekday: 1, e: "11:00" },
      { weekday: 2, e: "18:00" },
    ]);
  });

  test("[DA-FR-004] mạng chậm: sửa tiếp chính ca đang lưu ⇒ phần nhập thêm không bị xóa", async ({ page, request }) => {
    await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/shifts", MORNING_SHIFT);
    await loginAs(page, DOCTORS.hung.email);
    const form = page.locator("#shiftForm");
    const held = await holdResponse(page, "PUT", /\/api\/availability\/shifts\/\d+$/);

    await page.getByRole("button", { name: "Sửa ca Thứ Hai" }).click();
    await form.getByLabel("Kết thúc").fill("11:00");
    await form.getByRole("button", { name: "Lưu ca" }).click();
    await held.arrived;
    await form.getByLabel("Kết thúc").fill("10:30");
    await held.release();

    await expect(toastText(page)).toHaveText("Đã lưu ca làm việc");
    await expect(form.getByLabel("Kết thúc")).toHaveValue("10:30");
    await expect(form.getByRole("button", { name: "Lưu ca" })).toBeVisible();
  });

  for (const { action, method, submit, message } of [
    { action: "lưu ca", method: "PUT", submit: "Lưu ca", message: "Đã lưu ca làm việc" },
    { action: "thêm ca", method: "POST", submit: "Thêm ca", message: "Đã thêm ca làm việc" },
  ]) {
    test(`[DA-FR-004] [DA-FR-031] mạng chậm: nhân viên đổi sang bác sĩ khác khi đang ${action} ⇒ form của bác sĩ mới còn nguyên`, async ({ page, request }) => {
      await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/shifts", MORNING_SHIFT);
      await loginAs(page, ACCOUNTS.mai.email);
      await chooseDoctor(page, DOCTORS.hung);
      const form = page.locator("#shiftForm");
      const held = await holdResponse(page, method, /\/api\/availability\/shifts(\/\d+)?$/);

      if (method === "PUT") await page.getByRole("button", { name: "Sửa ca Thứ Hai" }).click();
      await form.getByRole("combobox", { name: "Thứ", exact: true }).selectOption({ label: "Thứ Năm" });
      await form.getByRole("button", { name: submit }).click();
      await held.arrived;
      await chooseDoctor(page, DOCTORS.mai);
      await form.getByLabel("Bắt đầu").fill("13:00");
      await form.getByLabel("Kết thúc").fill("17:00");
      await held.release();

      await expect(toastText(page)).toHaveText(message);
      await expect(form.getByLabel("Bắt đầu")).toHaveValue("13:00");
      await expect(form.getByLabel("Kết thúc")).toHaveValue("17:00");
      await expect(page.locator("#availabilityWho")).toContainText(DOCTORS.mai.name);
      await expect(page.getByText("Chưa có ca làm việc nào.")).toBeVisible();
    });
  }

  test("[DA-FR-004] ca đang sửa đã bị người khác xóa ⇒ báo lỗi, form về chế độ thêm và giữ nội dung để thêm lại", async ({ page, request }) => {
    const shift = await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/shifts", MORNING_SHIFT);
    await loginAs(page, DOCTORS.hung.email);
    const form = page.locator("#shiftForm");
    await page.getByRole("button", { name: "Sửa ca Thứ Hai" }).click();
    await form.getByLabel("Kết thúc").fill("11:00");
    await setupAs(request, ACCOUNTS.mai.email, "DELETE", `/api/availability/shifts/${shift.id}?doctorId=1`);

    await form.getByRole("button", { name: "Lưu ca" }).click();

    await expect(toastText(page)).toHaveText("Không tìm thấy ca làm việc");
    await expect(rows(page, "shiftList")).toHaveCount(0);
    await expect(page.locator("#shiftFormTitle")).toBeHidden();
    await expect(form.getByLabel("Kết thúc")).toHaveValue("11:00");
    await form.getByRole("button", { name: "Thêm ca" }).click();
    await expect(toastText(page)).toHaveText("Đã thêm ca làm việc");
    await expect(rows(page, "shiftList").locator(".rail-time")).toHaveText(/^\s*08:00\s*11:00\s*$/);
  });

  test("[DA-FR-004] xóa ca bằng bàn phím ⇒ tiêu điểm về tiêu đề \"Ca hằng tuần\", không rơi về đầu trang", async ({ page, request }) => {
    await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/shifts", MORNING_SHIFT);
    await loginAs(page, DOCTORS.hung.email);

    await page.getByRole("button", { name: "Xóa ca Thứ Hai" }).press("Enter");

    await expect(page.getByText("Chưa có ca làm việc nào.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ca hằng tuần" })).toBeFocused();
  });
});

/* ═════════════════════════════  DA-US-2  ═════════════════════════════ */

test.describe("DA-US-2 Mở khung giờ", () => {
  test("[DA-AC-2.1] bác sĩ mở một ngày thứ Hai theo ca 08:00–12:00 ⇒ 8 khung; bệnh nhân thấy đủ 8 và đặt được một khung", async ({ page, request }) => {
    const day = await nextMonday();
    await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/shifts", MORNING_SHIFT);
    await loginAs(page, DOCTORS.hung.email);

    const form = page.locator("#openSlotsForm");
    await form.getByLabel("Từ ngày").fill(day);
    await form.getByLabel("Đến ngày").fill(day);
    await form.getByRole("button", { name: "Mở khung giờ" }).click();
    await expect(page.locator("#openSlotsResult")).toContainText("Đã tạo 8 khung giờ");

    await switchTo(page, ACCOUNTS.nhi.email);
    await page.getByLabel("Ngày khám").fill(day);
    await doctorCard(page, DOCTORS.hung.name).getByRole("button", { name: "Xem giờ" }).click();
    await expect(rows(page, "slotList").locator(".rail-time b")).toHaveText([
      "08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
    ]);
    await railRow(page, "slotList", "11:30").filter({ hasText: "12:00" })
      .getByRole("button", { name: "Giữ chỗ" }).click();
    await expect(toastText(page)).toHaveText("Đã giữ chỗ, chờ nhân viên xác nhận");
    await expect(rows(page, "slotList")).toHaveCount(7);
    await expect(railRow(page, "myAppointments", DOCTORS.hung.name)).toContainText("11:30");
  });

  test("[DA-FR-014] kết quả nêu số bỏ qua theo từng lý do; khoảng ngày không có ca thì nói rõ", async ({ page, request }) => {
    const day = await nextMonday();
    await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/shifts", MORNING_SHIFT);
    await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/time-off", {
      startDate: day, startTime: "09:00", endTime: "10:00",
    });
    await addSlot({ doctorId: 1, date: day, start: "10:30", end: "11:00" });
    await loginAs(page, DOCTORS.hung.email);
    const form = page.locator("#openSlotsForm");
    const result = page.locator("#openSlotsResult");

    await form.getByLabel("Từ ngày").fill(day);
    await form.getByLabel("Đến ngày").fill(day);
    await form.getByRole("button", { name: "Mở khung giờ" }).click();
    await expect(result).toContainText("Đã tạo 5 khung giờ");
    await expect(result).toContainText("2 khung bỏ qua vì bác sĩ nghỉ");
    await expect(result).toContainText("1 khung bỏ qua vì chồng khung giờ đã có");

    const [{ tuesday }] = await sql("select to_char($1::date + 1, 'YYYY-MM-DD') as tuesday", [day]);
    await form.getByLabel("Từ ngày").fill(tuesday);
    await form.getByLabel("Đến ngày").fill(tuesday);
    await form.getByRole("button", { name: "Mở khung giờ" }).click();
    await expect(result).toContainText("Khoảng ngày này không có ca làm việc");
    await expect(result).not.toContainText("Đã tạo");
  });
});

/* ═════════════════════════════  DA-US-3  ═════════════════════════════ */

test.describe("DA-US-3 Khoảng nghỉ", () => {
  test("[DA-AC-3.1] [DA-BR-09] bác sĩ khai nghỉ trọn ngày ⇒ 8 khung giờ biến mất với bệnh nhân, đặt thẳng bị từ chối; lý do chứa thẻ HTML hiện thành chữ", async ({ page, request }) => {
    const day = await nextMonday();
    const reason = "<img src=x onerror=\"window.__xss=1\"><b>Họp khoa</b>";
    await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/shifts", MORNING_SHIFT);
    await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/slots", { from: day, to: day });
    const [{ id: slotId }] = await sql(
      "select id from slots where doctor_id = 1 and date = $1 order by start_time limit 1", [day]);

    await loginAs(page, ACCOUNTS.an.email);
    // 2 khung trống của dữ liệu mẫu cộng 8 khung vừa mở.
    await expect(doctorCard(page, DOCTORS.hung.name).getByText("giờ trống")).toHaveText("10giờ trống");

    await switchTo(page, DOCTORS.hung.email);
    const form = page.locator("#timeOffForm");
    await expect(form.getByLabel("Trọn ngày")).toBeChecked();
    await form.getByLabel("Ngày đầu").fill(day);
    await form.getByLabel("Ngày cuối").fill(day);
    await form.getByLabel("Lý do (không bắt buộc)").fill(reason);
    await form.getByRole("button", { name: "Khai nghỉ" }).click();

    await expect(toastText(page)).toHaveText("Đã khai khoảng nghỉ");
    await expect(page.locator("#timeOffAffected")).toContainText("Không có lịch hẹn nào trong khoảng nghỉ vừa khai");
    const row = rows(page, "timeOffList");
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("Trọn ngày");
    await expect(row).toContainText(viDate(day));
    await expect(row).toContainText(reason);
    await expect(row.locator("img, b", { hasText: "Họp khoa" })).toHaveCount(0);
    await expect(page.locator("#availabilityView img")).toHaveCount(0);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();

    await switchTo(page, ACCOUNTS.an.email);
    await expect(doctorCard(page, DOCTORS.hung.name).getByText("giờ trống")).toHaveText("2giờ trống");
    await page.getByLabel("Ngày khám").fill(day);
    await doctorCard(page, DOCTORS.hung.name).getByRole("button", { name: "Xem giờ" }).click();
    await expect(page.getByText("Bác sĩ này không còn giờ trống cho lựa chọn hiện tại.")).toBeVisible();
    const booking = await callAs(request, ACCOUNTS.an.email, "POST", "/api/appointments", { slotId });
    expect(booking.status()).toBe(409);
    expect(await booking.json()).toEqual({ error: "Khung giờ đã được đặt" });
  });

  test("[DA-AC-3.13] [DA-BR-12] [DA-BR-16] nhân viên khai nghỉ thay ⇒ lịch hẹn giữ nguyên và được liệt kê kèm tên, số điện thoại; bác sĩ thấy khoảng nghỉ và hủy được", async ({ page }) => {
    const day = await nextMonday();
    const freeSlot = await addSlot({ doctorId: 2, date: day, start: "08:00", end: "08:30" });
    const bookedSlot = await addSlot({
      doctorId: 2, date: day, start: "09:00", end: "09:30", status: "booked", patientId: 5,
    });
    await loginAs(page, ACCOUNTS.mai.email);
    await chooseDoctor(page, DOCTORS.mai);

    const form = page.locator("#timeOffForm");
    await form.getByLabel("Ngày đầu").fill(day);
    await form.getByLabel("Ngày cuối").fill("");
    await form.getByLabel("Lý do (không bắt buộc)").fill("Hội thảo");
    await form.getByRole("button", { name: "Khai nghỉ" }).click();

    const affected = page.locator("#timeOffAffected");
    await expect(affected).toContainText("1 lịch hẹn nằm trong khoảng nghỉ vừa khai");
    await expect(affected.locator(".rail-row")).toHaveCount(1);
    await expect(affected.locator(".rail-row")).toContainText("09:00");
    await expect(affected.locator(".rail-row")).toContainText("Đỗ Hoàng Nam");
    await expect(affected.locator(".rail-row")).toContainText("0901 000 005");
    expect(await sql("select status from appointments where slot_id = $1", [bookedSlot])).toEqual([{ status: "booked" }]);

    await switchTo(page, ACCOUNTS.nhi.email);
    await page.getByLabel("Ngày khám").fill(day);
    await doctorCard(page, DOCTORS.mai.name).getByRole("button", { name: "Xem giờ" }).click();
    await expect(page.getByText("Bác sĩ này không còn giờ trống cho lựa chọn hiện tại.")).toBeVisible();

    await switchTo(page, DOCTORS.mai.email);
    const row = rows(page, "timeOffList").filter({ hasText: "Hội thảo" });
    await expect(row).toContainText("Khai bởi Điều phối viên Mai (Nhân viên)");
    await row.getByRole("button", { name: "Hủy khoảng nghỉ" }).click();
    await expect(toastText(page)).toHaveText("Đã hủy khoảng nghỉ");

    await switchTo(page, ACCOUNTS.nhi.email);
    await page.getByLabel("Ngày khám").fill(day);
    await doctorCard(page, DOCTORS.mai.name).getByRole("button", { name: "Xem giờ" }).click();
    await expect(rows(page, "slotList")).toHaveCount(1);
    await expect(rows(page, "slotList").locator(`[data-book="${freeSlot}"]`)).toBeVisible();
  });

  test("[DA-AC-3.16] [DA-BR-22] bác sĩ hủy khoảng nghỉ do Mai khai ⇒ danh sách vẫn hiện \"Đã hủy\", người khai, người hủy; nhân viên hủy lại bị từ chối", async ({ page, browser, request }) => {
    const day = await nextMonday();
    await setupAs(request, ACCOUNTS.mai.email, "POST", "/api/availability/time-off", {
      doctorId: 1, startDate: day, startTime: "09:00", endTime: "10:00", reason: "Họp khoa",
    });

    // Nhân viên mở sẵn màn hình, thấy khoảng nghỉ còn hiệu lực và nút hủy.
    const staffContext = await browser.newContext();
    const staffPage = await staffContext.newPage();
    await loginAs(staffPage, ACCOUNTS.mai.email);
    await chooseDoctor(staffPage, DOCTORS.hung);
    await viewRange(staffPage, day, day);
    const staffRow = rows(staffPage, "timeOffList").filter({ hasText: "Họp khoa" });
    await expect(staffRow.getByRole("button", { name: "Hủy khoảng nghỉ" })).toBeVisible();

    await loginAs(page, DOCTORS.hung.email);
    await viewRange(page, day, day);
    const row = rows(page, "timeOffList").filter({ hasText: "Họp khoa" });
    await expect(row).toContainText("09:00–10:00");
    await expect(row).toContainText(/Khai bởi Điều phối viên Mai \(Nhân viên\) lúc \d{2}:\d{2} \d{2}\/\d{2}\/\d{4}/);
    await row.getByRole("button", { name: "Hủy khoảng nghỉ" }).click();

    const expectCancelled = async (target) => {
      await expect(target).toContainText("Đã hủy");
      await expect(target).toContainText("Khai bởi Điều phối viên Mai (Nhân viên)");
      await expect(target).toContainText(/Hủy bởi BS\. Phạm Mạnh Hùng \(Bác sĩ\) lúc \d{2}:\d{2} \d{2}\/\d{2}\/\d{4}/);
      await expect(target.getByRole("button")).toHaveCount(0);
    };
    await expectCancelled(row);

    // Màn hình cũ của nhân viên: bấm hủy lần nữa thì bị từ chối, rồi danh sách được tải lại cho đúng.
    await staffRow.getByRole("button", { name: "Hủy khoảng nghỉ" }).click();
    await expect(toastText(staffPage)).toHaveText("Khoảng nghỉ đã bị hủy");
    await expectCancelled(staffRow);
    await staffContext.close();
  });

  test("[DA-FR-016] khai nghỉ theo giờ trong một ngày; giờ bị đảo ngược thì báo lỗi và không lưu", async ({ page }) => {
    const day = await nextMonday();
    await loginAs(page, DOCTORS.hung.email);
    const form = page.locator("#timeOffForm");

    await form.getByLabel("Theo giờ").check();
    await expect(form.getByLabel("Ngày cuối")).toBeHidden();
    await form.getByLabel("Ngày nghỉ").fill(day);
    await form.getByLabel("Nghỉ từ").fill("10:00");
    await form.getByLabel("Nghỉ đến").fill("09:00");
    await form.getByRole("button", { name: "Khai nghỉ" }).click();
    await expect(toastText(page)).toHaveText("Giờ kết thúc phải sau giờ bắt đầu");
    expect(await sql("select count(*)::int as n from time_off")).toEqual([{ n: 0 }]);

    await form.getByLabel("Nghỉ đến").fill("11:30");
    await form.getByRole("button", { name: "Khai nghỉ" }).click();
    await expect(rows(page, "timeOffList")).toHaveCount(1);
    await expect(rows(page, "timeOffList")).toContainText("10:00–11:30");
  });

  test("[DA-FR-021] hủy khoảng nghỉ bằng bàn phím ⇒ tiêu điểm về tiêu đề \"Khoảng nghỉ\", kể cả khi người khác đã hủy trước", async ({ page, request }) => {
    const day = await nextMonday();
    const declare = (startTime, endTime) =>
      setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/time-off", { startDate: day, startTime, endTime });
    await declare("08:00", "09:00");
    const { timeOff: second } = await declare("10:00", "11:00");
    await loginAs(page, DOCTORS.hung.email);
    const heading = page.getByRole("heading", { name: "Khoảng nghỉ" });
    const cancelButton = (hours) => page.getByRole("button", { name: `Hủy khoảng nghỉ ${hours}` });

    await cancelButton("08:00–09:00").press("Enter");
    await expect(toastText(page)).toHaveText("Đã hủy khoảng nghỉ");
    await expect(cancelButton("08:00–09:00")).toHaveCount(0);
    await expect(heading).toBeFocused();

    await setupAs(request, DOCTORS.hung.email, "POST", `/api/availability/time-off/${second.id}/cancel`);
    await cancelButton("10:00–11:00").press("Enter");
    await expect(toastText(page)).toHaveText("Khoảng nghỉ đã bị hủy");
    await expect(cancelButton("10:00–11:00")).toHaveCount(0);
    await expect(heading).toBeFocused();
  });

  test("[DA-FR-019] [DA-FR-021] mạng chậm: hủy khoảng nghỉ cũ xong sau khi khai khoảng mới ⇒ lịch hẹn bị ảnh hưởng của khoảng mới vẫn hiện", async ({ page, request }) => {
    const day = await nextMonday();
    await addSlot({ doctorId: 1, date: day, start: "09:00", end: "09:30", status: "booked", patientId: 5 });
    await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/time-off", {
      startDate: day, startTime: "14:00", endTime: "15:00",
    });
    await loginAs(page, ACCOUNTS.mai.email);
    await chooseDoctor(page, DOCTORS.hung);
    const form = page.locator("#timeOffForm");
    const held = await holdResponse(page, "POST", /\/time-off\/\d+\/cancel$/);

    await page.getByRole("button", { name: "Hủy khoảng nghỉ 14:00–15:00" }).click();
    await held.arrived;
    await form.getByLabel("Ngày đầu").fill(day);
    await form.getByRole("button", { name: "Khai nghỉ" }).click();
    await expect(page.locator("#timeOffAffected")).toContainText("Đỗ Hoàng Nam");
    await held.release();

    await expect(toastText(page)).toHaveText("Đã hủy khoảng nghỉ");
    await expect(page.locator("#timeOffAffected")).toContainText("Đỗ Hoàng Nam");
  });
});

/* ═════════════════════════════  DA-US-4  ═════════════════════════════ */

test.describe("DA-US-4 Khoảng nghỉ được giữ vững trước chức năng cũ", () => {
  test("[DA-AC-4.4] [DA-BR-19] nhân viên bấm \"Mở lại\" khung giờ đang trong khoảng nghỉ ⇒ báo bác sĩ nghỉ, khung giờ và khoảng nghỉ không đổi", async ({ page, request }) => {
    const day = await nextMonday();
    const slotId = await addSlot({ doctorId: 1, date: day, start: "09:00", end: "09:30", status: "booked" });
    await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/time-off", {
      startDate: day, startTime: "09:00", endTime: "10:00",
    });
    await loginAs(page, ACCOUNTS.mai.email);
    await page.locator("#staffDate").fill(day);
    const row = rows(page, "manageSlots").filter({ hasText: DOCTORS.hung.name });
    await expect(row).toHaveCount(1);

    await row.getByRole("button", { name: "Mở lại" }).click();

    await expect(toastText(page)).toHaveText("Bác sĩ nghỉ trong khoảng giờ này");
    await expect(row).toContainText("Đã đặt");
    await expect(row.getByRole("button", { name: "Mở lại" })).toBeVisible();
    expect(await sql("select status from slots where id = $1", [slotId])).toEqual([{ status: "booked" }]);
    expect(await sql("select status from time_off")).toEqual([{ status: "active" }]);
    expect(await sql("select count(*)::int as n from appointment_offers")).toEqual([{ n: 0 }]);
  });
});

/* ═════════════════════════════  DA-US-5  ═════════════════════════════ */

test.describe("DA-US-5 Tổng quan lịch và lịch hẹn cần xử lý", () => {
  test("[DA-AC-5.1] bác sĩ thấy ca, giờ nghỉ giữa ca, khoảng nghỉ và phân biệt được bốn tình trạng khung giờ bằng chữ", async ({ page, request }) => {
    const day = await nextMonday();
    await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/shifts", {
      ...MORNING_SHIFT, breaks: [{ startTime: "10:00", endTime: "10:15" }],
    });
    await addSlot({ doctorId: 1, date: day, start: "08:00", end: "08:30" });
    await addSlot({ doctorId: 1, date: day, start: "08:30", end: "09:00", status: "booked", patientId: 5 });
    await addSlot({ doctorId: 1, date: day, start: "09:00", end: "09:30", status: "booked" });
    await addSlot({ doctorId: 1, date: day, start: "11:00", end: "11:30" });
    await addSlot({ doctorId: 1, date: day, start: "11:30", end: "12:00", status: "booked", patientId: 4 });
    await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/time-off", {
      startDate: day, startTime: "11:00", endTime: "12:00", reason: "Họp khoa",
    });
    await loginAs(page, DOCTORS.hung.email);
    await viewRange(page, day, day);

    await expect(page.locator("#slotOverview .rail-day")).toContainText([viDay(day)]);
    const slots = rows(page, "slotOverview");
    await expect(slots.locator(".rail-time b")).toHaveText(["08:00", "08:30", "09:00", "11:00", "11:30"]);
    await expect(slots.locator(".chip:first-child")).toHaveText([
      "Còn trống", "Đã có lịch hẹn", "Bị chặn", "Khóa do nghỉ", "Đã có lịch hẹn",
    ]);
    // Chỉ khung có lịch hẹn nằm trong khoảng nghỉ mang dấu hiệu riêng.
    await expect(slots.filter({ hasText: "Trong khoảng nghỉ" })).toHaveCount(1);
    await expect(slots.nth(4)).toContainText("Trong khoảng nghỉ");

    await expect(rows(page, "shiftList")).toContainText("Nghỉ 10:00–10:15");
    await expect(rows(page, "timeOffList")).toContainText("11:00–12:00");
    // Bác sĩ chỉ thấy ngày và giờ của lịch hẹn cần xử lý.
    await expect(rows(page, "affectedList")).toHaveCount(1);
    await expect(rows(page, "affectedList")).toContainText("11:30");
    await expect(page.locator("#availabilityView")).not.toContainText("Phạm Thảo Nhi");
    await expect(page.locator("#availabilityView")).not.toContainText("0901 000 004");
  });

  test("[DA-AC-5.2] nhân viên xem lịch bác sĩ ⇒ thấy khoảng nghỉ và lịch hẹn cần xử lý kèm tên, số điện thoại; hủy lịch hẹn thì dòng đó biến mất", async ({ page, request }) => {
    const [day, today] = [await nextMonday(), await dbToday()];
    await addSlot({ doctorId: 1, date: day, start: "09:00", end: "09:30", status: "booked", patientId: 5, apptStatus: "confirmed" });
    await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/time-off", {
      startDate: day, reason: "Họp khoa",
    });
    await loginAs(page, ACCOUNTS.mai.email);
    await chooseDoctor(page, DOCTORS.hung);
    // Danh sách cần xử lý không phụ thuộc khoảng ngày đang xem (DA-BR-25).
    await viewRange(page, today, today);

    await expect(rows(page, "timeOffList")).toContainText("Họp khoa");
    const affected = rows(page, "affectedList");
    await expect(affected).toHaveCount(1);
    await expect(affected).toContainText("09:00");
    await expect(affected).toContainText("Đỗ Hoàng Nam");
    await expect(affected).toContainText("0901 000 005");
    await expect(affected).toContainText("Đã xác nhận");

    await page.locator("#staffDate").fill(day);
    await railRow(page, "staffAppointments", "Đỗ Hoàng Nam").getByRole("button", { name: "Hủy", exact: true }).click();
    await expect(affected).toHaveCount(0);
    await expect(page.getByText("Không có lịch hẹn nào cần xử lý.")).toBeVisible();
  });

  test("[DA-AC-5.4] bệnh nhân chỉ thấy khung giờ đặt được, không thấy khoảng nghỉ hay lý do nghỉ, cố xem lịch bác sĩ thì bị từ chối", async ({ page, request }) => {
    const day = await nextMonday();
    await addSlot({ doctorId: 1, date: day, start: "08:00", end: "08:30" });
    await addSlot({ doctorId: 1, date: day, start: "09:00", end: "09:30" });
    await setupAs(request, DOCTORS.hung.email, "POST", "/api/availability/time-off", {
      startDate: day, startTime: "09:00", endTime: "10:00", reason: "Khám sức khỏe riêng",
    });
    await loginAs(page, ACCOUNTS.an.email);
    await page.getByLabel("Ngày khám").fill(day);
    await doctorCard(page, DOCTORS.hung.name).getByRole("button", { name: "Xem giờ" }).click();

    await expect(rows(page, "slotList").locator(".rail-time b")).toHaveText(["08:00"]);
    await expect(page.locator("#availabilityView")).toBeHidden();
    await expect(page.locator("body")).not.toContainText("Khám sức khỏe riêng");

    const res = await callAs(request, ACCOUNTS.an.email, "GET", "/api/availability?doctorId=1");
    expect(res.status()).toBe(403);
    expect(await res.text()).not.toContain("Khám sức khỏe riêng");
  });

  test("[DA-AC-5.6] [DA-BR-16] [DA-BR-21] bác sĩ xem lịch đồng nghiệp ⇒ nhãn \"Chỉ xem\", không có form hay nút thay đổi, không có lý do nghỉ; gửi thẳng thì 403", async ({ page, request }) => {
    const day = await nextMonday();
    const shift = await setupAs(request, DOCTORS.mai.email, "POST", "/api/availability/shifts", MORNING_SHIFT);
    const { timeOff } = await setupAs(request, DOCTORS.mai.email, "POST", "/api/availability/time-off", {
      startDate: day, reason: "Việc gia đình",
    });
    await loginAs(page, DOCTORS.hung.email);
    await expect(page.locator("#shiftForm")).toBeVisible();
    await expect(page.locator("#availabilityReadonly")).toBeHidden();

    await chooseDoctor(page, DOCTORS.mai);

    await expect(page.locator("#availabilityReadonly")).toHaveText("Chỉ xem");
    await expect(rows(page, "shiftList").locator(".rail-time")).toHaveText(/^\s*08:00\s*12:00\s*$/);
    await expect(rows(page, "timeOffList")).toContainText(viDate(day));
    for (const id of ["shiftForm", "openSlotsForm", "timeOffForm", "slotOverview", "affectedList"]) {
      await expect(page.locator(`#${id}`)).toBeHidden();
    }
    await expect(page.locator("#availabilityBody").getByRole("button")).toHaveCount(0);
    await expect(page.locator("#availabilityBody")).not.toContainText("Việc gia đình");
    await expect(page.locator("#availabilityBody")).not.toContainText("Khai bởi");

    const attempts = [
      ["POST", "/api/availability/shifts", { ...MORNING_SHIFT, weekday: 2, doctorId: 2 }],
      ["PUT", `/api/availability/shifts/${shift.id}`, { ...MORNING_SHIFT, endTime: "10:00", doctorId: 2 }],
      ["DELETE", `/api/availability/shifts/${shift.id}?doctorId=2`],
      ["POST", "/api/availability/slots", { doctorId: 2, from: day, to: day }],
      ["POST", "/api/availability/time-off", { doctorId: 2, startDate: day, startTime: "09:00", endTime: "10:00" }],
      ["POST", `/api/availability/time-off/${timeOff.id}/cancel`, { doctorId: 2 }],
    ];
    for (const [method, path, data] of attempts) {
      const res = await callAs(request, DOCTORS.hung.email, method, path, data);
      expect(res.status(), `${method} ${path}`).toBe(403);
    }
    expect(await sql("select weekday, to_char(end_time, 'HH24:MI') as e from work_shifts")).toEqual([{ weekday: 1, e: "12:00" }]);
    expect(await sql("select status from time_off")).toEqual([{ status: "active" }]);
    expect(await sql("select count(*)::int as n from slots where date = $1", [day])).toEqual([{ n: 0 }]);

    // Quay về lịch của mình thì lại thao tác được.
    await chooseDoctor(page, DOCTORS.hung);
    await expect(page.locator("#shiftForm")).toBeVisible();
    await expect(page.locator("#availabilityReadonly")).toBeHidden();
  });

  test("[DA-FR-026] khoảng ngày vừa bấm \"Xem lịch\" không bị lần tải lại đến sau ghi đè", async ({ page }) => {
    const day = await nextMonday();
    await loginAs(page, DOCTORS.hung.email);
    const held = await holdResponse(page, "GET", new RegExp(`/api/availability\\?.*from=${day}`));

    await viewRange(page, day, day);
    await held.arrived;
    // Lần tải lại do một thay đổi khác gây ra, tới khi "Xem lịch" chưa có phản hồi.
    const reloaded = page.waitForResponse(/\/api\/availability(\?|$)/);
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("medbook:reload")));
    await reloaded;
    await held.release();

    await expect(page.locator("#availabilityFrom")).toHaveValue(day);
    await expect(page.locator("#availabilityTo")).toHaveValue(day);
  });

  test("[DA-FR-026] khoảng ngày bị từ chối ⇒ báo lỗi, các lần tải sau vẫn dùng khoảng đang xem", async ({ page }) => {
    const day = await nextMonday();
    const today = await dbToday();
    await loginAs(page, DOCTORS.hung.email);
    const held = await holdResponse(page, "GET", new RegExp(`/api/availability\\?.*from=${day}`));

    await viewRange(page, day, today);
    await held.arrived;
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("medbook:reload")));
    await held.release();
    await expect(toastText(page)).toHaveText("Ngày cuối không được trước ngày đầu");
    await expect(page.locator("#availabilityFrom")).toHaveValue(today);

    await page.locator("#shiftForm").getByRole("button", { name: "Thêm ca" }).click();
    await expect(toastText(page)).toHaveText("Đã thêm ca làm việc");
    await expect(rows(page, "shiftList")).toHaveCount(1);
    await expect(page.locator("#apiStatus")).toHaveText("Đã kết nối");
  });

  test("[DA-FR-027] lần tải của bác sĩ trước bị lỗi sau khi nhân viên đã chuyển sang bác sĩ khác ⇒ không báo lỗi", async ({ page }) => {
    await loginAs(page, ACCOUNTS.mai.email);
    const held = await holdResponse(page, "GET", /\/api\/availability\?.*doctorId=1/, {
      status: 500, body: { error: "Lỗi máy chủ" },
    });

    await page.locator("#availabilityForm").getByLabel("Bác sĩ").selectOption(String(DOCTORS.hung.doctorId));
    await held.arrived;
    await chooseDoctor(page, DOCTORS.mai);
    await held.release();

    await expect(toastText(page)).not.toHaveText("Lỗi máy chủ");
    await expect(page.locator("#availabilityWho")).toContainText(DOCTORS.mai.name);
    await expect(page.locator("#shiftForm")).toBeVisible();
  });
});
