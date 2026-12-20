import { Router } from 'express';
import {
  createRequireAuth,
  generateSessionToken,
  hashPassword,
  verifyPassword,
} from '../middleware/auth.js';
import {
  isValidDateString,
  normalizeCompleted,
  VALID_PRIORITIES,
  validateCourseInput,
} from '../validation.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Strips passwordHash before sending any user object in JSON API responses.
function sanitizeUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    notes: row.notes || '',
    notesUpdatedAt: row.notesUpdatedAt || null,
    createdAt: row.createdAt,
  };
}

export function createAuthRouter(db) {
  const router = Router();
  const requireAuth = createRequireAuth(db);

  router.post('/register', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email =
      typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    const fields = {};
    if (!name || name.length < 2) {
      fields.name = 'Name must be at least 2 characters.';
    } else if (name.length > 80) {
      fields.name = 'Name must be 80 characters or fewer.';
    }

    if (!email || !EMAIL_RE.test(email)) {
      fields.email = 'Please enter a valid email address.';
    }

    if (password.length < 6) {
      fields.password = 'Password must be at least 6 characters.';
    } else if (password.length > 100) {
      fields.password = 'Password must be 100 characters or fewer.';
    }

    if (Object.keys(fields).length > 0) {
      return res.status(400).json({
        error: 'Please check your registration details and try again.',
        fields,
      });
    }

    const existing = await db.get('SELECT id FROM users WHERE email = ?', [
      email,
    ]);
    if (existing) {
      return res.status(409).json({
        error: 'An account with this email already exists.',
        fields: { email: 'This email is already registered.' },
      });
    }

    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);
    const result = await db.run(
      `
        INSERT INTO users (name, email, passwordHash, notes, notesUpdatedAt, createdAt)
        VALUES (?, ?, ?, '', NULL, ?)
      `,
      [name, email, passwordHash, now]
    );

    const token = generateSessionToken();
    await db.run(
      'INSERT INTO sessions (token, userId, createdAt) VALUES (?, ?, ?)',
      [token, result.lastID, now]
    );

    const user = await db.get(
      'SELECT id, name, email, notes, notesUpdatedAt, createdAt FROM users WHERE id = ?',
      [result.lastID]
    );

    return res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  });

  router.post('/login', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const email =
      typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    const fields = {};
    if (!email) {
      fields.email = 'Email is required.';
    }
    if (!password) {
      fields.password = 'Password is required.';
    }

    if (Object.keys(fields).length > 0) {
      return res.status(400).json({
        error: 'Please enter both email and password.',
        fields,
      });
    }

    const user = await db.get(
      'SELECT id, name, email, passwordHash, notes, notesUpdatedAt, createdAt FROM users WHERE email = ?',
      [email]
    );

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({
        error: 'Invalid email or password.',
      });
    }

    const token = generateSessionToken();
    const now = new Date().toISOString();
    await db.run(
      'INSERT INTO sessions (token, userId, createdAt) VALUES (?, ?, ?)',
      [token, user.id, now]
    );

    return res.status(200).json({
      token,
      user: sanitizeUser(user),
    });
  });

  router.get('/me', requireAuth, (req, res) => {
    return res.status(200).json({ user: sanitizeUser(req.user) });
  });

  router.post('/logout', requireAuth, async (req, res) => {
    await db.run('DELETE FROM sessions WHERE token = ?', [req.sessionToken]);
    return res.status(200).json({ message: 'Logged out.' });
  });

  router.put('/notes', requireAuth, async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    if (typeof body.notes !== 'string') {
      return res.status(400).json({
        error: 'Notes must be text.',
        fields: { notes: 'Notes must be text.' },
      });
    }

    if (body.notes.length > 10000) {
      return res.status(400).json({
        error: 'Notes must be 10,000 characters or fewer.',
        fields: { notes: 'Notes must be 10,000 characters or fewer.' },
      });
    }

    const updatedAt = new Date().toISOString();
    await db.run(
      'UPDATE users SET notes = ?, notesUpdatedAt = ? WHERE id = ?',
      [body.notes, updatedAt, req.user.id]
    );

    const updated = await db.get(
      'SELECT id, name, email, notes, notesUpdatedAt, createdAt FROM users WHERE id = ?',
      [req.user.id]
    );

    return res.status(200).json({ user: sanitizeUser(updated) });
  });

  // POST /api/auth/import: validates every imported course, task, date, priority,
  // and caps notes at 10,000 characters before inserting into SQLite.
  router.post('/import', requireAuth, async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const incomingCourses = Array.isArray(body.courses) ? body.courses : [];
    const incomingTasks = Array.isArray(body.tasks) ? body.tasks : [];

    if (
      incomingCourses.length === 0 &&
      incomingTasks.length === 0 &&
      typeof body.notes !== 'string'
    ) {
      return res.status(400).json({
        error: 'Backup file does not contain courses, tasks, or notes to import.',
      });
    }

    const courseIdMap = new Map();
    let importedCourses = 0;

    for (const rawCourse of incomingCourses) {
      const validated = validateCourseInput(rawCourse);
      if (!validated.valid) continue;

      const existing = await db.get(
        'SELECT id FROM courses WHERE userId = ? AND code = ? AND title = ?',
        [req.user.id, validated.data.code, validated.data.title]
      );

      if (existing) {
        if (rawCourse && rawCourse.id !== undefined) {
          courseIdMap.set(String(rawCourse.id), existing.id);
        }
        continue;
      }

      const inserted = await db.run(
        'INSERT INTO courses (userId, code, title) VALUES (?, ?, ?)',
        [req.user.id, validated.data.code, validated.data.title]
      );
      importedCourses += 1;
      if (rawCourse && rawCourse.id !== undefined) {
        courseIdMap.set(String(rawCourse.id), inserted.lastID);
      }
    }

    let importedTasks = 0;
    for (const rawTask of incomingTasks) {
      if (!rawTask || typeof rawTask !== 'object') continue;
      const title = typeof rawTask.title === 'string' ? rawTask.title.trim() : '';
      const dueDate =
        typeof rawTask.dueDate === 'string' ? rawTask.dueDate.trim() : '';
      const priority =
        typeof rawTask.priority === 'string' ? rawTask.priority.trim() : '';
      const description =
        typeof rawTask.description === 'string' ? rawTask.description.trim() : '';
      const completedRes = normalizeCompleted(rawTask.completed);
      const mappedCourseId = courseIdMap.get(String(rawTask.courseId));

      if (
        !title ||
        !mappedCourseId ||
        !isValidDateString(dueDate) ||
        !VALID_PRIORITIES.includes(priority) ||
        !completedRes.valid
      ) {
        continue;
      }

      await db.run(
        `
          INSERT INTO tasks (userId, courseId, title, description, dueDate, priority, completed)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        [
          req.user.id,
          mappedCourseId,
          title,
          description,
          dueDate,
          priority,
          completedRes.value,
        ]
      );
      importedTasks += 1;
    }

    if (typeof body.notes === 'string' && body.notes.length <= 10000) {
      await db.run(
        'UPDATE users SET notes = ?, notesUpdatedAt = ? WHERE id = ?',
        [body.notes, new Date().toISOString(), req.user.id]
      );
    }

    const updatedUser = await db.get(
      'SELECT id, name, email, notes, notesUpdatedAt, createdAt FROM users WHERE id = ?',
      [req.user.id]
    );

    return res.status(200).json({
      importedCourses,
      importedTasks,
      user: sanitizeUser(updatedUser),
    });
  });

  return router;
}
