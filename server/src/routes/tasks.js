import { Router } from 'express';
import {
  normalizeCompleted,
  parsePositiveIntId,
  validateTaskInput,
} from '../validation.js';

export function createTasksRouter(db) {
  const router = Router();

  router.get('/', async (req, res) => {
    const tasks = await db.all(
      `
        SELECT
          id,
          courseId,
          title,
          description,
          dueDate,
          priority,
          completed
        FROM tasks
        WHERE userId = ?
        ORDER BY dueDate ASC, id ASC
      `,
      [req.user.id]
    );
    res.status(200).json(tasks);
  });

  router.get('/:id', async (req, res) => {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }

    const task = await db.get(
      `
        SELECT
          id,
          courseId,
          title,
          description,
          dueDate,
          priority,
          completed
        FROM tasks
        WHERE id = ? AND userId = ?
      `,
      [id, req.user.id]
    );

    if (!task) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    return res.status(200).json(task);
  });

  router.post('/', async (req, res) => {
    const validation = validateTaskInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        error: 'Please check the task fields and try again.',
        fields: validation.errors,
      });
    }

    const { title, courseId, description, dueDate, priority, completed } =
      validation.data;

    const course = await db.get(
      'SELECT id FROM courses WHERE id = ? AND userId = ?',
      [courseId, req.user.id]
    );
    if (!course) {
      return res.status(400).json({
        error: 'Selected course does not exist.',
        fields: { courseId: 'Selected course does not exist.' },
      });
    }

    const result = await db.run(
      `
        INSERT INTO tasks (userId, courseId, title, description, dueDate, priority, completed)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `,
      [req.user.id, courseId, title, description, dueDate, priority, completed]
    );

    return res.status(201).json({
      id: result.lastID,
      courseId,
      title,
      description,
      dueDate,
      priority,
      completed,
    });
  });

  router.put('/:id', async (req, res) => {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }

    const existing = await db.get(
      `
        SELECT
          id,
          courseId,
          title,
          description,
          dueDate,
          priority,
          completed
        FROM tasks
        WHERE id = ? AND userId = ?
      `,
      [id, req.user.id]
    );

    if (!existing) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const keys = Object.keys(body);

    if (keys.length === 1 && keys[0] === 'completed') {
      const completedResult = normalizeCompleted(body.completed);
      if (!completedResult.valid) {
        return res.status(400).json({
          error: 'Completed must be 0 or 1.',
          fields: { completed: 'Completed must be 0 or 1.' },
        });
      }

      await db.run(
        'UPDATE tasks SET completed = ? WHERE id = ? AND userId = ?',
        [completedResult.value, id, req.user.id]
      );

      return res.status(200).json({
        ...existing,
        completed: completedResult.value,
      });
    }

    const mergedBody = {
      ...body,
      completed:
        body.completed === undefined ? existing.completed : body.completed,
    };
    const validation = validateTaskInput(mergedBody);
    if (!validation.valid) {
      return res.status(400).json({
        error: 'Please check the task fields and try again.',
        fields: validation.errors,
      });
    }

    const { title, courseId, description, dueDate, priority, completed } =
      validation.data;

    const course = await db.get(
      'SELECT id FROM courses WHERE id = ? AND userId = ?',
      [courseId, req.user.id]
    );
    if (!course) {
      return res.status(400).json({
        error: 'Selected course does not exist.',
        fields: { courseId: 'Selected course does not exist.' },
      });
    }

    await db.run(
      `
        UPDATE tasks
        SET courseId = ?, title = ?, description = ?, dueDate = ?, priority = ?, completed = ?
        WHERE id = ? AND userId = ?
      `,
      [courseId, title, description, dueDate, priority, completed, id, req.user.id]
    );

    return res.status(200).json({
      id,
      courseId,
      title,
      description,
      dueDate,
      priority,
      completed,
    });
  });

  router.delete('/:id', async (req, res) => {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }

    const existing = await db.get(
      'SELECT id FROM tasks WHERE id = ? AND userId = ?',
      [id, req.user.id]
    );
    if (!existing) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    await db.run('DELETE FROM tasks WHERE id = ? AND userId = ?', [
      id,
      req.user.id,
    ]);
    return res.status(200).json({ message: 'Task deleted.', id });
  });

  return router;
}
