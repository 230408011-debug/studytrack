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

async function api(baseUrl, route, options = {}) {
  const response = await fetch(`${baseUrl}${route}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const body = await response.json();
  return { status: response.status, body };
}

describe('StudyTrack API', () => {
  let ctx;

  before(async () => {
    ctx = await startTestServer(':memory:');
  });

  after(async () => {
    await ctx.stop();
  });

  it('starts with empty course and task lists', async () => {
    const courses = await api(ctx.baseUrl, '/api/courses');
    assert.equal(courses.status, 200);
    assert.deepEqual(courses.body, []);

    const tasks = await api(ctx.baseUrl, '/api/tasks');
    assert.equal(tasks.status, 200);
    assert.deepEqual(tasks.body, []);
  });

  it('returns 404 JSON for unknown API routes', async () => {
    const res = await api(ctx.baseUrl, '/api/unknown-route');
    assert.equal(res.status, 404);
    assert.ok(res.body.error);
  });

  it('validates course input and performs full course CRUD', async () => {
    const invalid = await api(ctx.baseUrl, '/api/courses', {
      method: 'POST',
      body: JSON.stringify({ code: '  ', title: '' }),
    });
    assert.equal(invalid.status, 400);
    assert.ok(invalid.body.fields.code);
    assert.ok(invalid.body.fields.title);

    const created = await api(ctx.baseUrl, '/api/courses', {
      method: 'POST',
      body: JSON.stringify({ code: 'CMP309', title: 'Web Programming' }),
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.code, 'CMP309');
    assert.equal(created.body.title, 'Web Programming');
    assert.equal(created.body.taskCount, 0);

    const updated = await api(ctx.baseUrl, `/api/courses/${created.body.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        code: 'CMP309',
        title: 'Web Programming (Updated)',
      }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.title, 'Web Programming (Updated)');

    const missing = await api(ctx.baseUrl, '/api/courses/9999', {
      method: 'PUT',
      body: JSON.stringify({ code: 'CMP999', title: 'Missing' }),
    });
    assert.equal(missing.status, 404);
  });

  it('validates tasks, enforces course links, supports completion/reopening, and blocks deleting courses with tasks', async () => {
    const coursesRes = await api(ctx.baseUrl, '/api/courses');
    const courseId = coursesRes.body[0].id;

    // Non-existent courseId
    const badCourse = await api(ctx.baseUrl, '/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Orphan task',
        courseId: 99999,
        dueDate: '2026-11-23',
        priority: 'High',
      }),
    });
    assert.equal(badCourse.status, 400);
    assert.ok(badCourse.body.fields.courseId);

    // Invalid calendar date (Feb 30)
    const badDate = await api(ctx.baseUrl, '/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Bad date task',
        courseId,
        dueDate: '2026-02-30',
        priority: 'Normal',
      }),
    });
    assert.equal(badDate.status, 400);
    assert.ok(badDate.body.fields.dueDate);

    // Invalid priority
    const badPriority = await api(ctx.baseUrl, '/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Bad priority task',
        courseId,
        dueDate: '2026-11-23',
        priority: 'Urgent',
      }),
    });
    assert.equal(badPriority.status, 400);
    assert.ok(badPriority.body.fields.priority);

    // Valid creation
    const createdTask = await api(ctx.baseUrl, '/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Prepare project proposal',
        courseId,
        dueDate: '2026-11-23',
        priority: 'High',
        description: 'Write proposal and review wireframes.',
      }),
    });
    assert.equal(createdTask.status, 201);
    assert.equal(createdTask.body.completed, 0);

    // Mark complete
    const completedTask = await api(
      ctx.baseUrl,
      `/api/tasks/${createdTask.body.id}`,
      {
        method: 'PUT',
        body: JSON.stringify({ completed: 1 }),
      }
    );
    assert.equal(completedTask.status, 200);
    assert.equal(completedTask.body.completed, 1);

    // Reopen
    const reopenedTask = await api(
      ctx.baseUrl,
      `/api/tasks/${createdTask.body.id}`,
      {
        method: 'PUT',
        body: JSON.stringify({ completed: 0 }),
      }
    );
    assert.equal(reopenedTask.status, 200);
    assert.equal(reopenedTask.body.completed, 0);

    // Edit task details
    const editedTask = await api(
      ctx.baseUrl,
      `/api/tasks/${createdTask.body.id}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          title: 'Prepare final project proposal',
          courseId,
          dueDate: '2026-11-24',
          priority: 'Normal',
          description: 'Updated description',
        }),
      }
    );
    assert.equal(editedTask.status, 200);
    assert.equal(editedTask.body.title, 'Prepare final project proposal');
    assert.equal(editedTask.body.dueDate, '2026-11-24');

    // Attempt to delete course while it still has tasks -> 409 Conflict
    const conflictDelete = await api(ctx.baseUrl, `/api/courses/${courseId}`, {
      method: 'DELETE',
    });
    assert.equal(conflictDelete.status, 409);

    // Delete task -> 200
    const deletedTask = await api(
      ctx.baseUrl,
      `/api/tasks/${createdTask.body.id}`,
      {
        method: 'DELETE',
      }
    );
    assert.equal(deletedTask.status, 200);

    // Deleting missing task -> 404
    const missingTaskDelete = await api(
      ctx.baseUrl,
      `/api/tasks/${createdTask.body.id}`,
      {
        method: 'DELETE',
      }
    );
    assert.equal(missingTaskDelete.status, 404);

    // Now deleting course succeeds -> 200
    const deletedCourse = await api(ctx.baseUrl, `/api/courses/${courseId}`, {
      method: 'DELETE',
    });
    assert.equal(deletedCourse.status, 200);
  });

  it('persists courses and tasks across server restarts', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studytrack-test-'));
    const dbPath = path.join(tmpDir, 'persist.db');

    let firstRun;
    let secondRun;
    try {
      firstRun = await startTestServer(dbPath);
      const course = await api(firstRun.baseUrl, '/api/courses', {
        method: 'POST',
        body: JSON.stringify({ code: 'CMP301', title: 'Algorithms' }),
      });
      await api(firstRun.baseUrl, '/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Review lecture notes',
          courseId: course.body.id,
          dueDate: '2026-11-25',
          priority: 'Normal',
        }),
      });
      await firstRun.stop();
      firstRun = null;

      secondRun = await startTestServer(dbPath);
      const coursesAfter = await api(secondRun.baseUrl, '/api/courses');
      const tasksAfter = await api(secondRun.baseUrl, '/api/tasks');
      await secondRun.stop();
      secondRun = null;

      assert.equal(coursesAfter.body.length, 1);
      assert.equal(coursesAfter.body[0].code, 'CMP301');
      assert.equal(tasksAfter.body.length, 1);
      assert.equal(tasksAfter.body[0].title, 'Review lecture notes');
    } finally {
      if (firstRun) await firstRun.stop();
      if (secondRun) await secondRun.stop();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
