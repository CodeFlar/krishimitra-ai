
import pg from "pg";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing from the backend .env file.");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

// Create the memories table in Neon
export async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS memories (
      id SERIAL PRIMARY KEY,
      content TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    )
  `);

  console.log("Neon PostgreSQL memory database connected.");
}

export async function saveMemory(content) {
  const result = await pool.query(
    `INSERT INTO memories (content)
     VALUES ($1)
     RETURNING id, content, created_at`,
    [content]
  );

  return {
    lastInsertRowid: result.rows[0].id,
    memory: result.rows[0],
  };
}

export async function getMemories() {
  const result = await pool.query(
    "SELECT * FROM memories ORDER BY id DESC"
  );

  return result.rows;
}

export async function deleteMemory(id) {
  const result = await pool.query(
    "DELETE FROM memories WHERE id = $1",
    [id]
  );

  return { changes: result.rowCount };
}

export async function updateMemory(id, content) {
  const result = await pool.query(
    `UPDATE memories
     SET content = $1
     WHERE id = $2`,
    [content, id]
  );

  return { changes: result.rowCount };
}

export async function findMemories(keyword) {
  const result = await pool.query(
    `SELECT * FROM memories
     WHERE content ILIKE $1
     ORDER BY id DESC`,
    [`%${keyword}%`]
  );

  return result.rows;
}

export async function clearMemories() {
  const result = await pool.query("DELETE FROM memories");

  return { changes: result.rowCount };
}

export default pool;
