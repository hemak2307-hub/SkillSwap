import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState } from '../src/logic/seedData.js';
import {
  addSlotToOffer,
  bookSession,
  cancelBooking,
  completeSession,
  createSkillOffer,
  getAvailableSlotsForOffer,
  getCreditAudit,
  getMentorLeaderboard,
  getOfferRatingStats,
  getSmartRecommendations,
  rateSession,
  switchMember,
  transactionsToCsv,
} from '../src/logic/skillSwapEngine.js';

const BASE_NOW = new Date('2026-12-14T10:00:00.000Z').getTime();

test('Initial seed state has 4 members with 10 credits each, 12 offers, and balanced 40-credit audit', () => {
  const state = createInitialState(BASE_NOW);
  assert.equal(state.members.length, 4);
  state.members.forEach((m) => {
    assert.equal(m.balance, 10);
  });
  assert.equal(state.offers.length, 12);
  const audit = getCreditAudit(state);
  assert.equal(audit.isBalanced, true);
  assert.equal(audit.actualTotal, 40);
  assert.equal(audit.escrowTotal, 0);
  assert.equal(audit.reserveTotal, 0);
});

test('Booking deducts credits into escrow, generates unique ID, and enforces validations', () => {
  let state = createInitialState(BASE_NOW);

  // Self-booking blocked (Raj owns OF-1)
  const rajSlot = getAvailableSlotsForOffer(state, 'OF-1', BASE_NOW)[0];
  const selfRes = bookSession(state, { learnerId: 'raj', offerId: 'OF-1', slotId: rajSlot.id }, BASE_NOW);
  assert.equal(selfRes.ok, false);
  assert.match(selfRes.error, /Self-booking/);

  // Valid booking by Raj on Priya's OF-4 (2 credits)
  const priyaSlots = getAvailableSlotsForOffer(state, 'OF-4', BASE_NOW);
  const res1 = bookSession(state, { learnerId: 'raj', offerId: 'OF-4', slotId: priyaSlots[0].id }, BASE_NOW);
  assert.equal(res1.ok, true);
  state = res1.state;
  assert.equal(res1.data.booking.id, 'BK-1005');
  assert.equal(state.members.find((m) => m.id === 'raj').balance, 8);
  assert.equal(getCreditAudit(state).escrowTotal, 2);
  assert.equal(getCreditAudit(state).isBalanced, true);

  // Double-booking same slot blocked
  const dupSlotRes = bookSession(state, { learnerId: 'arun', offerId: 'OF-4', slotId: priyaSlots[0].id }, BASE_NOW);
  assert.equal(dupSlotRes.ok, false);
  assert.match(dupSlotRes.error, /already booked/);

  // Past slot blocked
  const pastTime = BASE_NOW + 10 * 60 * 60 * 1000;
  const pastBookingRes = bookSession(state, { learnerId: 'arun', offerId: 'OF-4', slotId: priyaSlots[0].id }, pastTime);
  assert.equal(pastBookingRes.ok, false);
});

test('Booking enforces max 3 active bookings per learner and overlapping session check', () => {
  let state = createInitialState(BASE_NOW);

  // Book 3 non-overlapping sessions for Raj (OF-5: 1 cr, OF-6: 1 cr, OF-7: 2 cr)
  const s1 = getAvailableSlotsForOffer(state, 'OF-5', BASE_NOW)[1]; // day+1 14:00
  const s2 = getAvailableSlotsForOffer(state, 'OF-6', BASE_NOW)[2]; // day+3
  const s3 = getAvailableSlotsForOffer(state, 'OF-7', BASE_NOW)[3]; // day+4

  let r = bookSession(state, { learnerId: 'raj', offerId: 'OF-5', slotId: s1.id }, BASE_NOW);
  assert.equal(r.ok, true);
  state = r.state;

  r = bookSession(state, { learnerId: 'raj', offerId: 'OF-6', slotId: s2.id }, BASE_NOW);
  assert.equal(r.ok, true);
  state = r.state;

  r = bookSession(state, { learnerId: 'raj', offerId: 'OF-7', slotId: s3.id }, BASE_NOW);
  assert.equal(r.ok, true);
  state = r.state;

  // 4th active booking blocked
  const s4 = getAvailableSlotsForOffer(state, 'OF-12', BASE_NOW)[1];
  const r4 = bookSession(state, { learnerId: 'raj', offerId: 'OF-12', slotId: s4.id }, BASE_NOW);
  assert.equal(r4.ok, false);
  assert.match(r4.error, /Maximum 3 active bookings/);

  // Overlap test for Priya: create two offers with overlapping slots by different mentors
  const customOffer = createSkillOffer(
    state,
    {
      mentorId: 'arun',
      title: 'Overlap Test Skill',
      category: 'Programming',
      level: 'Beginner',
      durationMinutes: 60,
      creditCost: 1,
      description: 'Testing overlapping slot prevention.',
      slotStartTimes: [s1.startTime],
    },
    BASE_NOW
  );
  assert.equal(customOffer.ok, true);
  state = customOffer.state;

  // Priya books s1? Priya owns OF-5, so let Sneha book s1 (OF-5) and then try booking Arun's overlapping offer
  const snehaBook1 = bookSession(state, { learnerId: 'sneha', offerId: 'OF-5', slotId: s1.id }, BASE_NOW);
  // s1 is already booked by Raj, so pick s2 for Sneha? Let's test Sneha booking OF-11? No, Sneha owns OF-11.
  // Pick OF-4 slot 1 for Sneha, and create overlapping slot on OF-13
  assert.equal(snehaBook1.ok, false); // already booked by Raj

  const of4Slot = getAvailableSlotsForOffer(state, 'OF-4', BASE_NOW)[1];
  const of13Slot = state.slots.find((s) => s.offerId === customOffer.data.offer.id);
  const arunAddOverlap = addSlotToOffer(
    state,
    { offerId: customOffer.data.offer.id, mentorId: 'arun', startTime: of4Slot.startTime },
    BASE_NOW
  );
  assert.equal(arunAddOverlap.ok, true);
  state = arunAddOverlap.state;

  const snehaOk = bookSession(state, { learnerId: 'sneha', offerId: 'OF-4', slotId: of4Slot.id }, BASE_NOW);
  assert.equal(snehaOk.ok, true);
  state = snehaOk.state;

  const snehaOverlap = bookSession(
    state,
    { learnerId: 'sneha', offerId: customOffer.data.offer.id, slotId: arunAddOverlap.data.slot.id },
    BASE_NOW
  );
  assert.equal(snehaOverlap.ok, false);
  assert.match(snehaOverlap.error, /Overlapping session/);
  assert.ok(of13Slot);
});

test('Cancellation applies exact >=2h (100%) and <2h (50% rounded down) refund rules, releases slots, and updates reserve', () => {
  let state = createInitialState(BASE_NOW);

  // OF-2 costs 3 credits. Near-term slot (index 0) is <2h away, day+1 slot (index 1) is >=2h away.
  const of2Slots = getAvailableSlotsForOffer(state, 'OF-2', BASE_NOW);
  const nearSlot = of2Slots[0];
  const farSlot = of2Slots[1];

  // 1) Book far slot and cancel >=2h before -> 100% refund (3 cr), 0 reserve
  let res = bookSession(state, { learnerId: 'priya', offerId: 'OF-2', slotId: farSlot.id }, BASE_NOW);
  assert.equal(res.ok, true);
  state = res.state;
  const farBookingId = res.data.booking.id;
  assert.equal(state.members.find((m) => m.id === 'priya').balance, 7);

  const cancelFar = cancelBooking(state, { bookingId: farBookingId, actorId: 'priya' }, BASE_NOW);
  assert.equal(cancelFar.ok, true);
  state = cancelFar.state;
  assert.equal(cancelFar.data.refundAmount, 3);
  assert.equal(cancelFar.data.reserveAmount, 0);
  assert.equal(state.members.find((m) => m.id === 'priya').balance, 10);
  assert.equal(state.slots.find((s) => s.id === farSlot.id).isBooked, false);
  assert.equal(getCreditAudit(state).isBalanced, true);

  // 2) Book near slot (<2h) for 3 credits and cancel -> 50% rounded down = 1 cr refund, 2 cr reserve
  res = bookSession(state, { learnerId: 'priya', offerId: 'OF-2', slotId: nearSlot.id }, BASE_NOW);
  assert.equal(res.ok, true);
  state = res.state;
  const nearBookingId = res.data.booking.id;

  const cancelNear = cancelBooking(state, { bookingId: nearBookingId, actorId: 'priya' }, BASE_NOW);
  assert.equal(cancelNear.ok, true);
  state = cancelNear.state;
  assert.equal(cancelNear.data.refundAmount, 1);
  assert.equal(cancelNear.data.reserveAmount, 2);
  assert.equal(state.members.find((m) => m.id === 'priya').balance, 8);
  assert.equal(state.cancellationReserve, 2);
  assert.equal(state.slots.find((s) => s.id === nearSlot.id).isBooked, false);
  assert.equal(getCreditAudit(state).isBalanced, true);
});

test('Completion credits mentor once, blocks duplicate completion, and allows 1 rating (1-5 stars) only after completion', () => {
  let state = createInitialState(BASE_NOW);
  const of8Slot = getAvailableSlotsForOffer(state, 'OF-8', BASE_NOW)[0]; // Arun's 3-credit Data Science

  // Sneha books OF-8
  const bookRes = bookSession(state, { learnerId: 'sneha', offerId: 'OF-8', slotId: of8Slot.id }, BASE_NOW);
  assert.equal(bookRes.ok, true);
  state = bookRes.state;
  const bookingId = bookRes.data.booking.id;

  // Rating before completion must fail
  const earlyRate = rateSession(state, { bookingId, learnerId: 'sneha', score: 5 }, BASE_NOW);
  assert.equal(earlyRate.ok, false);
  assert.match(earlyRate.error, /only allowed after session completion/);

  // Non-mentor cannot complete
  const wrongMentor = completeSession(state, { bookingId, mentorId: 'raj' }, BASE_NOW);
  assert.equal(wrongMentor.ok, false);

  // Mentor Arun completes session -> receives 3 credits
  const compRes = completeSession(state, { bookingId, mentorId: 'arun' }, BASE_NOW);
  assert.equal(compRes.ok, true);
  state = compRes.state;
  assert.equal(state.members.find((m) => m.id === 'arun').balance, 13);
  assert.equal(state.members.find((m) => m.id === 'arun').totalEarned, 5);
  assert.equal(getCreditAudit(state).escrowTotal, 0);
  assert.equal(getCreditAudit(state).isBalanced, true);

  // Duplicate completion blocked
  const dupComp = completeSession(state, { bookingId, mentorId: 'arun' }, BASE_NOW);
  assert.equal(dupComp.ok, false);
  assert.match(dupComp.error, /already been completed/);

  // Rating after completion succeeds once
  const rateRes = rateSession(
    state,
    { bookingId, learnerId: 'sneha', score: 5, comment: 'Awesome pandas walkthrough' },
    BASE_NOW
  );
  assert.equal(rateRes.ok, true);
  state = rateRes.state;
  assert.equal(getOfferRatingStats(state, 'OF-8').average, 5);

  // Second rating on same booking blocked
  const dupRate = rateSession(state, { bookingId, learnerId: 'sneha', score: 4 }, BASE_NOW);
  assert.equal(dupRate.ok, false);
});

test('Member switching, recommendations, leaderboard, and CSV export work cleanly', () => {
  let state = createInitialState(BASE_NOW);
  const sw = switchMember(state, 'priya');
  assert.equal(sw.ok, true);
  state = sw.state;
  assert.equal(state.activeMemberId, 'priya');

  const recs = getSmartRecommendations(state, 'priya', BASE_NOW);
  assert.ok(recs.length > 0);

  const board = getMentorLeaderboard(state);
  assert.equal(board.length, 4);

  const csv = transactionsToCsv(state, state.transactions);
  assert.match(csv, /^Transaction ID,Date Time,Member/);
});

test('Mentor Desk offer creation validates inputs, prevents duplicates, and handles fully booked offers', () => {
  let state = createInitialState(BASE_NOW);

  // Invalid offer: cost out of range
  const badCost = createSkillOffer(
    state,
    {
      mentorId: 'raj',
      title: 'Docker Basics',
      category: 'Developer Tools',
      level: 'Beginner',
      durationMinutes: 60,
      creditCost: 0,
      description: 'Learn Docker containers and images cleanly.',
      slotStartTimes: [new Date(BASE_NOW + 3 * 60 * 60 * 1000).toISOString()],
    },
    BASE_NOW
  );
  assert.equal(badCost.ok, false);

  // Invalid offer: slot beyond 7 days
  const farFuture = createSkillOffer(
    state,
    {
      mentorId: 'raj',
      title: 'Docker Basics',
      category: 'Developer Tools',
      level: 'Beginner',
      durationMinutes: 60,
      creditCost: 2,
      description: 'Learn Docker containers and images cleanly.',
      slotStartTimes: [new Date(BASE_NOW + 8 * 24 * 60 * 60 * 1000).toISOString()],
    },
    BASE_NOW
  );
  assert.equal(farFuture.ok, false);

  // Valid single-slot offer creation
  const created = createSkillOffer(
    state,
    {
      mentorId: 'raj',
      title: 'Docker Basics',
      category: 'Developer Tools',
      level: 'Beginner',
      durationMinutes: 60,
      creditCost: 2,
      description: 'Learn Docker containers and images cleanly.',
      slotStartTimes: [new Date(BASE_NOW + 3 * 60 * 60 * 1000).toISOString()],
    },
    BASE_NOW
  );
  assert.equal(created.ok, true);
  state = created.state;
  const offerId = created.data.offer.id;

  // Duplicate offer title by same mentor blocked
  const dupTitle = createSkillOffer(
    state,
    {
      mentorId: 'raj',
      title: 'docker basics',
      category: 'Developer Tools',
      level: 'Beginner',
      durationMinutes: 60,
      creditCost: 2,
      description: 'Duplicate offer title check.',
      slotStartTimes: [new Date(BASE_NOW + 5 * 60 * 60 * 1000).toISOString()],
    },
    BASE_NOW
  );
  assert.equal(dupTitle.ok, false);

  // Book the only slot -> offer becomes fully booked (0 available slots)
  const slot = getAvailableSlotsForOffer(state, offerId, BASE_NOW)[0];
  const booked = bookSession(state, { learnerId: 'priya', offerId, slotId: slot.id }, BASE_NOW);
  assert.equal(booked.ok, true);
  state = booked.state;
  assert.equal(getAvailableSlotsForOffer(state, offerId, BASE_NOW).length, 0);

  // JSON roundtrip (simulating localStorage persistence across refresh) preserves all state & accounting
  const reloaded = JSON.parse(JSON.stringify(state));
  assert.equal(getCreditAudit(reloaded).isBalanced, true);
  assert.equal(reloaded.members.find((m) => m.id === 'priya').balance, 8);
  assert.equal(reloaded.bookings[0].id, booked.data.booking.id);
});

