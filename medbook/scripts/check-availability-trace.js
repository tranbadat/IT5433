#!/usr/bin/env node
// Cổng truy vết cho tính năng F04 (specs/002-doctor-availability). FAIL (exit 1) khi:
//   1. Có DA-AC-* hoặc DA-BR-* trong spec chưa có test nào mang mã trong TIÊU ĐỀ.
//        - Mọi tiêu chí (trừ API_EXEMPT) cần test trong tests/availability/.
//        - Tiêu chí ở dòng E2E của bảng "Kiểm thử" trong plan.md cần thêm test E2E.
//   2. Tiêu đề test gắn mã không có trong spec, hoặc có .only / .skip / .todo / .fixme.
//   3. Không đọc được mã nào từ spec hoặc plan (định dạng đã đổi ⇒ không được im lặng cho qua).
//
// Tách khỏi check-traceability.js để cổng của chức năng cũ không bị sửa theo (DA-R-19).

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const FEATURE_DIR = path.join(ROOT, "specs", "002-doctor-availability");
const SPEC_FILE = path.join(FEATURE_DIR, "spec.md");
const PLAN_FILE = path.join(FEATURE_DIR, "plan.md");
const API_DIR = path.join(ROOT, "tests", "availability");
const E2E_FILE = path.join(ROOT, "tests", "e2e", "availability.spec.js");
const OUT_DIR = path.join(ROOT, "test-results");
const OUT_FILE = path.join(OUT_DIR, "traceability-availability.md");

// Nội dung thuần màn hình đăng nhập: chỉ kiểm được bằng E2E (plan.md, mục Kiểm thử).
const API_EXEMPT = new Set(["DA-AC-5.9"]);

// Bắt test("tiêu đề"...) và it("tiêu đề"...), không bắt test.describe / test.before.
const TITLE_RE = /(?:^|[^.\w])(?:test|it)\s*\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1/g;
const FORBIDDEN_RE = /\b(?:test|it|describe)(?:\.describe)?\.(only|skip|todo|fixme)\b|\{\s*(?:skip|todo|only)\s*:/g;

const rel = (file) => path.relative(ROOT, file).split(path.sep).join("/");
const readText = (file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");
const unique = (values) => [...new Set(values)];

// ---------- Đọc spec và plan ----------
function readAcceptanceCriteria(spec) {
  return unique([...spec.matchAll(/^\d+\. \*\*(DA-AC-\d+\.\d+)\*\*/gm)].map((m) => m[1]));
}

function readBusinessRules(spec) {
  return unique([...spec.matchAll(/^\| \*\*(DA-BR-\d{2})\*\* \|/gm)].map((m) => m[1]));
}

function readE2eCriteria(plan) {
  const row = plan.match(/^\| `tests\/e2e\/availability\.spec\.js` \|[^|]*\|([^|]*)\|/m);
  return row ? [...row[1].matchAll(/\d+\.\d+/g)].map((m) => `DA-AC-${m[0]}`) : [];
}

// ---------- Đọc test ----------
function listTestFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((name) => name.endsWith(".test.js")).sort()
    .map((name) => path.join(dir, name));
}

function readTests(files, kind) {
  return files.flatMap((file) =>
    [...readText(file).matchAll(TITLE_RE)].map((m) => ({
      kind,
      file: rel(file),
      title: m[2],
      codes: unique([...m[2].matchAll(/DA-(?:AC-\d+\.\d+|BR-\d+)/g)].map((code) => code[0])),
    })),
  );
}

function findForbidden(files) {
  return files.flatMap((file) => {
    const source = readText(file);
    return [...source.matchAll(FORBIDDEN_RE)].map((m) => {
      const line = source.slice(0, m.index).split("\n").length;
      return `${rel(file)}:${line} — dùng "${m[0].trim()}" (test phải luôn chạy đủ)`;
    });
  });
}

// ---------- Đối chiếu ----------
function buildRows(ids, tests, needsOf) {
  return ids.map((id) => {
    const api = tests.filter((t) => t.kind === "API" && t.codes.includes(id)).length;
    const e2e = tests.filter((t) => t.kind === "E2E" && t.codes.includes(id)).length;
    const needs = needsOf(id);
    const missing = needs.filter((need) =>
      need === "API" ? api === 0 : need === "E2E" ? e2e === 0 : api + e2e === 0);
    return { id, api, e2e, needs, missing };
  });
}

function collectErrors({ criteria, rules, e2eCriteria, tests, forbidden, rows }) {
  const known = new Set([...criteria, ...rules]);
  return [
    ...(criteria.length ? [] : [`Không đọc được DA-AC nào từ ${rel(SPEC_FILE)}`]),
    ...(rules.length ? [] : [`Không đọc được DA-BR nào từ ${rel(SPEC_FILE)}`]),
    ...(e2eCriteria.length ? [] : [`Không đọc được dòng E2E của bảng Kiểm thử trong ${rel(PLAN_FILE)}`]),
    ...forbidden,
    ...e2eCriteria.filter((id) => !known.has(id)).map((id) => `${rel(PLAN_FILE)} nêu ${id} không có trong spec`),
    ...tests.flatMap((t) => t.codes.filter((code) => !known.has(code))
      .map((code) => `${t.file}: "${t.title}" gắn ${code} — mã không có trong spec`)),
    ...rows.filter((row) => row.missing.length).map((row) => `${row.id} chưa có test ${row.missing.join(" + ")}`),
  ];
}

function renderReport({ acRows, brRows, tests, errors }) {
  const table = (rows) => rows.map((r) =>
    `| ${r.id} | ${r.needs.join(" + ")} | ${r.api} | ${r.e2e} | ${r.missing.length ? "❌" : "✅"} |`);
  const count = (kind) => tests.filter((t) => t.kind === kind).length;
  const header = ["| Mã | Cần | Test API | Test E2E | Đạt |", "| --- | --- | ---: | ---: | :-: |"];
  return [
    "# Ma trận truy vết — F04 Quản lý lịch bác sĩ", "",
    `Sinh tự động bởi \`scripts/check-availability-trace.js\` lúc ${new Date().toISOString()}.`, "",
    `- Test trong tests/availability: **${count("API")}** · Test E2E: **${count("E2E")}**`,
    `- ${summarize(acRows, brRows)}`, "",
    "## Tiêu chí chấp nhận", "", ...header, ...table(acRows), "",
    "## Quy tắc nghiệp vụ", "", ...header, ...table(brRows),
    ...(errors.length ? ["", "## ❌ Lỗi", "", ...errors.map((e) => `- ${e}`)] : []),
  ].join("\n") + "\n";
}

function summarize(acRows, brRows) {
  const done = (rows) => `${rows.filter((r) => !r.missing.length).length}/${rows.length}`;
  return `DA-AC phủ đủ: ${done(acRows)} · DA-BR có test: ${done(brRows)}`;
}

function main() {
  const spec = readText(SPEC_FILE);
  const criteria = readAcceptanceCriteria(spec);
  const rules = readBusinessRules(spec);
  const e2eCriteria = readE2eCriteria(readText(PLAN_FILE));

  const apiFiles = listTestFiles(API_DIR);
  const tests = [...readTests(apiFiles, "API"), ...readTests([E2E_FILE], "E2E")];
  const acRows = buildRows(criteria, tests, (id) => [
    ...(API_EXEMPT.has(id) ? [] : ["API"]),
    ...(e2eCriteria.includes(id) ? ["E2E"] : []),
  ]);
  const brRows = buildRows(rules, tests, () => ["test"]);
  const forbidden = findForbidden([...apiFiles, E2E_FILE]);
  const errors = collectErrors({ criteria, rules, e2eCriteria, tests, forbidden, rows: [...acRows, ...brRows] });

  const report = renderReport({ acRows, brRows, tests, errors });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, report);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);

  console.log(summarize(acRows, brRows));
  console.log(`Ma trận: ${rel(OUT_FILE)}`);
  if (errors.length) {
    console.error(`\n❌ Cổng truy vết F04 KHÔNG ĐẠT (${errors.length} lỗi):`);
    for (const error of errors) console.error(`   - ${error}`);
    process.exit(1);
  }
  console.log("✅ Cổng truy vết F04 ĐẠT.");
}

main();
