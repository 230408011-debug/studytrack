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

// Backend request pipeline (Express 5):
// 1. express.json() parses JSON request bodies
// 2. /api/auth handles public register/login + authenticated me/logout/notes/import
// 3. /api/courses and /api/tasks are protected by requireAuth (Bearer token -> req.user)
// 4. In production, Express serves the built React SPA from client/dist
// 5. Final error middleware returns consistent JSON errors (400 / 409 / 500)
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
