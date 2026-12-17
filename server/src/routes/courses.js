import { Router } from 'express';
import { parsePositiveIntId, validateCourseInput } from '../validation.js';

export function createCoursesRouter(db) {
  const router = Router();

  router.get('/', async (_req, res) => {
    const courses = await db.all(`
      SELECT
        c.id,
        c.code,
        c.title,
        COUNT(t.id) AS taskCount
      FROM courses c
      LEFT JOIN tasks t ON t.courseId = c.id
      GROUP BY c.id
      ORDER BY c.code COLLATE NOCASE ASC, c.id ASC
    `);
    res.status(200).json(courses);
  });

  router.get('/:id', async (req, res) => {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid course ID.' });
    }

    const course = await db.get(
      `
        SELECT
          c.id,
          c.code,
          c.title,
          COUNT(t.id) AS taskCount
        FROM courses c
        LEFT JOIN tasks t ON t.courseId = c.id
        WHERE c.id = ?
        GROUP BY c.id
      `,
      [id]
    );

    if (!course) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    return res.status(200).json(course);
  });

  router.post('/', async (req, res) => {
    const validation = validateCourseInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        error: 'Please check the course fields and try again.',
        fields: validation.errors,
      });
    }

    const { code, title } = validation.data;
    const result = await db.run(
      'INSERT INTO courses (code, title) VALUES (?, ?)',
      [code, title]
    );

    return res.status(201).json({
      id: result.lastID,
      code,
      title,
      taskCount: 0,
    });
  });

  router.put('/:id', async (req, res) => {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid course ID.' });
    }

    const existing = await db.get('SELECT id FROM courses WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    const validation = validateCourseInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        error: 'Please check the course fields and try again.',
        fields: validation.errors,
      });
    }

    const { code, title } = validation.data;
    await db.run('UPDATE courses SET code = ?, title = ? WHERE id = ?', [
      code,
      title,
      id,
    ]);

    const updated = await db.get(
      `
        SELECT
          c.id,
          c.code,
          c.title,
          COUNT(t.id) AS taskCount
        FROM courses c
        LEFT JOIN tasks t ON t.courseId = c.id
        WHERE c.id = ?
        GROUP BY c.id
      `,
      [id]
    );

    return res.status(200).json(updated);
  });

  router.delete('/:id', async (req, res) => {
    const id = parsePositiveIntId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid course ID.' });
    }

    const existing = await db.get('SELECT id FROM courses WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    const taskRef = await db.get(
      'SELECT COUNT(*) AS count FROM tasks WHERE courseId = ?',
      [id]
    );
    if (taskRef.count > 0) {
      return res.status(409).json({
        error:
          'Cannot delete a course that still has tasks. Remove its tasks first.',
      });
    }

    await db.run('DELETE FROM courses WHERE id = ?', [id]);
    return res.status(200).json({ message: 'Course deleted.', id });
  });

  return router;
}
