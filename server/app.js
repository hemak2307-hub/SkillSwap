import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { verifyToken } from './auth.js';
import { getAuthSecret } from './db.js';
import {
  addSlotToOfferInDb,
  bookSessionInDb,
  cancelBookingInDb,
  completeSessionInDb,
  createOfferInDb,
  demoLoginUser,
  getPublicPlatformState,
  loginUser,
  markNotificationsReadInDb,
  rateSessionInDb,
  registerUser,
  rescheduleBookingInDb,
  resetDemoInDb,
  updateUserProfile,
} from './service.js';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      if (!req.body) return Promise.resolve({});
      try {
        return Promise.resolve(JSON.parse(req.body));
      } catch {
        return Promise.reject(new Error('Invalid JSON body'));
      }
    }
    return Promise.resolve(req.body ?? {});
  }
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function extractAuthUser(req, db) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const payload = verifyToken(token, getAuthSecret(db));
  if (!payload || !payload.userId) return null;
  const userExists = db.prepare('SELECT id FROM users WHERE id = ?').get(payload.userId);
  return userExists ? payload.userId : null;
}

export function createRequestHandler(db, options = {}) {
  const distDir = options.distDir || path.resolve(process.cwd(), 'dist');

  return async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    let pathname = url.pathname;
    if ((pathname === '/api' || pathname === '/api/index') && url.searchParams.has('__path')) {
      const rewritten = url.searchParams.get('__path') || '';
      pathname = rewritten ? `/api/${rewritten.replace(/^\/+/, '')}` : '/api';
    }
    const method = req.method || 'GET';

    // CORS headers for local dev flexibility
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }

    try {
      if (pathname.startsWith('/api/')) {
        const authUserId = extractAuthUser(req, db);

        if (method === 'GET' && pathname === '/api/health') {
          return sendJson(res, 200, { ok: true, database: 'sqlite' });
        }

        if (method === 'GET' && pathname === '/api/state') {
          const state = getPublicPlatformState(db, authUserId);
          return sendJson(res, 200, { ok: true, state });
        }

        if (method === 'POST' && pathname === '/api/auth/register') {
          const body = await readJsonBody(req);
          const result = registerUser(db, body, Date.now());
          if (!result.ok) return sendJson(res, result.status, result);
          const state = getPublicPlatformState(db, result.data.user.id);
          return sendJson(res, result.status, { ...result, state });
        }

        if (method === 'POST' && pathname === '/api/auth/login') {
          const body = await readJsonBody(req);
          const result = loginUser(db, body);
          if (!result.ok) return sendJson(res, result.status, result);
          const state = getPublicPlatformState(db, result.data.user.id);
          return sendJson(res, result.status, { ...result, state });
        }

        if (method === 'POST' && pathname === '/api/auth/demo-login') {
          const body = await readJsonBody(req);
          const result = demoLoginUser(db, body);
          if (!result.ok) return sendJson(res, result.status, result);
          const state = getPublicPlatformState(db, result.data.user.id);
          return sendJson(res, result.status, { ...result, state });
        }

        if (method === 'POST' && pathname === '/api/demo/reset') {
          const result = resetDemoInDb(db, Date.now());
          const fallbackDemo = demoLoginUser(db, { memberId: 'raj' });
          const state = getPublicPlatformState(db, fallbackDemo.data.user.id);
          return sendJson(res, 200, {
            ...result,
            data: fallbackDemo.data,
            state,
          });
        }

        // Protected endpoints require a valid signed session token
        if (!authUserId) {
          return sendJson(res, 401, {
            ok: false,
            error: 'Authentication required. Please sign in or register first.',
          });
        }

        if (method === 'PUT' && pathname === '/api/auth/profile') {
          const body = await readJsonBody(req);
          const result = updateUserProfile(db, authUserId, body);
          if (!result.ok) return sendJson(res, result.status, result);
          return sendJson(res, 200, { ...result, state: getPublicPlatformState(db, authUserId) });
        }

        if (method === 'POST' && pathname === '/api/bookings') {
          const body = await readJsonBody(req);
          const result = bookSessionInDb(
            db,
            { learnerId: authUserId, offerId: body.offerId, slotId: body.slotId },
            Date.now()
          );
          if (!result.ok) return sendJson(res, result.status, result);
          return sendJson(res, result.status, { ...result, state: getPublicPlatformState(db, authUserId) });
        }

        const rescheduleMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/reschedule$/);
        if (method === 'POST' && rescheduleMatch) {
          const body = await readJsonBody(req);
          const result = rescheduleBookingInDb(
            db,
            { bookingId: decodeURIComponent(rescheduleMatch[1]), actorId: authUserId, newSlotId: body.newSlotId },
            Date.now()
          );
          if (!result.ok) return sendJson(res, result.status, result);
          return sendJson(res, result.status, { ...result, state: getPublicPlatformState(db, authUserId) });
        }

        const cancelMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/cancel$/);
        if (method === 'POST' && cancelMatch) {
          const result = cancelBookingInDb(
            db,
            { bookingId: decodeURIComponent(cancelMatch[1]), actorId: authUserId },
            Date.now()
          );
          if (!result.ok) return sendJson(res, result.status, result);
          return sendJson(res, result.status, { ...result, state: getPublicPlatformState(db, authUserId) });
        }

        const completeMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/complete$/);
        if (method === 'POST' && completeMatch) {
          const result = completeSessionInDb(
            db,
            { bookingId: decodeURIComponent(completeMatch[1]), mentorId: authUserId },
            Date.now()
          );
          if (!result.ok) return sendJson(res, result.status, result);
          return sendJson(res, result.status, { ...result, state: getPublicPlatformState(db, authUserId) });
        }

        const rateMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/rate$/);
        if (method === 'POST' && rateMatch) {
          const body = await readJsonBody(req);
          const result = rateSessionInDb(
            db,
            {
              bookingId: decodeURIComponent(rateMatch[1]),
              learnerId: authUserId,
              score: body.score,
              comment: body.comment,
            },
            Date.now()
          );
          if (!result.ok) return sendJson(res, result.status, result);
          return sendJson(res, result.status, { ...result, state: getPublicPlatformState(db, authUserId) });
        }

        if (method === 'POST' && pathname === '/api/offers') {
          const body = await readJsonBody(req);
          const result = createOfferInDb(
            db,
            { ...body, mentorId: authUserId },
            Date.now()
          );
          if (!result.ok) return sendJson(res, result.status, result);
          return sendJson(res, result.status, { ...result, state: getPublicPlatformState(db, authUserId) });
        }

        const addSlotMatch = pathname.match(/^\/api\/offers\/([^/]+)\/slots$/);
        if (method === 'POST' && addSlotMatch) {
          const body = await readJsonBody(req);
          const result = addSlotToOfferInDb(
            db,
            {
              offerId: decodeURIComponent(addSlotMatch[1]),
              mentorId: authUserId,
              startTime: body.startTime,
            },
            Date.now()
          );
          if (!result.ok) return sendJson(res, result.status, result);
          return sendJson(res, result.status, { ...result, state: getPublicPlatformState(db, authUserId) });
        }

        if (method === 'POST' && pathname === '/api/notifications/read') {
          const result = markNotificationsReadInDb(db, authUserId);
          return sendJson(res, 200, { ...result, state: getPublicPlatformState(db, authUserId) });
        }

        return sendJson(res, 404, { ok: false, error: 'API endpoint not found.' });
      }

      // Serve built static frontend in production mode
      if (fs.existsSync(distDir)) {
        const cleanPath = pathname === '/' ? '/index.html' : pathname;
        const candidate = path.resolve(distDir, `.${cleanPath}`);
        if (candidate.startsWith(distDir) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          const ext = path.extname(candidate);
          res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
          return fs.createReadStream(candidate).pipe(res);
        }
        const indexFile = path.join(distDir, 'index.html');
        if (fs.existsSync(indexFile)) {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          return fs.createReadStream(indexFile).pipe(res);
        }
      }

      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found. Run "npm run build" or use Vite dev server.');
    } catch (err) {
      console.error('[SkillSwap Server Error]', err);
      sendJson(res, 500, { ok: false, error: err.message || 'Internal server error' });
    }
  };
}

export function createServerApp(db, options = {}) {
  return http.createServer(createRequestHandler(db, options));
}
