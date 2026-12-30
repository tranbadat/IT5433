const { Pool } = require("pg");

const DATABASE_URL =
  process.env.DATABASE_URL || "postgres://medbook:medbook@localhost:55432/medbook";

const pool = new Pool({ connectionString: DATABASE_URL });

async function query(sql, params = []) {
  const result = await pool.query(sql, params);
  return result.rows;
}

async function waitForDatabase() {
  for (let attempt = 1; attempt <= 30; attempt += 1) {
    try {
      await pool.query("select 1");
      return;
    } catch (error) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  throw new Error("Không kết nối được PostgreSQL");
}

function getClient() {
  return pool.connect();
}

/** Chạy `work(client)` trong một giao dịch: commit khi xong, rollback và ném lại lỗi gốc khi hỏng. */
async function withTransaction(work) {
  const client = await getClient();
  let connectionError = null;
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    try {
      await client.query("rollback");
    } catch (rollbackError) {
      // Rollback hỏng nghĩa là kết nối đã hỏng: bỏ hẳn kết nối, vẫn báo lỗi gốc cho người gọi.
      console.error(rollbackError);
      connectionError = rollbackError;
    }
    throw error;
  } finally {
    client.release(connectionError);
  }
}

module.exports = { pool, query, waitForDatabase, getClient, withTransaction };
