const { httpError } = require("../errors");

const MAX_INTEGER = 2147483647;

function toInt(value, fallback = null) {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) ? number : fallback;
}

/** Số nguyên dương viết đúng dạng, trong giới hạn integer của PostgreSQL; sai thì trả null. */
function parseId(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (!/^[1-9]\d*$/.test(String(value))) return null;
  const number = Number(value);
  return number <= MAX_INTEGER ? number : null;
}

function required(value, name) {
  if (value === undefined || value === null || value === "") {
    throw httpError(400, `Thiếu ${name}`);
  }
  return value;
}

module.exports = { toInt, parseId, required };
