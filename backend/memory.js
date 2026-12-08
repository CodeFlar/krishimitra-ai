
import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";

const dbDirectory = process.env.DB_PATH || ".";

// Ensure the database directory exists
fs.mkdirSync(dbDirectory, { recursive: true });

const dbPath = path.join(dbDirectory, "krishimitra-memory.db");

const db = new Database(dbPath);

// Create memory table
db.exec(`
  CREATE TABLE IF NOT EXISTS memories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Save a memory
export function saveMemory(content) {
  return db.prepare(
    "INSERT INTO memories (content) VALUES (?)"
  ).run(content);
}

// Get all memories
export function getMemories() {
  return db.prepare(
    "SELECT * FROM memories ORDER BY id DESC"
  ).all();
}

// Delete one memory
export function deleteMemory(id) {
  return db.prepare(
    "DELETE FROM memories WHERE id = ?"
  ).run(id);
}

// Update an existing memory
export function updateMemory(id, content) {
  return db.prepare(
    "UPDATE memories SET content = ? WHERE id = ?"
  ).run(content, id);
}

// Find memories by keyword
export function findMemories(keyword) {
  return db.prepare(
    "SELECT * FROM memories WHERE content LIKE ? ORDER BY id DESC"
  ).all(`%${keyword}%`);
}

// Delete all memories
export function clearMemories() {
  return db.prepare(
    "DELETE FROM memories"
  ).run();
}

export default db;
