import { createServerApp } from './app.js';
import { openDatabase } from './db.js';

const PORT = Number(process.env.PORT || 4000);
const db = openDatabase();
const server = createServerApp(db);

server.listen(PORT, () => {
  console.log(`SkillSwap SQLite API server running at http://localhost:${PORT}`);
});
