import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createCoursesRouter } from './routes/courses.js';
import { createTasksRouter } from './routes/tasks.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_CLIENT_DIST = path.join(__dirname, '..', '..', 'client', 'dist');

export function createApp(db, options = {}) {
  const app = express();
  const clientDistPath = options.clientDistPath ?? DEFAULT_CLIENT_DIST;

  app.use(express.json());

  app.use('/api/courses', createCoursesRouter(db));
  app.use('/api/tasks', createTasksRouter(db));

  // Any unmatched /api route returns 404 JSON
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Serve built React app in finished local version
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

  // Express 5 error handler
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
