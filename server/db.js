import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createInitialState } from '../src/logic/seedData.js';
import { hashPassword } from './auth.js';

export const DEFAULT_DB_PATH = process.env.VERCEL
  ? path.join('/tmp', 'skillswap.db')
  : path.resolve(process.cwd(), 'data', 'skillswap.db');

export function openDatabase(dbPath = process.env.SKILLSWAP_DB_PATH || DEFAULT_DB_PATH) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  ensureSeeded(db);
  return db;
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      tagline TEXT NOT NULL,
      bio TEXT NOT NULL DEFAULT '',
      initial_credits INTEGER NOT NULL,
      balance INTEGER NOT NULL,
      total_earned INTEGER NOT NULL,
      total_spent INTEGER NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS offers (
      id TEXT PRIMARY KEY,
      mentor_id TEXT NOT NULL REFERENCES users(id),
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      level TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      credit_cost INTEGER NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS slots (
      id TEXT PRIMARY KEY,
      offer_id TEXT NOT NULL REFERENCES offers(id),
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      is_booked INTEGER NOT NULL DEFAULT 0,
      booked_by_booking_id TEXT
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      offer_id TEXT NOT NULL REFERENCES offers(id),
      slot_id TEXT NOT NULL,
      learner_id TEXT NOT NULL REFERENCES users(id),
      mentor_id TEXT NOT NULL REFERENCES users(id),
      credit_cost INTEGER NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      status TEXT NOT NULL,
      escrow_status TEXT NOT NULL,
      escrow_amount INTEGER NOT NULL,
      refund_amount INTEGER NOT NULL DEFAULT 0,
      reserve_amount INTEGER NOT NULL DEFAULT 0,
      booked_at TEXT NOT NULL,
      completed_at TEXT,
      cancelled_at TEXT
    );

    CREATE TABLE IF NOT EXISTS ratings (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL UNIQUE REFERENCES bookings(id),
      offer_id TEXT NOT NULL REFERENCES offers(id),
      mentor_id TEXT NOT NULL REFERENCES users(id),
      learner_id TEXT NOT NULL REFERENCES users(id),
      score INTEGER NOT NULL,
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      member_id TEXT NOT NULL REFERENCES users(id),
      type TEXT NOT NULL,
      amount INTEGER NOT NULL,
      balance_after INTEGER NOT NULL,
      booking_id TEXT,
      offer_id TEXT,
      counterparty_id TEXT,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      member_id TEXT NOT NULL REFERENCES users(id),
      type TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL,
      read INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS user_achievements (
      user_id TEXT NOT NULL REFERENCES users(id),
      achievement_key TEXT NOT NULL,
      unlocked_at TEXT NOT NULL,
      PRIMARY KEY (user_id, achievement_key)
    );
  `);
}

export function getAuthSecret(db) {
  if (process.env.SKILLSWAP_AUTH_SECRET) {
    return process.env.SKILLSWAP_AUTH_SECRET;
  }
  const row = db.prepare('SELECT value FROM meta WHERE key = ?').get('auth_secret');
  if (row) return row.value;
  const generated = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)').run('auth_secret', generated);
  return generated;
}

function ensureSeeded(db) {
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM users').get();
  if (countRow.cnt === 0) {
    seedDatabase(db, Date.now());
  }
}

export function seedDatabase(db, nowMs = Date.now()) {
  const seed = createInitialState(nowMs);
  const demoPassHash = hashPassword('demo123');
  const nowIso = new Date(nowMs).toISOString();

  const existingSecret = db.prepare('SELECT value FROM meta WHERE key = ?').get('auth_secret');

  db.exec('BEGIN IMMEDIATE;');
  try {
    db.exec(`
      DELETE FROM user_achievements;
      DELETE FROM notifications;
      DELETE FROM transactions;
      DELETE FROM ratings;
      DELETE FROM bookings;
      DELETE FROM slots;
      DELETE FROM offers;
      DELETE FROM users;
      DELETE FROM meta;
    `);

    if (existingSecret) {
      db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)').run('auth_secret', existingSecret.value);
    }

    const setMeta = db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)');
    setMeta.run('cancellation_reserve', String(seed.cancellationReserve));
    setMeta.run('next_booking_seq', String(seed.nextBookingSeq));
    setMeta.run('next_offer_seq', String(seed.nextOfferSeq));
    setMeta.run('next_slot_seq', String(seed.nextSlotSeq));
    setMeta.run('next_tx_seq', String(seed.nextTxSeq));
    setMeta.run('next_notif_seq', String(seed.nextNotifSeq));
    setMeta.run('next_rating_seq', String(seed.ratings.length + 1));

    const insertUser = db.prepare(`
      INSERT INTO users (id, name, email, password_hash, tagline, bio, initial_credits, balance, total_earned, total_spent, is_demo, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);
    for (const m of seed.members) {
      insertUser.run(
        m.id,
        m.name,
        `${m.id}@skillswap.edu`,
        demoPassHash,
        m.tagline,
        `Peer mentor and active learner on SkillSwap.`,
        m.initialCredits,
        m.balance,
        m.totalEarned,
        m.totalSpent,
        nowIso
      );
    }

    const insertOffer = db.prepare(`
      INSERT INTO offers (id, mentor_id, title, category, level, duration_minutes, credit_cost, description, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const o of seed.offers) {
      insertOffer.run(
        o.id,
        o.mentorId,
        o.title,
        o.category,
        o.level,
        o.durationMinutes,
        o.creditCost,
        o.description,
        o.createdAt
      );
    }

    const insertSlot = db.prepare(`
      INSERT INTO slots (id, offer_id, start_time, end_time, is_booked, booked_by_booking_id)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const s of seed.slots) {
      insertSlot.run(
        s.id,
        s.offerId,
        s.startTime,
        s.endTime,
        s.isBooked ? 1 : 0,
        s.bookedByBookingId
      );
    }

    const insertBooking = db.prepare(`
      INSERT INTO bookings (id, offer_id, slot_id, learner_id, mentor_id, credit_cost, start_time, end_time, status, escrow_status, escrow_amount, refund_amount, reserve_amount, booked_at, completed_at, cancelled_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const b of seed.bookings) {
      insertBooking.run(
        b.id,
        b.offerId,
        b.slotId,
        b.learnerId,
        b.mentorId,
        b.creditCost,
        b.startTime,
        b.endTime,
        b.status,
        b.escrowStatus,
        b.escrowAmount,
        b.refundAmount,
        b.reserveAmount,
        b.bookedAt,
        b.completedAt,
        b.cancelledAt
      );
    }

    const insertRating = db.prepare(`
      INSERT INTO ratings (id, booking_id, offer_id, mentor_id, learner_id, score, comment, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of seed.ratings) {
      insertRating.run(
        r.id,
        r.bookingId,
        r.offerId,
        r.mentorId,
        r.learnerId,
        r.score,
        r.comment,
        r.createdAt
      );
    }

    const insertTx = db.prepare(`
      INSERT INTO transactions (id, member_id, type, amount, balance_after, booking_id, offer_id, counterparty_id, description, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const tx of seed.transactions) {
      insertTx.run(
        tx.id,
        tx.memberId,
        tx.type,
        tx.amount,
        tx.balanceAfter,
        tx.bookingId,
        tx.offerId,
        tx.counterpartyId,
        tx.description,
        tx.createdAt
      );
    }

    const insertNotif = db.prepare(`
      INSERT INTO notifications (id, member_id, type, message, created_at, read)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const n of seed.notifications) {
      insertNotif.run(n.id, n.memberId, n.type, n.message, n.createdAt, n.read ? 1 : 0);
    }

    const insertAch = db.prepare(`
      INSERT OR IGNORE INTO user_achievements (user_id, achievement_key, unlocked_at)
      VALUES (?, ?, ?)
    `);
    for (const m of seed.members) {
      insertAch.run(m.id, 'first_step', nowIso);
      insertAch.run(m.id, 'peer_mentor', nowIso);
      insertAch.run(m.id, 'trusted_teacher', nowIso);
    }
    insertAch.run('raj', 'five_star_guide', nowIso);
    insertAch.run('priya', 'five_star_guide', nowIso);
    insertAch.run('sneha', 'five_star_guide', nowIso);

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
