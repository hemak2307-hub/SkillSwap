import { createRequestHandler } from '../server/app.js';
import { openDatabase } from '../server/db.js';

let cachedHandler = null;

function getHandler() {
  if (!cachedHandler) {
    const db = openDatabase();
    cachedHandler = createRequestHandler(db);
  }
  return cachedHandler;
}

export default function handler(req, res) {
  return getHandler()(req, res);
}
