import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServerApp } from '../server/app.js';
import { openDatabase } from '../server/db.js';
import { getAvailableSlotsForOffer, getCreditAudit } from '../src/logic/skillSwapEngine.js';

function makeTempDbPath() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skillswap-test-'));
  return { dir, dbPath: path.join(dir, 'skillswap.db') };
}

async function startTestServer(dbPath) {
  const db = openDatabase(dbPath);
  const server = createServerApp(db);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return { db, server, baseUrl };
}

async function reqJson(baseUrl, pathname, { method = 'GET', token = '', body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
}

test('Full-stack SQLite persistence: register, login, book, survive restart/refresh/re-login, reschedule, cancel, complete, rate, profile & achievements', async () => {
  const { dir, dbPath } = makeTempDbPath();
  let ctx = await startTestServer(dbPath);

  try {
    // 1. Register a brand new user
    const reg = await reqJson(ctx.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Maya Nair',
        email: 'maya@example.com',
        password: 'password123',
        tagline: 'Full-Stack Learner',
      },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.json.ok, true);
    assert.equal(reg.json.state.currentUser.balance, 10);
    const mayaToken = reg.json.data.token;
    const mayaId = reg.json.state.currentUser.id;

    // 2. Book a session on Priya's OF-4 (2 credits) using a >=2h slot (index 1)
    const availableSlots = getAvailableSlotsForOffer(reg.json.state, 'OF-4', Date.now());
    assert.ok(availableSlots.length >= 3);
    const slot1 = availableSlots[1];
    const slot2 = availableSlots[2];

    const bookRes = await reqJson(ctx.baseUrl, '/api/bookings', {
      method: 'POST',
      token: mayaToken,
      body: { offerId: 'OF-4', slotId: slot1.id },
    });
    assert.equal(bookRes.status, 201);
    assert.equal(bookRes.json.ok, true);
    const bookingId = bookRes.json.data.bookingId;
    assert.equal(bookRes.json.state.currentUser.balance, 8);

    // Prevent duplicate booking of the same slot
    const dupSlot = await reqJson(ctx.baseUrl, '/api/bookings', {
      method: 'POST',
      token: mayaToken,
      body: { offerId: 'OF-4', slotId: slot1.id },
    });
    assert.equal(dupSlot.status, 409);
    assert.equal(dupSlot.json.ok, false);

    // 3. Close server & DB completely, reopen from disk (simulates server restart + page refresh + logout/re-login)
    await new Promise((resolve) => ctx.server.close(resolve));
    ctx.db.close();
    ctx = await startTestServer(dbPath);

    // Wrong password rejected
    const badLogin = await reqJson(ctx.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'maya@example.com', password: 'wrongpass' },
    });
    assert.equal(badLogin.status, 401);

    // Re-login with Maya's credentials
    const reLogin = await reqJson(ctx.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'maya@example.com', password: 'password123' },
    });
    assert.equal(reLogin.status, 200);
    const freshToken = reLogin.json.data.token;
    const fetchedState = await reqJson(ctx.baseUrl, '/api/state', { token: freshToken });
    assert.equal(fetchedState.status, 200);
    assert.equal(fetchedState.json.state.currentUser.balance, 8);
    const persistedBooking = fetchedState.json.state.bookings.find((b) => b.id === bookingId);
    assert.ok(persistedBooking);
    assert.equal(persistedBooking.status, 'booked');
    assert.equal(persistedBooking.slotId, slot1.id);
    assert.equal(getCreditAudit(fetchedState.json.state).isBalanced, true);
    assert.equal(getCreditAudit(fetchedState.json.state).actualTotal, 50); // 40 demo + 10 Maya

    // 4. Reschedule the booking from slot1 to slot2
    const resched = await reqJson(ctx.baseUrl, `/api/bookings/${bookingId}/reschedule`, {
      method: 'POST',
      token: freshToken,
      body: { newSlotId: slot2.id },
    });
    assert.equal(resched.status, 200);
    const movedBooking = resched.json.state.bookings.find((b) => b.id === bookingId);
    assert.equal(movedBooking.slotId, slot2.id);
    assert.equal(resched.json.state.slots.find((s) => s.id === slot1.id).isBooked, false);
    assert.equal(resched.json.state.slots.find((s) => s.id === slot2.id).isBooked, true);

    // 5. Update user profile & verify persistence
    const prof = await reqJson(ctx.baseUrl, '/api/auth/profile', {
      method: 'PUT',
      token: freshToken,
      body: { name: 'Maya K.', tagline: 'Three.js & Python Explorer', bio: 'Building interactive web apps.' },
    });
    assert.equal(prof.status, 200);
    assert.equal(prof.json.state.currentUser.name, 'Maya K.');

    // 6. Priya logs in via demo-login and completes Maya's session
    const priyaAuth = await reqJson(ctx.baseUrl, '/api/auth/demo-login', {
      method: 'POST',
      body: { memberId: 'priya' },
    });
    assert.equal(priyaAuth.status, 200);
    const priyaToken = priyaAuth.json.data.token;

    const comp = await reqJson(ctx.baseUrl, `/api/bookings/${bookingId}/complete`, {
      method: 'POST',
      token: priyaToken,
    });
    assert.equal(comp.status, 200);
    assert.equal(comp.json.state.currentUser.balance, 12); // Priya 10 + 2

    // Duplicate completion blocked
    const dupComp = await reqJson(ctx.baseUrl, `/api/bookings/${bookingId}/complete`, {
      method: 'POST',
      token: priyaToken,
    });
    assert.equal(dupComp.status, 409);

    // 7. Maya rates completed session 5 stars
    const rate = await reqJson(ctx.baseUrl, `/api/bookings/${bookingId}/rate`, {
      method: 'POST',
      token: freshToken,
      body: { score: 5, comment: 'Clear Figma walkthrough!' },
    });
    assert.equal(rate.status, 201);

    // Check achievements unlocked in SQLite for Maya & Priya
    const finalState = await reqJson(ctx.baseUrl, '/api/state', { token: freshToken });
    const mayaAch = finalState.json.state.achievementsByUser[mayaId].map((a) => a.key);
    assert.ok(mayaAch.includes('first_step'));
    assert.equal(getCreditAudit(finalState.json.state).isBalanced, true);

    // 8. Maya books a <2h slot on OF-2 (3 credits) and cancels -> 50% rounded down = 1 cr refund, 2 cr reserve
    const of2NearSlot = getAvailableSlotsForOffer(finalState.json.state, 'OF-2', Date.now())[0];
    const bookNear = await reqJson(ctx.baseUrl, '/api/bookings', {
      method: 'POST',
      token: freshToken,
      body: { offerId: 'OF-2', slotId: of2NearSlot.id },
    });
    assert.equal(bookNear.status, 201);
    const nearBookingId = bookNear.json.data.bookingId;

    const cancelNear = await reqJson(ctx.baseUrl, `/api/bookings/${nearBookingId}/cancel`, {
      method: 'POST',
      token: freshToken,
    });
    assert.equal(cancelNear.status, 200);
    assert.equal(cancelNear.json.data.refundAmount, 1);
    assert.equal(cancelNear.json.data.reserveAmount, 2);
    assert.equal(cancelNear.json.state.cancellationReserve, 2);
    assert.equal(getCreditAudit(cancelNear.json.state).isBalanced, true);
  } finally {
    await new Promise((resolve) => ctx.server.close(resolve));
    ctx.db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
