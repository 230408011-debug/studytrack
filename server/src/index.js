import { createApp } from './app.js';
import { createDatabase } from './db.js';

const PORT = Number.parseInt(process.env.PORT || '3001', 10);

async function start() {
  const db = await createDatabase();
  const app = createApp(db);

  const server = app.listen(PORT, () => {
    console.log(`StudyTrack server running on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      try {
        await db.close();
      } catch (err) {
        console.error('Error closing database:', err);
      }
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start StudyTrack server:', err);
  process.exit(1);
});
