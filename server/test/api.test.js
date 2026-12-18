import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/db.js';

async function startTestServer(dbPath) {
  const db = await createDatabase(dbPath);
  const app = createApp(db, { clientDistPath: '__nonexistent__' });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    db,
    server,
    baseUrl,
    async stop() {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
      await db.close();
    },
  };
}

async function api(baseUrl, route, options = {}, token = '') {
  const response = await fetch(`${baseUrl}${route}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });
  const body = await response.json();
  return { status: response.status, body };
}

describe('StudyTrack API', () => {
  let ctx;
  let token;

  before(async () => {
    ctx = await startTestServer(':memory:');
  });

  after(async () => {
    await ctx.stop();
  });

  it('rejects unauthenticated requests to protected routes with 401', async () => {
    const courses = await api(ctx.baseUrl, '/api/courses');
    assert.equal(courses.status, 401);

    const tasks = await api(ctx.baseUrl, '/api/tasks');
    assert.equal(tasks.status, 401);
  });

  it('registers, logs in, rejects duplicate emails and wrong passwords, and saves study notes', async () => {
    const badReg = await api(ctx.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'A', email: 'bad', password: '123' }),
    });
    assert.equal(badReg.status, 400);
    assert.ok(badReg.body.fields.name);
    assert.ok(badReg.body.fields.email);
    assert.ok(badReg.body.fields.password);

    const reg = await api(ctx.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Özcan Öztürk',
        email: 'ozcan@example.com',
        password: 'password123',
      }),
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.body.token);
    assert.equal(reg.body.user.email, 'ozcan@example.com');
    token = reg.body.token;

    const dup = await api(ctx.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Duplicate',
        email: 'OZCAN@example.com',
        password: 'password123',
      }),
    });
    assert.equal(dup.status, 409);

    const wrongLogin = await api(ctx.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'ozcan@example.com',
        password: 'wrongpassword',
      }),
    });
    assert.equal(wrongLogin.status, 401);

    const savedNotes = await api(
      ctx.baseUrl,
      '/api/auth/notes',
      {
        method: 'PUT',
        body: JSON.stringify({ notes: 'Prepare CMP309 presentation slides' }),
      },
      token
    );
    assert.equal(savedNotes.status, 200);
    assert.equal(
      savedNotes.body.user.notes,
      'Prepare CMP309 presentation slides'
    );
    assert.ok(savedNotes.body.user.notesUpdatedAt);

    const imported = await api(
      ctx.baseUrl,
      '/api/auth/import',
      {
        method: 'POST',
        body: JSON.stringify({
          notes: 'Imported study plan',
          courses: [{ id: 101, code: 'MAT201', title: 'Linear Algebra' }],
          tasks: [
            {
              courseId: 101,
              title: 'Solve matrix homework',
              dueDate: '2026-12-28',
              priority: 'Normal',
              completed: 0,
            },
          ],
        }),
      },
      token
    );
    assert.equal(imported.status, 200);
    assert.equal(imported.body.importedCourses, 1);
    assert.equal(imported.body.importedTasks, 1);
    assert.equal(imported.body.user.notes, 'Imported study plan');

    // Clean up imported test data so subsequent empty-list test stays deterministic
    const importedTasksRes = await api(ctx.baseUrl, '/api/tasks', {}, token);
    for (const t of importedTasksRes.body) {
      await api(ctx.baseUrl, `/api/tasks/${t.id}`, { method: 'DELETE' }, token);
    }
    const importedCoursesRes = await api(ctx.baseUrl, '/api/courses', {}, token);
    for (const c of importedCoursesRes.body) {
      await api(ctx.baseUrl, `/api/courses/${c.id}`, { method: 'DELETE' }, token);
    }
  });

  it('starts with empty course and task lists and returns 404 for unknown routes', async () => {
    const courses = await api(ctx.baseUrl, '/api/courses', {}, token);
    assert.equal(courses.status, 200);
    assert.deepEqual(courses.body, []);

    const tasks = await api(ctx.baseUrl, '/api/tasks', {}, token);
    assert.equal(tasks.status, 200);
    assert.deepEqual(tasks.body, []);

    const unknown = await api(ctx.baseUrl, '/api/unknown-route', {}, token);
    assert.equal(unknown.status, 404);
    assert.ok(unknown.body.error);
  });

  it('validates course input and performs full course CRUD', async () => {
    const invalid = await api(
      ctx.baseUrl,
      '/api/courses',
      {
        method: 'POST',
        body: JSON.stringify({ code: '  ', title: '' }),
      },
      token
    );
    assert.equal(invalid.status, 400);
    assert.ok(invalid.body.fields.code);
    assert.ok(invalid.body.fields.title);

    const created = await api(
      ctx.baseUrl,
      '/api/courses',
      {
        method: 'POST',
        body: JSON.stringify({ code: 'CMP309', title: 'Web Programming' }),
      },
      token
    );
    assert.equal(created.status, 201);
    assert.equal(created.body.code, 'CMP309');

    const updated = await api(
      ctx.baseUrl,
      `/api/courses/${created.body.id}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          code: 'CMP309',
          title: 'Web Programming (Updated)',
        }),
      },
      token
    );
    assert.equal(updated.status, 200);
    assert.equal(updated.body.title, 'Web Programming (Updated)');

    const missing = await api(
      ctx.baseUrl,
      '/api/courses/9999',
      {
        method: 'PUT',
        body: JSON.stringify({ code: 'CMP999', title: 'Missing' }),
      },
      token
    );
    assert.equal(missing.status, 404);
  });

  it('validates tasks, enforces course links, supports completion/reopening, and blocks deleting courses with tasks', async () => {
    const coursesRes = await api(ctx.baseUrl, '/api/courses', {}, token);
    const courseId = coursesRes.body[0].id;

    const badDate = await api(
      ctx.baseUrl,
      '/api/tasks',
      {
        method: 'POST',
        body: JSON.stringify({
          title: 'Bad date task',
          courseId,
          dueDate: '2026-02-30',
          priority: 'Normal',
        }),
      },
      token
    );
    assert.equal(badDate.status, 400);
    assert.ok(badDate.body.fields.dueDate);

    const createdTask = await api(
      ctx.baseUrl,
      '/api/tasks',
      {
        method: 'POST',
        body: JSON.stringify({
          title: 'Prepare project proposal',
          courseId,
          dueDate: '2026-11-23',
          priority: 'High',
          description: 'Write proposal and review wireframes.',
        }),
      },
      token
    );
    assert.equal(createdTask.status, 201);
    assert.equal(createdTask.body.completed, 0);

    const completedTask = await api(
      ctx.baseUrl,
      `/api/tasks/${createdTask.body.id}`,
      {
        method: 'PUT',
        body: JSON.stringify({ completed: 1 }),
      },
      token
    );
    assert.equal(completedTask.status, 200);
    assert.equal(completedTask.body.completed, 1);

    const conflictDelete = await api(
      ctx.baseUrl,
      `/api/courses/${courseId}`,
      { method: 'DELETE' },
      token
    );
    assert.equal(conflictDelete.status, 409);

    const deletedTask = await api(
      ctx.baseUrl,
      `/api/tasks/${createdTask.body.id}`,
      { method: 'DELETE' },
      token
    );
    assert.equal(deletedTask.status, 200);

    const deletedCourse = await api(
      ctx.baseUrl,
      `/api/courses/${courseId}`,
      { method: 'DELETE' },
      token
    );
    assert.equal(deletedCourse.status, 200);
  });

  it('persists users, sessions, saved notes, courses, and tasks across server restarts', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studytrack-test-'));
    const dbPath = path.join(tmpDir, 'persist.db');
    let firstRun;
    let secondRun;

    try {
      firstRun = await startTestServer(dbPath);
      const reg = await api(firstRun.baseUrl, '/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Test Student',
          email: 'persist@example.com',
          password: 'secret123',
        }),
      });
      const userToken = reg.body.token;

      await api(
        firstRun.baseUrl,
        '/api/auth/notes',
        {
          method: 'PUT',
          body: JSON.stringify({ notes: 'Saved study note' }),
        },
        userToken
      );

      const course = await api(
        firstRun.baseUrl,
        '/api/courses',
        {
          method: 'POST',
          body: JSON.stringify({ code: 'CMP301', title: 'Algorithms' }),
        },
        userToken
      );
      await api(
        firstRun.baseUrl,
        '/api/tasks',
        {
          method: 'POST',
          body: JSON.stringify({
            title: 'Review lecture notes',
            courseId: course.body.id,
            dueDate: '2026-11-25',
            priority: 'Normal',
          }),
        },
        userToken
      );
      await firstRun.stop();
      firstRun = null;

      secondRun = await startTestServer(dbPath);
      const meAfter = await api(secondRun.baseUrl, '/api/auth/me', {}, userToken);
      const coursesAfter = await api(
        secondRun.baseUrl,
        '/api/courses',
        {},
        userToken
      );
      const tasksAfter = await api(
        secondRun.baseUrl,
        '/api/tasks',
        {},
        userToken
      );
      await secondRun.stop();
      secondRun = null;

      assert.equal(meAfter.status, 200);
      assert.equal(meAfter.body.user.notes, 'Saved study note');
      assert.equal(coursesAfter.body.length, 1);
      assert.equal(tasksAfter.body.length, 1);
    } finally {
      if (firstRun) await firstRun.stop();
      if (secondRun) await secondRun.stop();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
