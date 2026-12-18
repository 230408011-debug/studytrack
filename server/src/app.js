import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createRequireAuth } from './middleware/auth.js';
import { createAuthRouter } from './routes/auth.js';
import { createCoursesRouter } from './routes/courses.js';
import { createTasksRouter } from './routes/tasks.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_CLIENT_DIST = path.join(__dirname, '..', '..', 'client', 'dist');

export function createApp(db, options = {}) {
  const app = express();
  const clientDistPath = options.clientDistPath ?? DEFAULT_CLIENT_DIST;
  const requireAuth = createRequireAuth(db);

  app.use(express.json());

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/courses', requireAuth, createCoursesRouter(db));
  app.use('/api/tasks', requireAuth, createTasksRouter(db));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  } else {
    app.use((_req, res) => {
      res.status(404).json({ error: 'Route not found.' });
    });
  }

  app.use((err, _req, res, _next) => {
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }

    if (err && err.code === 'SQLITE_CONSTRAINT') {
      return res.status(409).json({
        error: 'Database constraint prevented this operation.',
      });
    }

    console.error('Unhandled server error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
