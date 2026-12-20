import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sqlite3 from 'sqlite3';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DB_PATH = path.join(__dirname, '..', 'data', 'studytrack.db');

export async function createDatabase(dbPath = process.env.DB_PATH || DEFAULT_DB_PATH) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const rawDb = await new Promise((resolve, reject) => {
    const instance = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        reject(err);
      } else {
        resolve(instance);
      }
    });
  });

  const db = {
    path: dbPath,
    run(sql, params = []) {
      return new Promise((resolve, reject) => {
        rawDb.run(sql, params, function onRun(err) {
          if (err) {
            reject(err);
          } else {
            resolve({ lastID: this.lastID, changes: this.changes });
          }
        });
      });
    },
    get(sql, params = []) {
      return new Promise((resolve, reject) => {
        rawDb.get(sql, params, (err, row) => {
          if (err) {
            reject(err);
          } else {
            resolve(row);
          }
        });
      });
    },
    all(sql, params = []) {
      return new Promise((resolve, reject) => {
        rawDb.all(sql, params, (err, rows) => {
          if (err) {
            reject(err);
          } else {
            resolve(rows);
          }
        });
      });
    },
    exec(sql) {
      return new Promise((resolve, reject) => {
        rawDb.exec(sql, (err) => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        });
      });
    },
    close() {
      return new Promise((resolve, reject) => {
        rawDb.close((err) => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        });
      });
    },
  };

  // Relational SQLite schema with foreign key enforcement enabled.
  // Primary keys: users.id, sessions.token, courses.id, tasks.id.
  // Password hashes are stored only in users.passwordHash ("salt:scryptHash").
  // All queries use parameterized "?" placeholders to prevent SQL Injection.
  await db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      notesUpdatedAt TEXT,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      userId INTEGER NOT NULL,
      createdAt TEXT NOT NULL,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER NOT NULL,
      code TEXT NOT NULL,
      title TEXT NOT NULL,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    -- ON DELETE RESTRICT prevents deleting a course while tasks still reference it (409 Conflict)
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER NOT NULL,
      courseId INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      dueDate TEXT NOT NULL,
      priority TEXT NOT NULL CHECK (priority IN ('Low', 'Normal', 'High')),
      completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (courseId) REFERENCES courses(id) ON DELETE RESTRICT
    );
  `);

  // Ensure older studytrack.db files get userId columns if they existed before auth was added
  const courseCols = await db.all('PRAGMA table_info(courses)');
  if (!courseCols.some((col) => col.name === 'userId')) {
    await db.exec('ALTER TABLE courses ADD COLUMN userId INTEGER NOT NULL DEFAULT 0');
  }
  const taskCols = await db.all('PRAGMA table_info(tasks)');
  if (!taskCols.some((col) => col.name === 'userId')) {
    await db.exec('ALTER TABLE tasks ADD COLUMN userId INTEGER NOT NULL DEFAULT 0');
  }

  return db;
}
