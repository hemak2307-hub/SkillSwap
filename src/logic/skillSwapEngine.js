import { CATEGORIES, LEVELS } from './seedData.js';

export const MAX_ACTIVE_BOOKINGS = 3;
export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
export const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

function cloneState(state) {
  return structuredClone(state);
}

function fail(error) {
  return { ok: false, error };
}

function succeed(state, message, data = {}) {
  return { ok: true, state, message, data };
}

export function intervalsOverlap(aStartMs, aEndMs, bStartMs, bEndMs) {
  return aStartMs < bEndMs && bStartMs < aEndMs;
}

export function getMemberById(state, memberId) {
  return state.members.find((m) => m.id === memberId) || null;
}

export function getOfferById(state, offerId) {
  return state.offers.find((o) => o.id === offerId) || null;
}

export function getOfferRatingStats(state, offerId) {
  const offerRatings = state.ratings.filter((r) => r.offerId === offerId);
  if (offerRatings.length === 0) {
    return { average: 0, count: 0 };
  }
  const sum = offerRatings.reduce((acc, r) => acc + r.score, 0);
  return {
    average: Number((sum / offerRatings.length).toFixed(2)),
    count: offerRatings.length,
  };
}

export function getAvailableSlotsForOffer(state, offerId, nowMs = Date.now()) {
  const maxMs = nowMs + SEVEN_DAYS_MS;
  return state.slots
    .filter((slot) => {
      if (slot.offerId !== offerId || slot.isBooked) return false;
      const startMs = new Date(slot.startTime).getTime();
      return startMs > nowMs && startMs <= maxMs;
    })
    .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
}

export function getActiveBookingsCount(state, learnerId) {
  return state.bookings.filter(
    (b) => b.learnerId === learnerId && b.status === 'booked'
  ).length;
}

export function getMemberEscrowHeld(state, memberId) {
  return state.bookings
    .filter((b) => b.learnerId === memberId && b.status === 'booked' && b.escrowStatus === 'held')
    .reduce((sum, b) => sum + b.creditCost, 0);
}

export function getTotalEscrowHeld(state) {
  return state.bookings
    .filter((b) => b.status === 'booked' && b.escrowStatus === 'held')
    .reduce((sum, b) => sum + b.creditCost, 0);
}

export function getCreditAudit(state) {
  const memberBalances = state.members.reduce((sum, m) => sum + m.balance, 0);
  const escrowTotal = getTotalEscrowHeld(state);
  const reserveTotal = state.cancellationReserve;
  const expectedTotal = state.members.reduce((sum, m) => sum + m.initialCredits, 0);
  const actualTotal = memberBalances + escrowTotal + reserveTotal;
  return {
    memberBalances,
    escrowTotal,
    reserveTotal,
    expectedTotal,
    actualTotal,
    isBalanced: actualTotal === expectedTotal,
  };
}

export function getActiveMember(state) {
  return getMemberById(state, state.activeMemberId) || state.members[0];
}

export function switchMember(state, memberId) {
  const member = getMemberById(state, memberId);
  if (!member) return fail('Selected member does not exist.');
  const next = cloneState(state);
  next.activeMemberId = memberId;
  return succeed(next, `Switched active member to ${member.name}.`);
}

export function markNotificationsRead(state, memberId) {
  const next = cloneState(state);
  next.notifications.forEach((n) => {
    if (n.memberId === memberId) n.read = true;
  });
  return succeed(next, 'Notifications marked as read.');
}

function pushNotification(next, memberId, type, message, nowIso) {
  next.notifications.unshift({
    id: `NF-${next.nextNotifSeq++}`,
    memberId,
    type,
    message,
    createdAt: nowIso,
    read: false,
  });
}

function pushTransaction(next, {
  memberId,
  type,
  amount,
  balanceAfter,
  bookingId,
  offerId,
  counterpartyId,
  description,
  createdAt,
}) {
  next.transactions.unshift({
    id: `TX-${next.nextTxSeq++}`,
    memberId,
    type,
    amount,
    balanceAfter,
    bookingId: bookingId || null,
    offerId: offerId || null,
    counterpartyId: counterpartyId || null,
    description,
    createdAt,
  });
}

export function bookSession(state, { learnerId, offerId, slotId }, nowMs = Date.now()) {
  const learner = getMemberById(state, learnerId);
  if (!learner) return fail('Learner account not found.');

  const offer = getOfferById(state, offerId);
  if (!offer) return fail('Skill offer not found.');

  const mentor = getMemberById(state, offer.mentorId);
  if (!mentor) return fail('Mentor account not found.');

  if (offer.mentorId === learnerId) {
    return fail('Self-booking is not allowed. You cannot book your own skill offer.');
  }

  const slot = state.slots.find((s) => s.id === slotId && s.offerId === offerId);
  if (!slot) {
    return fail('Selected time slot does not belong to this skill offer.');
  }

  if (slot.isBooked || slot.bookedByBookingId) {
    return fail('This time slot is already booked. Please select another slot.');
  }

  const slotStartMs = new Date(slot.startTime).getTime();
  const slotEndMs = new Date(slot.endTime).getTime();

  if (Number.isNaN(slotStartMs) || slotStartMs <= nowMs) {
    return fail('Cannot book a time slot in the past.');
  }

  if (slotStartMs > nowMs + SEVEN_DAYS_MS) {
    return fail('Bookings are only allowed within the next 7 days.');
  }

  const activeCount = getActiveBookingsCount(state, learnerId);
  if (activeCount >= MAX_ACTIVE_BOOKINGS) {
    return fail(`Maximum ${MAX_ACTIVE_BOOKINGS} active bookings allowed per learner.`);
  }

  if (learner.balance < offer.creditCost) {
    return fail(
      `Insufficient credits. "${offer.title}" costs ${offer.creditCost} credit(s), but ${learner.name} has ${learner.balance}.`
    );
  }

  const learnerOverlap = state.bookings.find((b) => {
    if (b.status !== 'booked') return false;
    if (b.learnerId !== learnerId && b.mentorId !== learnerId) return false;
    return intervalsOverlap(
      slotStartMs,
      slotEndMs,
      new Date(b.startTime).getTime(),
      new Date(b.endTime).getTime()
    );
  });

  if (learnerOverlap) {
    return fail(
      `Overlapping session detected with booking ${learnerOverlap.id}. Choose a different time slot.`
    );
  }

  const mentorOverlap = state.bookings.find((b) => {
    if (b.status !== 'booked') return false;
    if (b.mentorId !== mentor.id && b.learnerId !== mentor.id) return false;
    return intervalsOverlap(
      slotStartMs,
      slotEndMs,
      new Date(b.startTime).getTime(),
      new Date(b.endTime).getTime()
    );
  });

  if (mentorOverlap) {
    return fail(
      `Mentor ${mentor.name} already has an overlapping session (${mentorOverlap.id}) at this time.`
    );
  }

  const next = cloneState(state);
  const nowIso = new Date(nowMs).toISOString();
  const bookingId = `BK-${next.nextBookingSeq++}`;

  const nextLearner = next.members.find((m) => m.id === learnerId);
  const nextSlot = next.slots.find((s) => s.id === slotId);

  nextLearner.balance -= offer.creditCost;
  nextLearner.totalSpent += offer.creditCost;

  nextSlot.isBooked = true;
  nextSlot.bookedByBookingId = bookingId;

  const newBooking = {
    id: bookingId,
    offerId: offer.id,
    slotId: slot.id,
    learnerId: learner.id,
    mentorId: mentor.id,
    creditCost: offer.creditCost,
    startTime: slot.startTime,
    endTime: slot.endTime,
    status: 'booked',
    escrowStatus: 'held',
    escrowAmount: offer.creditCost,
    refundAmount: 0,
    reserveAmount: 0,
    bookedAt: nowIso,
    completedAt: null,
    cancelledAt: null,
  };

  next.bookings.unshift(newBooking);

  pushTransaction(next, {
    memberId: learner.id,
    type: 'BOOKING_ESCROW',
    amount: -offer.creditCost,
    balanceAfter: nextLearner.balance,
    bookingId,
    offerId: offer.id,
    counterpartyId: mentor.id,
    description: `Booked "${offer.title}" (${offer.creditCost} cr held in escrow)`,
    createdAt: nowIso,
  });

  pushNotification(
    next,
    mentor.id,
    'booking',
    `${learner.name} booked your "${offer.title}" session (${bookingId}).`,
    nowIso
  );
  pushNotification(
    next,
    learner.id,
    'booking',
    `Confirmed ${bookingId}: "${offer.title}" with ${mentor.name}. ${offer.creditCost} credit(s) held in escrow.`,
    nowIso
  );

  return succeed(
    next,
    `Session booked! Booking ID: ${bookingId}. ${offer.creditCost} credit(s) moved to escrow.`,
    { booking: newBooking }
  );
}

export function getCancellationPreview(booking, nowMs = Date.now()) {
  const startMs = new Date(booking.startTime).getTime();
  const msUntilStart = startMs - nowMs;
  const isFullRefund = msUntilStart >= TWO_HOURS_MS;
  const refundAmount = isFullRefund
    ? booking.creditCost
    : Math.floor(booking.creditCost * 0.5);
  const reserveAmount = booking.creditCost - refundAmount;
  return {
    isFullRefund,
    refundAmount,
    reserveAmount,
    hoursUntilStart: msUntilStart / (60 * 60 * 1000),
  };
}

export function cancelBooking(state, { bookingId, actorId }, nowMs = Date.now()) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) return fail('Booking record not found.');

  if (booking.learnerId !== actorId) {
    return fail('Only the learner who booked this session can cancel it.');
  }

  if (booking.status !== 'booked') {
    return fail(`Cannot cancel a session that is already ${booking.status}.`);
  }

  const offer = getOfferById(state, booking.offerId);
  const { isFullRefund, refundAmount, reserveAmount } = getCancellationPreview(booking, nowMs);

  const next = cloneState(state);
  const nowIso = new Date(nowMs).toISOString();

  const nextBooking = next.bookings.find((b) => b.id === bookingId);
  const nextLearner = next.members.find((m) => m.id === booking.learnerId);
  const nextSlot = next.slots.find((s) => s.id === booking.slotId);

  nextBooking.status = 'cancelled';
  nextBooking.escrowStatus = isFullRefund ? 'refunded_full' : 'refunded_partial';
  nextBooking.refundAmount = refundAmount;
  nextBooking.reserveAmount = reserveAmount;
  nextBooking.cancelledAt = nowIso;

  nextLearner.balance += refundAmount;
  nextLearner.totalSpent -= refundAmount;
  next.cancellationReserve += reserveAmount;

  if (nextSlot) {
    nextSlot.isBooked = false;
    nextSlot.bookedByBookingId = null;
  }

  const title = offer ? offer.title : booking.offerId;

  if (refundAmount > 0) {
    pushTransaction(next, {
      memberId: nextLearner.id,
      type: 'REFUND',
      amount: refundAmount,
      balanceAfter: nextLearner.balance,
      bookingId: booking.id,
      offerId: booking.offerId,
      counterpartyId: booking.mentorId,
      description: `${isFullRefund ? '100% (>=2h)' : '50% (<2h)'} cancellation refund for "${title}"`,
      createdAt: nowIso,
    });
  }

  if (reserveAmount > 0) {
    pushTransaction(next, {
      memberId: nextLearner.id,
      type: 'CANCELLATION_RESERVE',
      amount: 0,
      balanceAfter: nextLearner.balance,
      bookingId: booking.id,
      offerId: booking.offerId,
      counterpartyId: null,
      description: `Late cancellation fee (${reserveAmount} cr) transferred from escrow to Cancellation Reserve for "${title}"`,
      createdAt: nowIso,
    });
  }

  pushNotification(
    next,
    booking.mentorId,
    'cancellation',
    `${nextLearner.name} cancelled "${title}" (${booking.id}). Slot released.`,
    nowIso
  );

  const msg = isFullRefund
    ? `Booking ${booking.id} cancelled (>=2h notice). Full refund of ${refundAmount} credit(s) issued and slot released.`
    : `Booking ${booking.id} cancelled (<2h notice). ${refundAmount} credit(s) refunded (50% rounded down) and ${reserveAmount} credit(s) added to Cancellation Reserve.`;

  return succeed(next, msg, { refundAmount, reserveAmount });
}

export function completeSession(state, { bookingId, mentorId }, nowMs = Date.now()) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) return fail('Booking record not found.');

  if (booking.mentorId !== mentorId) {
    return fail('Only the assigned mentor can mark this session as completed.');
  }

  if (booking.status === 'completed') {
    return fail('This session has already been completed. Duplicate completion is blocked.');
  }

  if (booking.status !== 'booked' || booking.escrowStatus !== 'held') {
    return fail(`Cannot complete a session with status "${booking.status}".`);
  }

  const next = cloneState(state);
  const nowIso = new Date(nowMs).toISOString();

  const nextBooking = next.bookings.find((b) => b.id === bookingId);
  const nextMentor = next.members.find((m) => m.id === mentorId);
  const nextLearner = next.members.find((m) => m.id === booking.learnerId);
  const offer = getOfferById(next, booking.offerId);
  const title = offer ? offer.title : booking.offerId;

  nextBooking.status = 'completed';
  nextBooking.escrowStatus = 'released';
  nextBooking.completedAt = nowIso;

  nextMentor.balance += booking.creditCost;
  nextMentor.totalEarned += booking.creditCost;

  pushTransaction(next, {
    memberId: mentorId,
    type: 'MENTOR_PAYOUT',
    amount: booking.creditCost,
    balanceAfter: nextMentor.balance,
    bookingId: booking.id,
    offerId: booking.offerId,
    counterpartyId: booking.learnerId,
    description: `Escrow released for completing "${title}" with ${nextLearner?.name || 'learner'}`,
    createdAt: nowIso,
  });

  pushNotification(
    next,
    booking.learnerId,
    'completion',
    `${nextMentor.name} marked "${title}" (${booking.id}) as completed. You can now rate the session!`,
    nowIso
  );

  return succeed(
    next,
    `Session ${booking.id} marked completed! ${booking.creditCost} credit(s) released from escrow to ${nextMentor.name}.`
  );
}

export function rateSession(state, { bookingId, learnerId, score, comment = '' }, nowMs = Date.now()) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) return fail('Booking record not found.');

  if (booking.learnerId !== learnerId) {
    return fail('Only the learner who attended the session can rate it.');
  }

  if (booking.status !== 'completed') {
    return fail('Ratings are only allowed after session completion.');
  }

  const existing = state.ratings.find((r) => r.bookingId === bookingId);
  if (existing) {
    return fail('You have already rated this session. Only one rating per completed session is allowed.');
  }

  const numericScore = Number(score);
  if (!Number.isInteger(numericScore) || numericScore < 1 || numericScore > 5) {
    return fail('Rating must be a whole number between 1 and 5 stars.');
  }

  const next = cloneState(state);
  const nowIso = new Date(nowMs).toISOString();
  const learner = getMemberById(next, learnerId);
  const offer = getOfferById(next, booking.offerId);

  const rating = {
    id: `RT-${next.ratings.length + 1}`,
    bookingId,
    offerId: booking.offerId,
    mentorId: booking.mentorId,
    learnerId,
    score: numericScore,
    comment: comment.trim().slice(0, 200),
    createdAt: nowIso,
  };

  next.ratings.unshift(rating);

  pushNotification(
    next,
    booking.mentorId,
    'rating',
    `${learner?.name || 'A learner'} rated "${offer?.title || 'your session'}" ${numericScore}/5 stars.`,
    nowIso
  );

  return succeed(next, `Thank you! Rated ${numericScore}/5 stars for "${offer?.title || booking.id}".`, { rating });
}

export function createSkillOffer(
  state,
  { mentorId, title, category, level, durationMinutes, creditCost, description, slotStartTimes },
  nowMs = Date.now()
) {
  const mentor = getMemberById(state, mentorId);
  if (!mentor) return fail('Mentor account not found.');

  const cleanTitle = (title || '').trim();
  const cleanDesc = (description || '').trim();
  const duration = Number(durationMinutes);
  const cost = Number(creditCost);

  if (cleanTitle.length < 3 || cleanTitle.length > 80) {
    return fail('Skill title must be between 3 and 80 characters.');
  }
  if (!CATEGORIES.includes(category)) {
    return fail('Please choose a valid skill category.');
  }
  if (!LEVELS.includes(level)) {
    return fail('Please choose a valid difficulty level.');
  }
  if (!Number.isInteger(duration) || duration < 15 || duration > 180) {
    return fail('Duration must be a whole number between 15 and 180 minutes.');
  }
  if (!Number.isInteger(cost) || cost < 1 || cost > 10) {
    return fail('Credit cost must be a whole number between 1 and 10 credits.');
  }
  if (cleanDesc.length < 10 || cleanDesc.length > 300) {
    return fail('Description must be between 10 and 300 characters.');
  }

  const duplicateTitle = state.offers.find(
    (o) => o.mentorId === mentorId && o.title.toLowerCase() === cleanTitle.toLowerCase()
  );
  if (duplicateTitle) {
    return fail(`You already have an active offer titled "${duplicateTitle.title}".`);
  }

  if (!Array.isArray(slotStartTimes) || slotStartTimes.length === 0) {
    return fail('Add at least one available time slot within the next 7 days.');
  }

  const parsedTimes = [];
  for (const raw of slotStartTimes) {
    const ms = new Date(raw).getTime();
    if (Number.isNaN(ms)) {
      return fail('One of the provided slot dates is invalid.');
    }
    if (ms <= nowMs) {
      return fail('All offered time slots must be in the future.');
    }
    if (ms > nowMs + SEVEN_DAYS_MS) {
      return fail('All offered time slots must be within the next 7 days.');
    }
    parsedTimes.push(ms);
  }

  parsedTimes.sort((a, b) => a - b);
  for (let i = 1; i < parsedTimes.length; i++) {
    if (intervalsOverlap(parsedTimes[i - 1], parsedTimes[i - 1] + duration * 60000, parsedTimes[i], parsedTimes[i] + duration * 60000)) {
      return fail('Two time slots on this offer overlap with each other.');
    }
  }

  const next = cloneState(state);
  const nowIso = new Date(nowMs).toISOString();
  const offerId = `OF-${next.nextOfferSeq++}`;

  const newOffer = {
    id: offerId,
    mentorId,
    title: cleanTitle,
    category,
    level,
    durationMinutes: duration,
    creditCost: cost,
    description: cleanDesc,
    createdAt: nowIso,
  };

  next.offers.unshift(newOffer);

  parsedTimes.forEach((startMs) => {
    next.slots.push({
      id: `SL-${next.nextSlotSeq++}`,
      offerId,
      startTime: new Date(startMs).toISOString(),
      endTime: new Date(startMs + duration * 60000).toISOString(),
      isBooked: false,
      bookedByBookingId: null,
    });
  });

  return succeed(next, `Skill offer "${cleanTitle}" published with ${parsedTimes.length} slot(s)!`, {
    offer: newOffer,
  });
}

export function addSlotToOffer(state, { offerId, mentorId, startTime }, nowMs = Date.now()) {
  const offer = getOfferById(state, offerId);
  if (!offer) return fail('Skill offer not found.');
  if (offer.mentorId !== mentorId) return fail('You can only add slots to your own skill offers.');

  const startMs = new Date(startTime).getTime();
  if (Number.isNaN(startMs) || startMs <= nowMs) {
    return fail('Slot must be in the future.');
  }
  if (startMs > nowMs + SEVEN_DAYS_MS) {
    return fail('Slot must be within the next 7 days.');
  }

  const endMs = startMs + offer.durationMinutes * 60000;
  const existingOverlap = state.slots.find(
    (s) =>
      s.offerId === offerId &&
      intervalsOverlap(
        startMs,
        endMs,
        new Date(s.startTime).getTime(),
        new Date(s.endTime).getTime()
      )
  );
  if (existingOverlap) {
    return fail('This slot overlaps with an existing slot on the same skill offer.');
  }

  const next = cloneState(state);
  const slot = {
    id: `SL-${next.nextSlotSeq++}`,
    offerId,
    startTime: new Date(startMs).toISOString(),
    endTime: new Date(endMs).toISOString(),
    isBooked: false,
    bookedByBookingId: null,
  };
  next.slots.push(slot);

  return succeed(next, `Added new time slot to "${offer.title}".`, { slot });
}

export function getMentorLeaderboard(state) {
  return state.members
    .map((member) => {
      const completedTaught = state.bookings.filter(
        (b) => b.mentorId === member.id && b.status === 'completed'
      );
      const mentorRatings = state.ratings.filter((r) => r.mentorId === member.id);
      const avgRating =
        mentorRatings.length > 0
          ? Number(
              (
                mentorRatings.reduce((acc, r) => acc + r.score, 0) / mentorRatings.length
              ).toFixed(2)
            )
          : 0;
      const creditsEarned = completedTaught.reduce((sum, b) => sum + b.creditCost, 0);
      const activeOffers = state.offers.filter((o) => o.mentorId === member.id).length;

      return {
        memberId: member.id,
        name: member.name,
        tagline: member.tagline,
        completedCount: completedTaught.length,
        creditsEarned,
        avgRating,
        ratingCount: mentorRatings.length,
        activeOffers,
      };
    })
    .sort((a, b) => {
      if (b.completedCount !== a.completedCount) return b.completedCount - a.completedCount;
      if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
      return b.creditsEarned - a.creditsEarned;
    });
}

export function getSmartRecommendations(state, memberId, nowMs = Date.now()) {
  const memberBookings = state.bookings.filter(
    (b) => b.learnerId === memberId && b.status !== 'cancelled'
  );
  const bookedOfferIds = new Set(memberBookings.map((b) => b.offerId));
  const preferredCategories = new Map();

  memberBookings.forEach((b) => {
    const offer = getOfferById(state, b.offerId);
    if (offer) {
      preferredCategories.set(
        offer.category,
        (preferredCategories.get(offer.category) || 0) + 1
      );
    }
  });

  const candidates = state.offers
    .filter((offer) => {
      if (offer.mentorId === memberId) return false;
      if (bookedOfferIds.has(offer.id)) return false;
      return getAvailableSlotsForOffer(state, offer.id, nowMs).length > 0;
    })
    .map((offer) => {
      const ratingStats = getOfferRatingStats(state, offer.id);
      const catHits = preferredCategories.get(offer.category) || 0;
      let reason = 'Top-rated peer session available';
      let score = ratingStats.average * 2;

      if (catHits > 0) {
        reason = `Matches your interest in ${offer.category}`;
        score += 10 + catHits * 2;
      } else if (offer.creditCost === 1) {
        reason = 'Great 1-credit value to learn next';
        score += 3;
      }

      return {
        offer,
        ratingStats,
        availableSlots: getAvailableSlotsForOffer(state, offer.id, nowMs).length,
        reason,
        score,
      };
    })
    .sort((a, b) => b.score - a.score);

  return candidates.slice(0, 3);
}

export function transactionsToCsv(state, transactions) {
  const headers = [
    'Transaction ID',
    'Date Time',
    'Member',
    'Type',
    'Amount (Credits)',
    'Balance After',
    'Booking ID',
    'Counterparty',
    'Description',
  ];

  const escape = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = transactions.map((tx) => {
    const member = getMemberById(state, tx.memberId);
    const counterparty = tx.counterpartyId ? getMemberById(state, tx.counterpartyId)?.name : 'Platform';
    return [
      tx.id,
      tx.createdAt,
      member?.name || tx.memberId,
      tx.type,
      tx.amount,
      tx.balanceAfter,
      tx.bookingId || '',
      counterparty || '',
      tx.description,
    ]
      .map(escape)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}
