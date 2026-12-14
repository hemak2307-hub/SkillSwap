import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';

const SectionVisual3D = lazy(() => import('./three/SectionVisual3D.jsx'));
import {
  formatDateShort,
  formatDateTime,
  formatRelativeTimeUntil,
  formatTimeOnly,
} from '../logic/dateUtils.js';
import {
  MAX_ACTIVE_BOOKINGS,
  SEVEN_DAYS_MS,
  TWO_HOURS_MS,
  getActiveBookingsCount,
  getAvailableSlotsForOffer,
  getMemberById,
  getOfferById,
  getOfferRatingStats,
  intervalsOverlap,
} from '../logic/skillSwapEngine.js';

export default function SessionBooking({
  state,
  activeMember,
  selectedOfferId,
  onSelectOfferId,
  onBookSession,
}) {
  const [step, setStep] = useState(() => (selectedOfferId ? 2 : 1));
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [inlineError, setInlineError] = useState('');

  const nowMs = Date.now();

  const chosenOffer = useMemo(() => {
    if (selectedOfferId) {
      const found = getOfferById(state, selectedOfferId);
      if (found) return found;
    }
    return (
      state.offers.find(
        (o) =>
          o.mentorId !== activeMember.id &&
          getAvailableSlotsForOffer(state, o.id, nowMs).length > 0
      ) || state.offers[0]
    );
  }, [state, selectedOfferId, activeMember.id, nowMs]);

  // Show all 7-day slots on this offer (available + booked/unavailable) so users see clear unavailable states
  const sevenDaySlotsForOffer = useMemo(() => {
    if (!chosenOffer) return [];
    const maxMs = nowMs + SEVEN_DAYS_MS;
    return state.slots
      .filter((slot) => {
        if (slot.offerId !== chosenOffer.id) return false;
        const startMs = new Date(slot.startTime).getTime();
        return startMs > nowMs - 2 * 60 * 60 * 1000 && startMs <= maxMs;
      })
      .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
  }, [state.slots, chosenOffer, nowMs]);

  const availableSlotsCount = useMemo(
    () => (chosenOffer ? getAvailableSlotsForOffer(state, chosenOffer.id, nowMs).length : 0),
    [state, chosenOffer, nowMs]
  );

  useEffect(() => {
    setSelectedSlotId('');
    setInlineError('');
    if (selectedOfferId && step === 1) {
      setStep(2);
    }
  }, [chosenOffer?.id, activeMember.id]);

  const activeBookingsCount = getActiveBookingsCount(state, activeMember.id);
  const mentor = chosenOffer ? getMemberById(state, chosenOffer.mentorId) : null;
  const ratingStats = chosenOffer
    ? getOfferRatingStats(state, chosenOffer.id)
    : { average: 0, count: 0 };

  const isOwnOffer = chosenOffer?.mentorId === activeMember.id;
  const hasEnoughCredits = chosenOffer ? activeMember.balance >= chosenOffer.creditCost : false;
  const withinBookingLimit = activeBookingsCount < MAX_ACTIVE_BOOKINGS;

  const selectedSlot = useMemo(
    () => sevenDaySlotsForOffer.find((s) => s.id === selectedSlotId) || null,
    [sevenDaySlotsForOffer, selectedSlotId]
  );

  const sevenDayCalendar = useMemo(() => {
    const days = [];
    const base = new Date(nowMs);
    base.setHours(0, 0, 0, 0);

    for (let i = 0; i < 7; i++) {
      const dayStart = new Date(base.getTime() + i * 24 * 60 * 60 * 1000);
      const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

      const events = state.bookings
        .filter((b) => {
          if (b.status !== 'booked') return false;
          if (b.learnerId !== activeMember.id && b.mentorId !== activeMember.id) return false;
          const s = new Date(b.startTime).getTime();
          return s >= dayStart.getTime() && s < dayEnd.getTime();
        })
        .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));

      days.push({
        date: dayStart,
        label: dayStart.toLocaleDateString(undefined, {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        }),
        events,
      });
    }
    return days;
  }, [state.bookings, activeMember.id, nowMs]);

  function checkSlotOverlapForLearner(slot) {
    const sMs = new Date(slot.startTime).getTime();
    const eMs = new Date(slot.endTime).getTime();
    return state.bookings.find((b) => {
      if (b.status !== 'booked') return false;
      if (b.learnerId !== activeMember.id && b.mentorId !== activeMember.id) return false;
      return intervalsOverlap(
        sMs,
        eMs,
        new Date(b.startTime).getTime(),
        new Date(b.endTime).getTime()
      );
    });
  }

  async function handleConfirmBooking(e) {
    e.preventDefault();
    setInlineError('');

    if (!chosenOffer) {
      setInlineError('Please choose a skill offer.');
      return;
    }
    if (!selectedSlotId) {
      setInlineError('Please select an available time slot within the next 7 days.');
      setStep(2);
      return;
    }

    const result = await onBookSession({
      learnerId: activeMember.id,
      offerId: chosenOffer.id,
      slotId: selectedSlotId,
    });

    if (!result.ok) {
      setInlineError(result.error);
    } else {
      setSelectedSlotId('');
      setStep(2);
    }
  }

  return (
    <div>
      <Suspense fallback={<div className="section-3d-banner" style={{ minHeight: '190px' }} />}>
        <SectionVisual3D variant="booking" />
      </Suspense>

      <div className="page-header">
        <div>
          <h1 className="page-title">Session Booking</h1>
          <p className="page-subtitle">
            Follow the three-step guided flow to lock your 7-day slot and hold credits safely in escrow.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <span className="badge badge-primary">Balance: {activeMember.balance} cr</span>
          <span className={`badge ${withinBookingLimit ? 'badge-accent' : 'badge-danger'}`}>
            Active Bookings: {activeBookingsCount} / {MAX_ACTIVE_BOOKINGS}
          </span>
        </div>
      </div>

      {/* Horizontal 3-Step Progress Bar */}
      <div className="stepper-bar" role="navigation" aria-label="Booking steps">
        <button
          type="button"
          className={`step-node-btn ${step === 1 ? 'active' : chosenOffer ? 'done' : ''}`}
          onClick={() => setStep(1)}
        >
          <span className="step-node-circle">1</span>
          <div>
            <div className="font-heading" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
              Select Skill
            </div>
            <div style={{ fontSize: '0.76rem', opacity: 0.85 }}>
              {chosenOffer ? chosenOffer.title : 'Pick an offer'}
            </div>
          </div>
        </button>

        <div className={`step-connector ${step >= 2 ? 'filled' : ''}`} aria-hidden="true" />

        <button
          type="button"
          className={`step-node-btn ${step === 2 ? 'active' : selectedSlot ? 'done' : ''}`}
          onClick={() => chosenOffer && setStep(2)}
          disabled={!chosenOffer}
        >
          <span className="step-node-circle">2</span>
          <div>
            <div className="font-heading" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
              Choose Time
            </div>
            <div style={{ fontSize: '0.76rem', opacity: 0.85 }}>
              {selectedSlot ? formatDateShort(selectedSlot.startTime) : `${availableSlotsCount} open slot(s)`}
            </div>
          </div>
        </button>

        <div className={`step-connector ${step === 3 ? 'filled' : ''}`} aria-hidden="true" />

        <button
          type="button"
          className={`step-node-btn ${step === 3 ? 'active' : ''}`}
          onClick={() => selectedSlot && setStep(3)}
          disabled={!selectedSlot}
        >
          <span className="step-node-circle">3</span>
          <div>
            <div className="font-heading" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
              Confirm
            </div>
            <div style={{ fontSize: '0.76rem', opacity: 0.85 }}>
              {chosenOffer ? `${chosenOffer.creditCost} cr escrow` : 'Review & lock'}
            </div>
          </div>
        </button>
      </div>

      <div className="two-col-layout">
        <form className="card" onSubmit={handleConfirmBooking}>
          {/* STEP 1: Select Skill */}
          {step === 1 && (
            <div>
              <h2 style={{ marginTop: 0, marginBottom: '12px', fontSize: '1.2rem' }}>
                Step 1: Select a Skill Offer
              </h2>

              <div className="form-group" style={{ marginBottom: '16px' }}>
                <label className="form-label" htmlFor="booking-offer-select">
                  Choose from Marketplace Offers
                </label>
                <select
                  id="booking-offer-select"
                  className="select"
                  value={chosenOffer?.id || ''}
                  onChange={(e) => {
                    onSelectOfferId(e.target.value);
                    setSelectedSlotId('');
                    setInlineError('');
                  }}
                >
                  {state.offers.map((offer) => {
                    const m = getMemberById(state, offer.mentorId);
                    const openCount = getAvailableSlotsForOffer(state, offer.id, nowMs).length;
                    return (
                      <option key={offer.id} value={offer.id}>
                        {offer.title} — by {m?.name} ({offer.creditCost} cr, {openCount} open)
                      </option>
                    );
                  })}
                </select>
              </div>

              {chosenOffer && (
                <div className="card-muted" style={{ marginBottom: '18px' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '8px',
                      marginBottom: '6px',
                    }}
                  >
                    <strong className="font-heading" style={{ fontSize: '1.05rem' }}>
                      {chosenOffer.title}
                    </strong>
                    <span className="badge badge-accent">
                      {chosenOffer.creditCost} Credit{chosenOffer.creditCost > 1 ? 's' : ''}
                    </span>
                  </div>
                  <p style={{ margin: '0 0 8px', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                    {chosenOffer.description}
                  </p>
                  <div className="offer-meta">
                    <span>Mentor: <strong>{mentor?.name}</strong></span>
                    <span>&bull;</span>
                    <span>{chosenOffer.category}</span>
                    <span>&bull;</span>
                    <span>{chosenOffer.level}</span>
                    <span>&bull;</span>
                    <span>{chosenOffer.durationMinutes} mins</span>
                    <span>&bull;</span>
                    <span>
                      {ratingStats.count > 0
                        ? `${ratingStats.average} ★ (${ratingStats.count})`
                        : 'No ratings yet'}
                    </span>
                  </div>
                </div>
              )}

              <button
                type="button"
                className="btn btn-primary"
                disabled={!chosenOffer}
                onClick={() => setStep(2)}
              >
                Continue to Choose Time &rarr;
              </button>
            </div>
          )}

          {/* STEP 2: Choose Time */}
          {step === 2 && (
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                  marginBottom: '14px',
                }}
              >
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.2rem' }}>
                    Step 2: Choose Time Slot (Next 7 Days)
                  </h2>
                  <p style={{ margin: '2px 0 0', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                    {chosenOffer?.title} &bull; {mentor?.name} &bull; {chosenOffer?.creditCost} cr
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setStep(1)}
                >
                  Change Skill
                </button>
              </div>

              {isOwnOffer && (
                <div className="alert alert-error">
                  Self-booking blocked: {activeMember.name} is the mentor for this offer. Switch members or choose another skill.
                </div>
              )}
              {!isOwnOffer && !hasEnoughCredits && (
                <div className="alert alert-error">
                  Insufficient credits: requires {chosenOffer.creditCost} credit(s), {activeMember.name} has {activeMember.balance}.
                </div>
              )}
              {!isOwnOffer && !withinBookingLimit && (
                <div className="alert alert-error">
                  Booking limit reached: {activeMember.name} already has {MAX_ACTIVE_BOOKINGS} active booked sessions.
                </div>
              )}

              {sevenDaySlotsForOffer.length === 0 ? (
                <div className="card-muted" style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                  No slots found for this skill offer in the next 7 days.
                </div>
              ) : (
                <div className="slots-list" style={{ marginBottom: '18px' }}>
                  {sevenDaySlotsForOffer.map((slot) => {
                    const startMs = new Date(slot.startTime).getTime();
                    const isPast = startMs <= nowMs;
                    const isBooked = Boolean(slot.isBooked || slot.bookedByBookingId);
                    const overlap = checkSlotOverlapForLearner(slot);
                    const isUnavailable = isPast || isBooked || Boolean(overlap);
                    const isUnder2Hours = startMs - nowMs < TWO_HOURS_MS;
                    const isSelected = selectedSlotId === slot.id;

                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={isUnavailable}
                        className={`slot-option ${isSelected ? 'selected' : ''} ${
                          isUnavailable ? 'unavailable' : ''
                        }`}
                        onClick={() => {
                          setSelectedSlotId(slot.id);
                          setInlineError('');
                        }}
                      >
                        <strong className="font-heading" style={{ fontSize: '0.96rem' }}>
                          {formatDateShort(slot.startTime)}
                        </strong>
                        <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>
                          {formatTimeOnly(slot.startTime)} – {formatTimeOnly(slot.endTime)}
                        </span>
                        <span style={{ fontSize: '0.78rem', opacity: 0.85 }}>
                          {isPast ? 'Past date' : `Starts ${formatRelativeTimeUntil(slot.startTime, nowMs)}`}
                        </span>

                        <div style={{ marginTop: '4px' }}>
                          {isPast ? (
                            <span className="badge badge-danger">Unavailable (Past)</span>
                          ) : isBooked ? (
                            <span className="badge badge-danger">Unavailable (Booked)</span>
                          ) : overlap ? (
                            <span className="badge badge-danger">Overlaps {overlap.id}</span>
                          ) : isUnder2Hours ? (
                            <span className="badge badge-warning">&lt;2h: 50% cancel refund</span>
                          ) : (
                            <span className="badge badge-success">&ge;2h: 100% cancel refund</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {inlineError && (
                <div className="alert alert-error" role="alert">
                  {inlineError}
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-lime"
                  disabled={!selectedSlot}
                  onClick={() => setStep(3)}
                >
                  Review &amp; Confirm &rarr;
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Confirm */}
          {step === 3 && (
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                  marginBottom: '14px',
                }}
              >
                <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Step 3: Confirm &amp; Lock Escrow</h2>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setStep(2)}
                >
                  &larr; Change Time
                </button>
              </div>

              {chosenOffer && selectedSlot && (
                <div className="card-muted" style={{ marginBottom: '18px' }}>
                  <div style={{ display: 'grid', gap: '10px', fontSize: '0.92rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Learner</span>
                      <strong>{activeMember.name}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Skill Session</span>
                      <strong>{chosenOffer.title}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Mentor</span>
                      <strong>{mentor?.name}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Scheduled Time</span>
                      <strong>{formatDateTime(selectedSlot.startTime)}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Escrow Deduction</span>
                      <span className="badge badge-primary">{chosenOffer.creditCost} credit(s)</span>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '10px',
                        paddingTop: '8px',
                        borderTop: '1.5px dashed var(--border)',
                      }}
                    >
                      <span style={{ color: 'var(--text-muted)' }}>Balance After Booking</span>
                      <strong>{activeMember.balance - chosenOffer.creditCost} cr</strong>
                    </div>
                  </div>
                </div>
              )}

              {inlineError && (
                <div className="alert alert-error" role="alert">
                  {inlineError}
                </div>
              )}

              <button
                type="submit"
                className="btn btn-lime btn-lg"
                disabled={!chosenOffer || !selectedSlot}
              >
                Confirm Booking &amp; Lock {chosenOffer?.creditCost || 0} Credit(s)
              </button>
            </div>
          )}
        </form>

        <aside
          className="card"
          style={{
            backgroundColor: 'var(--plum)',
            color: 'var(--white)',
          }}
        >
          <h3 style={{ marginTop: 0, marginBottom: '12px', fontSize: '1.1rem', color: 'var(--lime)' }}>
            Booking Rules &amp; Escrow Shield
          </h3>
          <ul
            style={{
              margin: '0 0 16px',
              paddingLeft: '18px',
              fontSize: '0.88rem',
              color: 'var(--cream)',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <li>Credits are deducted immediately and held safely in escrow.</li>
            <li>Mentor receives payment only after marking the session completed.</li>
            <li>Self-booking, past slots, and overlapping sessions are blocked.</li>
            <li>Maximum {MAX_ACTIVE_BOOKINGS} active booked sessions per learner.</li>
            <li>Cancel &ge; 2h early: 100% refund. Under 2h: 50% rounded down.</li>
          </ul>

          {chosenOffer && (
            <div
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.08)',
                border: '1.5px solid rgba(245, 235, 221, 0.25)',
                borderRadius: '10px',
                padding: '14px',
                fontSize: '0.86rem',
              }}
            >
              <strong style={{ color: 'var(--lime)' }}>Selected Offer:</strong> {chosenOffer.title}
              <div style={{ marginTop: '4px', color: 'var(--cream)' }}>
                Cost: {chosenOffer.creditCost} cr &bull; {chosenOffer.durationMinutes} mins &bull;{' '}
                {availableSlotsCount} open slot(s)
              </div>
            </div>
          )}
        </aside>
      </div>

      <section style={{ marginTop: '30px' }}>
        <h2 style={{ fontSize: '1.2rem', marginBottom: '10px' }}>
          Upcoming Sessions Calendar (Next 7 Days for {activeMember.name})
        </h2>
        <div className="calendar-grid">
          {sevenDayCalendar.map((day) => (
            <div key={day.label} className="calendar-day">
              <div className="calendar-day-header">{day.label}</div>
              {day.events.length === 0 ? (
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>No sessions</div>
              ) : (
                day.events.map((ev) => {
                  const offer = getOfferById(state, ev.offerId);
                  const isTeaching = ev.mentorId === activeMember.id;
                  return (
                    <div
                      key={ev.id}
                      className={`calendar-event ${isTeaching ? 'teaching' : ''}`}
                      title={`${offer?.title} (${ev.id})`}
                    >
                      <div style={{ fontWeight: 700 }}>{formatTimeOnly(ev.startTime)}</div>
                      <div>{offer?.title}</div>
                      <div style={{ opacity: 0.9 }}>
                        {isTeaching ? 'Teaching' : 'Learning'} &bull; {ev.id}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
