import crypto from 'node:crypto';
import { CATEGORIES, LEVELS } from '../src/logic/seedData.js';
import {
  MAX_ACTIVE_BOOKINGS,
  SEVEN_DAYS_MS,
  TWO_HOURS_MS,
  getCancellationPreview,
  intervalsOverlap,
} from '../src/logic/skillSwapEngine.js';
import { hashPassword, signToken, verifyPassword } from './auth.js';
import { getAuthSecret, seedDatabase } from './db.js';

export const ACHIEVEMENT_CATALOG = [
  {
    key: 'first_step',
    title: 'First Step',
    description: 'Book your first peer learning session.',
    badge: 'Coin Starter',
  },
  {
    key: 'peer_mentor',
    title: 'Peer Mentor',
    description: 'Publish at least one skill offer on Mentor Desk.',
    badge: 'Skill Creator',
  },
  {
    key: 'trusted_teacher',
    title: 'Trusted Teacher',
    description: 'Complete at least one mentoring session and release escrow.',
    badge: 'Mentor Trophy',
  },
  {
    key: 'five_star_guide',
    title: 'Five-Star Guide',
    description: 'Earn a 5-star learner rating on a completed session.',
    badge: '5★ Star',
  },
  {
    key: 'credit_keeper',
    title: 'Credit Keeper',
    description: 'Earn 5 or more total credits from teaching peers.',
    badge: 'Vault Master',
  },
  {
    key: 'lifelong_learner',
    title: 'Lifelong Learner',
    description: 'Complete 2 or more learning sessions.',
    badge: 'Scholar Cap',
  },
];

function getMetaInt(db, key, fallback = 0) {
  const row = db.prepare('SELECT value FROM meta WHERE key = ?').get(key);
  return row ? Number(row.value) : fallback;
}

function setMetaInt(db, key, value) {
  db.prepare(
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, String(value));
}

function nextSeq(db, key) {
  const current = getMetaInt(db, key, 1);
  setMetaInt(db, key, current + 1);
  return current;
}

function mapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    tagline: row.tagline,
    bio: row.bio || '',
    initialCredits: row.initial_credits,
    balance: row.balance,
    totalEarned: row.total_earned,
    totalSpent: row.total_spent,
    isDemo: Boolean(row.is_demo),
    createdAt: row.created_at,
  };
}

function evaluateAchievementsForUser(db, userId, nowIso) {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return;

  const insertAch = db.prepare(
    'INSERT OR IGNORE INTO user_achievements (user_id, achievement_key, unlocked_at) VALUES (?, ?, ?)'
  );

  const bookedCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM bookings WHERE learner_id = ? AND status != 'cancelled'")
    .get(userId).cnt;
  if (bookedCount >= 1) insertAch.run(userId, 'first_step', nowIso);

  const offersCount = db
    .prepare('SELECT COUNT(*) AS cnt FROM offers WHERE mentor_id = ?')
    .get(userId).cnt;
  if (offersCount >= 1) insertAch.run(userId, 'peer_mentor', nowIso);

  const taughtCompleted = db
    .prepare("SELECT COUNT(*) AS cnt FROM bookings WHERE mentor_id = ? AND status = 'completed'")
    .get(userId).cnt;
  if (taughtCompleted >= 1) insertAch.run(userId, 'trusted_teacher', nowIso);

  const fiveStars = db
    .prepare('SELECT COUNT(*) AS cnt FROM ratings WHERE mentor_id = ? AND score = 5')
    .get(userId).cnt;
  if (fiveStars >= 1) insertAch.run(userId, 'five_star_guide', nowIso);

  if (user.total_earned >= 5) insertAch.run(userId, 'credit_keeper', nowIso);

  const learnedCompleted = db
    .prepare("SELECT COUNT(*) AS cnt FROM bookings WHERE learner_id = ? AND status = 'completed'")
    .get(userId).cnt;
  if (learnedCompleted >= 2) insertAch.run(userId, 'lifelong_learner', nowIso);
}

export function getPublicPlatformState(db, currentUserId = null) {
  const members = db
    .prepare('SELECT * FROM users ORDER BY is_demo DESC, created_at ASC')
    .all()
    .map(mapUser);

  const offers = db
    .prepare('SELECT * FROM offers ORDER BY created_at DESC')
    .all()
    .map((o) => ({
      id: o.id,
      mentorId: o.mentor_id,
      title: o.title,
      category: o.category,
      level: o.level,
      durationMinutes: o.duration_minutes,
      creditCost: o.credit_cost,
      description: o.description,
      createdAt: o.created_at,
    }));

  const slots = db
    .prepare('SELECT * FROM slots ORDER BY start_time ASC')
    .all()
    .map((s) => ({
      id: s.id,
      offerId: s.offer_id,
      startTime: s.start_time,
      endTime: s.end_time,
      isBooked: Boolean(s.is_booked),
      bookedByBookingId: s.booked_by_booking_id,
    }));

  const bookings = db
    .prepare('SELECT * FROM bookings ORDER BY booked_at DESC')
    .all()
    .map((b) => ({
      id: b.id,
      offerId: b.offer_id,
      slotId: b.slot_id,
      learnerId: b.learner_id,
      mentorId: b.mentor_id,
      creditCost: b.credit_cost,
      startTime: b.start_time,
      endTime: b.end_time,
      status: b.status,
      escrowStatus: b.escrow_status,
      escrowAmount: b.escrow_amount,
      refundAmount: b.refund_amount,
      reserveAmount: b.reserve_amount,
      bookedAt: b.booked_at,
      completedAt: b.completed_at,
      cancelledAt: b.cancelled_at,
    }));

  const ratings = db
    .prepare('SELECT * FROM ratings ORDER BY created_at DESC')
    .all()
    .map((r) => ({
      id: r.id,
      bookingId: r.booking_id,
      offerId: r.offer_id,
      mentorId: r.mentor_id,
      learnerId: r.learner_id,
      score: r.score,
      comment: r.comment,
      createdAt: r.created_at,
    }));

  const transactions = db
    .prepare('SELECT * FROM transactions ORDER BY created_at DESC, id DESC')
    .all()
    .map((tx) => ({
      id: tx.id,
      memberId: tx.member_id,
      type: tx.type,
      amount: tx.amount,
      balanceAfter: tx.balance_after,
      bookingId: tx.booking_id,
      offerId: tx.offer_id,
      counterpartyId: tx.counterparty_id,
      description: tx.description,
      createdAt: tx.created_at,
    }));

  const notifications = db
    .prepare('SELECT * FROM notifications ORDER BY created_at DESC, id DESC')
    .all()
    .map((n) => ({
      id: n.id,
      memberId: n.member_id,
      type: n.type,
      message: n.message,
      createdAt: n.created_at,
      read: Boolean(n.read),
    }));

  const unlockedRows = db.prepare('SELECT * FROM user_achievements').all();
  const achievementsByUser = {};
  for (const row of unlockedRows) {
    if (!achievementsByUser[row.user_id]) achievementsByUser[row.user_id] = [];
    achievementsByUser[row.user_id].push({
      key: row.achievement_key,
      unlockedAt: row.unlocked_at,
    });
  }

  const activeUser =
    (currentUserId && members.find((m) => m.id === currentUserId)) || null;

  return {
    version: 2,
    activeMemberId: activeUser?.id || members[0]?.id || 'raj',
    cancellationReserve: getMetaInt(db, 'cancellation_reserve', 0),
    members,
    offers,
    slots,
    bookings,
    ratings,
    transactions,
    notifications,
    achievementsCatalog: ACHIEVEMENT_CATALOG,
    achievementsByUser,
    currentUser: activeUser,
  };
}

export function registerUser(db, { name, email, password, tagline = '' }, nowMs = Date.now()) {
  const cleanName = (name || '').trim();
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanPass = String(password || '');
  const cleanTagline = (tagline || '').trim() || 'Peer Learner & Community Member';

  if (cleanName.length < 2 || cleanName.length > 40) {
    return { ok: false, status: 400, error: 'Name must be between 2 and 40 characters.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, status: 400, error: 'Please enter a valid email address.' };
  }
  if (cleanPass.length < 6) {
    return { ok: false, status: 400, error: 'Password must be at least 6 characters.' };
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    return { ok: false, status: 409, error: 'An account with this email already exists.' };
  }

  const id = `usr-${crypto.randomBytes(5).toString('hex')}`;
  const nowIso = new Date(nowMs).toISOString();
  const passHash = hashPassword(cleanPass);

  db.prepare(`
    INSERT INTO users (id, name, email, password_hash, tagline, bio, initial_credits, balance, total_earned, total_spent, is_demo, created_at)
    VALUES (?, ?, ?, ?, ?, '', 10, 10, 0, 0, 0, ?)
  `).run(id, cleanName, cleanEmail, passHash, cleanTagline, nowIso);

  const user = mapUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
  const token = signToken({ userId: user.id, email: user.email }, getAuthSecret(db));
  return {
    ok: true,
    status: 201,
    message: `Welcome to SkillSwap, ${user.name}! You received 10 starting time credits.`,
    data: { user, token },
  };
}

export function loginUser(db, { email, password }) {
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanPass = String(password || '');
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  if (!row || !verifyPassword(cleanPass, row.password_hash)) {
    return { ok: false, status: 401, error: 'Invalid email or password.' };
  }
  const user = mapUser(row);
  const token = signToken({ userId: user.id, email: user.email }, getAuthSecret(db));
  return {
    ok: true,
    status: 200,
    message: `Signed in as ${user.name}.`,
    data: { user, token },
  };
}

export function demoLoginUser(db, { memberId }) {
  const row = db.prepare('SELECT * FROM users WHERE id = ? AND is_demo = 1').get(memberId);
  if (!row) {
    return { ok: false, status: 404, error: 'Demo member not found.' };
  }
  const user = mapUser(row);
  const token = signToken({ userId: user.id, email: user.email }, getAuthSecret(db));
  return {
    ok: true,
    status: 200,
    message: `Signed in as demo member ${user.name}.`,
    data: { user, token },
  };
}

export function updateUserProfile(db, userId, { name, tagline, bio }) {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!row) return { ok: false, status: 404, error: 'User not found.' };

  const cleanName = (name ?? row.name).trim();
  const cleanTagline = (tagline ?? row.tagline).trim();
  const cleanBio = (bio ?? row.bio).trim();

  if (cleanName.length < 2 || cleanName.length > 40) {
    return { ok: false, status: 400, error: 'Display name must be between 2 and 40 characters.' };
  }

  db.prepare('UPDATE users SET name = ?, tagline = ?, bio = ? WHERE id = ?').run(
    cleanName,
    cleanTagline.slice(0, 100),
    cleanBio.slice(0, 300),
    userId
  );

  return {
    ok: true,
    status: 200,
    message: 'Profile updated and saved to database.',
    data: { user: mapUser(db.prepare('SELECT * FROM users WHERE id = ?').get(userId)) },
  };
}

export function bookSessionInDb(db, { learnerId, offerId, slotId }, nowMs = Date.now()) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const learner = db.prepare('SELECT * FROM users WHERE id = ?').get(learnerId);
    if (!learner) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 404, error: 'Learner account not found.' };
    }

    const offer = db.prepare('SELECT * FROM offers WHERE id = ?').get(offerId);
    if (!offer) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 404, error: 'Skill offer not found.' };
    }

    const mentor = db.prepare('SELECT * FROM users WHERE id = ?').get(offer.mentor_id);
    if (!mentor) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 404, error: 'Mentor account not found.' };
    }

    if (offer.mentor_id === learnerId) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 400, error: 'Self-booking is not allowed. You cannot book your own skill offer.' };
    }

    const slot = db
      .prepare('SELECT * FROM slots WHERE id = ? AND offer_id = ?')
      .get(slotId, offerId);
    if (!slot) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 404, error: 'Selected time slot does not belong to this skill offer.' };
    }
    if (slot.is_booked || slot.booked_by_booking_id) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 409, error: 'This time slot is already booked. Please select another slot.' };
    }

    const slotStartMs = new Date(slot.start_time).getTime();
    const slotEndMs = new Date(slot.end_time).getTime();
    if (Number.isNaN(slotStartMs) || slotStartMs <= nowMs) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 400, error: 'Cannot book a time slot in the past.' };
    }
    if (slotStartMs > nowMs + SEVEN_DAYS_MS) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 400, error: 'Bookings are only allowed within the next 7 days.' };
    }

    const activeCount = db
      .prepare("SELECT COUNT(*) AS cnt FROM bookings WHERE learner_id = ? AND status = 'booked'")
      .get(learnerId).cnt;
    if (activeCount >= MAX_ACTIVE_BOOKINGS) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 400, error: `Maximum ${MAX_ACTIVE_BOOKINGS} active bookings allowed per learner.` };
    }

    if (learner.balance < offer.credit_cost) {
      db.exec('ROLLBACK;');
      return {
        ok: false,
        status: 400,
        error: `Insufficient credits. "${offer.title}" costs ${offer.credit_cost} credit(s), but ${learner.name} has ${learner.balance}.`,
      };
    }

    const activeBookings = db
      .prepare("SELECT * FROM bookings WHERE status = 'booked'")
      .all();

    const learnerOverlap = activeBookings.find(
      (b) =>
        (b.learner_id === learnerId || b.mentor_id === learnerId) &&
        intervalsOverlap(
          slotStartMs,
          slotEndMs,
          new Date(b.start_time).getTime(),
          new Date(b.end_time).getTime()
        )
    );
    if (learnerOverlap) {
      db.exec('ROLLBACK;');
      return {
        ok: false,
        status: 409,
        error: `Overlapping session detected with booking ${learnerOverlap.id}. Choose a different time slot.`,
      };
    }

    const mentorOverlap = activeBookings.find(
      (b) =>
        (b.mentor_id === mentor.id || b.learner_id === mentor.id) &&
        intervalsOverlap(
          slotStartMs,
          slotEndMs,
          new Date(b.start_time).getTime(),
          new Date(b.end_time).getTime()
        )
    );
    if (mentorOverlap) {
      db.exec('ROLLBACK;');
      return {
        ok: false,
        status: 409,
        error: `Mentor ${mentor.name} already has an overlapping session (${mentorOverlap.id}) at this time.`,
      };
    }

    const nowIso = new Date(nowMs).toISOString();
    const bookingId = `BK-${nextSeq(db, 'next_booking_seq')}`;
    const newBalance = learner.balance - offer.credit_cost;
    const newTotalSpent = learner.total_spent + offer.credit_cost;

    db.prepare('UPDATE users SET balance = ?, total_spent = ? WHERE id = ?').run(
      newBalance,
      newTotalSpent,
      learnerId
    );
    db.prepare('UPDATE slots SET is_booked = 1, booked_by_booking_id = ? WHERE id = ?').run(
      bookingId,
      slotId
    );

    db.prepare(`
      INSERT INTO bookings (id, offer_id, slot_id, learner_id, mentor_id, credit_cost, start_time, end_time, status, escrow_status, escrow_amount, refund_amount, reserve_amount, booked_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'booked', 'held', ?, 0, 0, ?)
    `).run(
      bookingId,
      offer.id,
      slot.id,
      learner.id,
      mentor.id,
      offer.credit_cost,
      slot.start_time,
      slot.end_time,
      offer.credit_cost,
      nowIso
    );

    const txId = `TX-${nextSeq(db, 'next_tx_seq')}`;
    db.prepare(`
      INSERT INTO transactions (id, member_id, type, amount, balance_after, booking_id, offer_id, counterparty_id, description, created_at)
      VALUES (?, ?, 'BOOKING_ESCROW', ?, ?, ?, ?, ?, ?, ?)
    `).run(
      txId,
      learner.id,
      -offer.credit_cost,
      newBalance,
      bookingId,
      offer.id,
      mentor.id,
      `Booked "${offer.title}" (${offer.credit_cost} cr held in escrow)`,
      nowIso
    );

    const nf1 = `NF-${nextSeq(db, 'next_notif_seq')}`;
    const nf2 = `NF-${nextSeq(db, 'next_notif_seq')}`;
    const insertNf = db.prepare(
      'INSERT INTO notifications (id, member_id, type, message, created_at, read) VALUES (?, ?, ?, ?, ?, 0)'
    );
    insertNf.run(nf1, mentor.id, 'booking', `${learner.name} booked your "${offer.title}" session (${bookingId}).`, nowIso);
    insertNf.run(nf2, learner.id, 'booking', `Confirmed ${bookingId}: "${offer.title}" with ${mentor.name}. ${offer.credit_cost} credit(s) held in escrow.`, nowIso);

    evaluateAchievementsForUser(db, learner.id, nowIso);

    db.exec('COMMIT;');
    return {
      ok: true,
      status: 201,
      message: `Session booked and saved to database! Booking ID: ${bookingId}. ${offer.credit_cost} credit(s) locked in escrow.`,
      data: { bookingId },
    };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function rescheduleBookingInDb(db, { bookingId, actorId, newSlotId }, nowMs = Date.now()) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
    if (!booking) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 404, error: 'Booking not found.' };
    }
    if (booking.learner_id !== actorId) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 403, error: 'Only the learner who booked this session can reschedule it.' };
    }
    if (booking.status !== 'booked') {
      db.exec('ROLLBACK;');
      return { ok: false, status: 400, error: `Cannot reschedule a session that is ${booking.status}.` };
    }
    if (booking.slot_id === newSlotId) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 400, error: 'Please select a different time slot to reschedule.' };
    }

    const newSlot = db
      .prepare('SELECT * FROM slots WHERE id = ? AND offer_id = ?')
      .get(newSlotId, booking.offer_id);
    if (!newSlot) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 404, error: 'Selected slot does not belong to this skill offer.' };
    }
    if (newSlot.is_booked || newSlot.booked_by_booking_id) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 409, error: 'Selected new time slot is already booked.' };
    }

    const startMs = new Date(newSlot.start_time).getTime();
    const endMs = new Date(newSlot.end_time).getTime();
    if (Number.isNaN(startMs) || startMs <= nowMs) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 400, error: 'Cannot reschedule into a past time slot.' };
    }
    if (startMs > nowMs + SEVEN_DAYS_MS) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 400, error: 'Rescheduled slot must be within the next 7 days.' };
    }

    const otherBookings = db
      .prepare("SELECT * FROM bookings WHERE status = 'booked' AND id != ?")
      .all(bookingId);

    const overlap = otherBookings.find(
      (b) =>
        (b.learner_id === booking.learner_id ||
          b.mentor_id === booking.learner_id ||
          b.mentor_id === booking.mentor_id ||
          b.learner_id === booking.mentor_id) &&
        intervalsOverlap(
          startMs,
          endMs,
          new Date(b.start_time).getTime(),
          new Date(b.end_time).getTime()
        )
    );
    if (overlap) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 409, error: `Selected slot overlaps with booking ${overlap.id}.` };
    }

    const nowIso = new Date(nowMs).toISOString();
    const offer = db.prepare('SELECT title FROM offers WHERE id = ?').get(booking.offer_id);

    db.prepare('UPDATE slots SET is_booked = 0, booked_by_booking_id = NULL WHERE id = ?').run(
      booking.slot_id
    );
    db.prepare('UPDATE slots SET is_booked = 1, booked_by_booking_id = ? WHERE id = ?').run(
      booking.id,
      newSlot.id
    );
    db.prepare('UPDATE bookings SET slot_id = ?, start_time = ?, end_time = ? WHERE id = ?').run(
      newSlot.id,
      newSlot.start_time,
      newSlot.end_time,
      booking.id
    );

    const nfId = `NF-${nextSeq(db, 'next_notif_seq')}`;
    db.prepare(
      'INSERT INTO notifications (id, member_id, type, message, created_at, read) VALUES (?, ?, ?, ?, ?, 0)'
    ).run(
      nfId,
      booking.mentor_id,
      'booking',
      `Booking ${booking.id} ("${offer?.title || booking.offer_id}") was rescheduled to ${new Date(newSlot.start_time).toLocaleString()}.`,
      nowIso
    );

    db.exec('COMMIT;');
    return {
      ok: true,
      status: 200,
      message: `Booking ${booking.id} rescheduled and updated in database.`,
    };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function cancelBookingInDb(db, { bookingId, actorId }, nowMs = Date.now()) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
    if (!booking) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 404, error: 'Booking record not found.' };
    }
    if (booking.learner_id !== actorId) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 403, error: 'Only the learner who booked this session can cancel it.' };
    }
    if (booking.status !== 'booked') {
      db.exec('ROLLBACK;');
      return { ok: false, status: 400, error: `Cannot cancel a session that is already ${booking.status}.` };
    }

    const preview = getCancellationPreview(
      { startTime: booking.start_time, creditCost: booking.credit_cost },
      nowMs
    );
    const { isFullRefund, refundAmount, reserveAmount } = preview;
    const escrowStatus = isFullRefund ? 'refunded_full' : 'refunded_partial';
    const nowIso = new Date(nowMs).toISOString();

    const learner = db.prepare('SELECT * FROM users WHERE id = ?').get(booking.learner_id);
    const offer = db.prepare('SELECT title FROM offers WHERE id = ?').get(booking.offer_id);
    const title = offer ? offer.title : booking.offer_id;

    const newBalance = learner.balance + refundAmount;
    const newTotalSpent = learner.total_spent - refundAmount;
    const newReserve = getMetaInt(db, 'cancellation_reserve', 0) + reserveAmount;

    db.prepare(`
      UPDATE bookings
      SET status = 'cancelled', escrow_status = ?, refund_amount = ?, reserve_amount = ?, cancelled_at = ?
      WHERE id = ?
    `).run(escrowStatus, refundAmount, reserveAmount, nowIso, bookingId);

    db.prepare('UPDATE users SET balance = ?, total_spent = ? WHERE id = ?').run(
      newBalance,
      newTotalSpent,
      learner.id
    );
    setMetaInt(db, 'cancellation_reserve', newReserve);
    db.prepare('UPDATE slots SET is_booked = 0, booked_by_booking_id = NULL WHERE id = ?').run(
      booking.slot_id
    );

    const insertTx = db.prepare(`
      INSERT INTO transactions (id, member_id, type, amount, balance_after, booking_id, offer_id, counterparty_id, description, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    if (refundAmount > 0) {
      insertTx.run(
        `TX-${nextSeq(db, 'next_tx_seq')}`,
        learner.id,
        'REFUND',
        refundAmount,
        newBalance,
        booking.id,
        booking.offer_id,
        booking.mentor_id,
        `${isFullRefund ? '100% (>=2h)' : '50% (<2h)'} cancellation refund for "${title}"`,
        nowIso
      );
    }

    if (reserveAmount > 0) {
      insertTx.run(
        `TX-${nextSeq(db, 'next_tx_seq')}`,
        learner.id,
        'CANCELLATION_RESERVE',
        0,
        newBalance,
        booking.id,
        booking.offer_id,
        null,
        `Late cancellation fee (${reserveAmount} cr) transferred from escrow to Cancellation Reserve for "${title}"`,
        nowIso
      );
    }

    db.prepare(
      'INSERT INTO notifications (id, member_id, type, message, created_at, read) VALUES (?, ?, ?, ?, ?, 0)'
    ).run(
      `NF-${nextSeq(db, 'next_notif_seq')}`,
      booking.mentor_id,
      'cancellation',
      `${learner.name} cancelled "${title}" (${booking.id}). Slot released.`,
      nowIso
    );

    db.exec('COMMIT;');
    const msg = isFullRefund
      ? `Booking ${booking.id} cancelled (>=2h notice). Full refund of ${refundAmount} credit(s) issued and slot released.`
      : `Booking ${booking.id} cancelled (<2h notice). ${refundAmount} credit(s) refunded (50% rounded down) and ${reserveAmount} credit(s) added to Cancellation Reserve.`;
    return { ok: true, status: 200, message: msg, data: { refundAmount, reserveAmount } };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function completeSessionInDb(db, { bookingId, mentorId }, nowMs = Date.now()) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
    if (!booking) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 404, error: 'Booking record not found.' };
    }
    if (booking.mentor_id !== mentorId) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 403, error: 'Only the assigned mentor can mark this session as completed.' };
    }
    if (booking.status === 'completed') {
      db.exec('ROLLBACK;');
      return { ok: false, status: 409, error: 'This session has already been completed. Duplicate completion is blocked.' };
    }
    if (booking.status !== 'booked' || booking.escrow_status !== 'held') {
      db.exec('ROLLBACK;');
      return { ok: false, status: 400, error: `Cannot complete a session with status "${booking.status}".` };
    }

    const nowIso = new Date(nowMs).toISOString();
    const mentor = db.prepare('SELECT * FROM users WHERE id = ?').get(mentorId);
    const learner = db.prepare('SELECT * FROM users WHERE id = ?').get(booking.learner_id);
    const offer = db.prepare('SELECT title FROM offers WHERE id = ?').get(booking.offer_id);
    const title = offer ? offer.title : booking.offer_id;

    const newBalance = mentor.balance + booking.credit_cost;
    const newTotalEarned = mentor.total_earned + booking.credit_cost;

    db.prepare(`
      UPDATE bookings
      SET status = 'completed', escrow_status = 'released', completed_at = ?
      WHERE id = ?
    `).run(nowIso, bookingId);

    db.prepare('UPDATE users SET balance = ?, total_earned = ? WHERE id = ?').run(
      newBalance,
      newTotalEarned,
      mentorId
    );

    db.prepare(`
      INSERT INTO transactions (id, member_id, type, amount, balance_after, booking_id, offer_id, counterparty_id, description, created_at)
      VALUES (?, ?, 'MENTOR_PAYOUT', ?, ?, ?, ?, ?, ?, ?)
    `).run(
      `TX-${nextSeq(db, 'next_tx_seq')}`,
      mentorId,
      booking.credit_cost,
      newBalance,
      booking.id,
      booking.offer_id,
      booking.learner_id,
      `Escrow released for completing "${title}" with ${learner?.name || 'learner'}`,
      nowIso
    );

    db.prepare(
      'INSERT INTO notifications (id, member_id, type, message, created_at, read) VALUES (?, ?, ?, ?, ?, 0)'
    ).run(
      `NF-${nextSeq(db, 'next_notif_seq')}`,
      booking.learner_id,
      'completion',
      `${mentor.name} marked "${title}" (${booking.id}) as completed. You can now rate the session!`,
      nowIso
    );

    evaluateAchievementsForUser(db, mentorId, nowIso);
    evaluateAchievementsForUser(db, booking.learner_id, nowIso);

    db.exec('COMMIT;');
    return {
      ok: true,
      status: 200,
      message: `Session ${booking.id} marked completed! ${booking.credit_cost} credit(s) released from escrow to ${mentor.name}.`,
    };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function rateSessionInDb(db, { bookingId, learnerId, score, comment = '' }, nowMs = Date.now()) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
    if (!booking) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 404, error: 'Booking record not found.' };
    }
    if (booking.learner_id !== learnerId) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 403, error: 'Only the learner who attended the session can rate it.' };
    }
    if (booking.status !== 'completed') {
      db.exec('ROLLBACK;');
      return { ok: false, status: 400, error: 'Ratings are only allowed after session completion.' };
    }

    const existing = db.prepare('SELECT id FROM ratings WHERE booking_id = ?').get(bookingId);
    if (existing) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 409, error: 'You have already rated this session. Only one rating per completed session is allowed.' };
    }

    const numericScore = Number(score);
    if (!Number.isInteger(numericScore) || numericScore < 1 || numericScore > 5) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 400, error: 'Rating must be a whole number between 1 and 5 stars.' };
    }

    const nowIso = new Date(nowMs).toISOString();
    const ratingId = `RT-${nextSeq(db, 'next_rating_seq')}`;
    const learner = db.prepare('SELECT name FROM users WHERE id = ?').get(learnerId);
    const offer = db.prepare('SELECT title FROM offers WHERE id = ?').get(booking.offer_id);

    db.prepare(`
      INSERT INTO ratings (id, booking_id, offer_id, mentor_id, learner_id, score, comment, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      ratingId,
      bookingId,
      booking.offer_id,
      booking.mentor_id,
      learnerId,
      numericScore,
      String(comment || '').trim().slice(0, 200),
      nowIso
    );

    db.prepare(
      'INSERT INTO notifications (id, member_id, type, message, created_at, read) VALUES (?, ?, ?, ?, ?, 0)'
    ).run(
      `NF-${nextSeq(db, 'next_notif_seq')}`,
      booking.mentor_id,
      'rating',
      `${learner?.name || 'A learner'} rated "${offer?.title || 'your session'}" ${numericScore}/5 stars.`,
      nowIso
    );

    evaluateAchievementsForUser(db, booking.mentor_id, nowIso);

    db.exec('COMMIT;');
    return {
      ok: true,
      status: 201,
      message: `Thank you! Rated ${numericScore}/5 stars for "${offer?.title || booking.id}".`,
    };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function createOfferInDb(
  db,
  { mentorId, title, category, level, durationMinutes, creditCost, description, slotStartTimes },
  nowMs = Date.now()
) {
  const cleanTitle = (title || '').trim();
  const cleanDesc = (description || '').trim();
  const duration = Number(durationMinutes);
  const cost = Number(creditCost);

  if (cleanTitle.length < 3 || cleanTitle.length > 80) {
    return { ok: false, status: 400, error: 'Skill title must be between 3 and 80 characters.' };
  }
  if (!CATEGORIES.includes(category)) {
    return { ok: false, status: 400, error: 'Please choose a valid skill category.' };
  }
  if (!LEVELS.includes(level)) {
    return { ok: false, status: 400, error: 'Please choose a valid difficulty level.' };
  }
  if (!Number.isInteger(duration) || duration < 15 || duration > 180) {
    return { ok: false, status: 400, error: 'Duration must be a whole number between 15 and 180 minutes.' };
  }
  if (!Number.isInteger(cost) || cost < 1 || cost > 10) {
    return { ok: false, status: 400, error: 'Credit cost must be a whole number between 1 and 10 credits.' };
  }
  if (cleanDesc.length < 10 || cleanDesc.length > 300) {
    return { ok: false, status: 400, error: 'Description must be between 10 and 300 characters.' };
  }

  if (!Array.isArray(slotStartTimes) || slotStartTimes.length === 0) {
    return { ok: false, status: 400, error: 'Add at least one available time slot within the next 7 days.' };
  }

  const parsedTimes = [];
  for (const raw of slotStartTimes) {
    const ms = new Date(raw).getTime();
    if (Number.isNaN(ms)) return { ok: false, status: 400, error: 'One of the provided slot dates is invalid.' };
    if (ms <= nowMs) return { ok: false, status: 400, error: 'All offered time slots must be in the future.' };
    if (ms > nowMs + SEVEN_DAYS_MS) {
      return { ok: false, status: 400, error: 'All offered time slots must be within the next 7 days.' };
    }
    parsedTimes.push(ms);
  }
  parsedTimes.sort((a, b) => a - b);
  for (let i = 1; i < parsedTimes.length; i++) {
    if (
      intervalsOverlap(
        parsedTimes[i - 1],
        parsedTimes[i - 1] + duration * 60000,
        parsedTimes[i],
        parsedTimes[i] + duration * 60000
      )
    ) {
      return { ok: false, status: 400, error: 'Two time slots on this offer overlap with each other.' };
    }
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    const mentor = db.prepare('SELECT id FROM users WHERE id = ?').get(mentorId);
    if (!mentor) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 404, error: 'Mentor account not found.' };
    }

    const dup = db
      .prepare('SELECT title FROM offers WHERE mentor_id = ? AND LOWER(title) = LOWER(?)')
      .get(mentorId, cleanTitle);
    if (dup) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 409, error: `You already have an active offer titled "${dup.title}".` };
    }

    const nowIso = new Date(nowMs).toISOString();
    const offerId = `OF-${nextSeq(db, 'next_offer_seq')}`;

    db.prepare(`
      INSERT INTO offers (id, mentor_id, title, category, level, duration_minutes, credit_cost, description, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(offerId, mentorId, cleanTitle, category, level, duration, cost, cleanDesc, nowIso);

    const insertSlot = db.prepare(`
      INSERT INTO slots (id, offer_id, start_time, end_time, is_booked, booked_by_booking_id)
      VALUES (?, ?, ?, ?, 0, NULL)
    `);
    for (const startMs of parsedTimes) {
      insertSlot.run(
        `SL-${nextSeq(db, 'next_slot_seq')}`,
        offerId,
        new Date(startMs).toISOString(),
        new Date(startMs + duration * 60000).toISOString()
      );
    }

    evaluateAchievementsForUser(db, mentorId, nowIso);

    db.exec('COMMIT;');
    return {
      ok: true,
      status: 201,
      message: `Skill offer "${cleanTitle}" published to database with ${parsedTimes.length} slot(s)!`,
      data: { offerId },
    };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function addSlotToOfferInDb(db, { offerId, mentorId, startTime }, nowMs = Date.now()) {
  const startMs = new Date(startTime).getTime();
  if (Number.isNaN(startMs) || startMs <= nowMs) {
    return { ok: false, status: 400, error: 'Slot must be in the future.' };
  }
  if (startMs > nowMs + SEVEN_DAYS_MS) {
    return { ok: false, status: 400, error: 'Slot must be within the next 7 days.' };
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    const offer = db.prepare('SELECT * FROM offers WHERE id = ?').get(offerId);
    if (!offer) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 404, error: 'Skill offer not found.' };
    }
    if (offer.mentor_id !== mentorId) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 403, error: 'You can only add slots to your own skill offers.' };
    }

    const endMs = startMs + offer.duration_minutes * 60000;
    const existingSlots = db.prepare('SELECT start_time, end_time FROM slots WHERE offer_id = ?').all(offerId);
    const overlap = existingSlots.find((s) =>
      intervalsOverlap(
        startMs,
        endMs,
        new Date(s.start_time).getTime(),
        new Date(s.end_time).getTime()
      )
    );
    if (overlap) {
      db.exec('ROLLBACK;');
      return { ok: false, status: 409, error: 'This slot overlaps with an existing slot on the same skill offer.' };
    }

    const slotId = `SL-${nextSeq(db, 'next_slot_seq')}`;
    db.prepare(`
      INSERT INTO slots (id, offer_id, start_time, end_time, is_booked, booked_by_booking_id)
      VALUES (?, ?, ?, ?, 0, NULL)
    `).run(slotId, offerId, new Date(startMs).toISOString(), new Date(endMs).toISOString());

    db.exec('COMMIT;');
    return {
      ok: true,
      status: 201,
      message: `Added new time slot to "${offer.title}".`,
      data: { slotId },
    };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function markNotificationsReadInDb(db, userId) {
  db.prepare('UPDATE notifications SET read = 1 WHERE member_id = ?').run(userId);
  return { ok: true, status: 200, message: 'Notifications marked as read.' };
}

export function resetDemoInDb(db, nowMs = Date.now()) {
  seedDatabase(db, nowMs);
  return {
    ok: true,
    status: 200,
    message: 'Demo database reset! All 4 demo members restored to 10 credits each.',
  };
}
