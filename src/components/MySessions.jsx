import React, { Suspense, lazy, useMemo, useState } from 'react';
import { formatDateTime, formatRelativeTimeUntil } from '../logic/dateUtils.js';
import {
  getAvailableSlotsForOffer,
  getCancellationPreview,
  getMemberById,
  getOfferById,
} from '../logic/skillSwapEngine.js';

const SectionVisual3D = lazy(() => import('./three/SectionVisual3D.jsx'));

export default function MySessions({
  state,
  activeMember,
  onCancelBooking,
  onRescheduleBooking,
  onRateSession,
}) {
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'booked' | 'completed' | 'cancelled'
  const [ratingDrafts, setRatingDrafts] = useState({});
  const [rescheduleOpenId, setRescheduleOpenId] = useState('');
  const [rescheduleSlotId, setRescheduleSlotId] = useState('');

  const nowMs = Date.now();

  const learnerBookings = useMemo(() => {
    return state.bookings
      .filter((b) => b.learnerId === activeMember.id)
      .filter((b) => (statusFilter === 'all' ? true : b.status === statusFilter));
  }, [state.bookings, activeMember.id, statusFilter]);

  const counts = useMemo(() => {
    const mine = state.bookings.filter((b) => b.learnerId === activeMember.id);
    return {
      all: mine.length,
      booked: mine.filter((b) => b.status === 'booked').length,
      completed: mine.filter((b) => b.status === 'completed').length,
      cancelled: mine.filter((b) => b.status === 'cancelled').length,
    };
  }, [state.bookings, activeMember.id]);

  function getDraft(bookingId) {
    return ratingDrafts[bookingId] || { score: 5, comment: '' };
  }

  function updateDraft(bookingId, patch) {
    setRatingDrafts((prev) => ({
      ...prev,
      [bookingId]: { ...getDraft(bookingId), ...patch },
    }));
  }

  async function handleConfirmReschedule(bookingId) {
    if (!rescheduleSlotId) return;
    const res = await onRescheduleBooking(bookingId, rescheduleSlotId);
    if (res?.ok) {
      setRescheduleOpenId('');
      setRescheduleSlotId('');
    }
  }

  return (
    <div>
      <Suspense fallback={<div className="section-3d-banner" style={{ minHeight: '190px' }} />}>
        <SectionVisual3D variant="sessions" />
      </Suspense>

      <div className="page-header">
        <div>
          <h1 className="page-title">My Sessions</h1>
          <p className="page-subtitle">
            Manage {activeMember.name}&apos;s booked, rescheduled, completed, and cancelled sessions saved in SQLite.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {[
            { id: 'all', label: `All (${counts.all})` },
            { id: 'booked', label: `Booked (${counts.booked})` },
            { id: 'completed', label: `Completed (${counts.completed})` },
            { id: 'cancelled', label: `Cancelled (${counts.cancelled})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`btn btn-sm ${statusFilter === tab.id ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setStatusFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {learnerBookings.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '32px' }}>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            No sessions found in this view for {activeMember.name}.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {learnerBookings.map((booking) => {
            const offer = getOfferById(state, booking.offerId);
            const mentor = getMemberById(state, booking.mentorId);
            const existingRating = state.ratings.find((r) => r.bookingId === booking.id);
            const cancelPreview =
              booking.status === 'booked' ? getCancellationPreview(booking, nowMs) : null;
            const draft = getDraft(booking.id);
            const alternativeSlots =
              booking.status === 'booked'
                ? getAvailableSlotsForOffer(state, booking.offerId, nowMs).filter(
                    (s) => s.id !== booking.slotId
                  )
                : [];
            const isRescheduling = rescheduleOpenId === booking.id;

            return (
              <article key={booking.id} className="card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        flexWrap: 'wrap',
                        marginBottom: '6px',
                      }}
                    >
                      <code>{booking.id}</code>
                      <span
                        className={`badge ${
                          booking.status === 'booked'
                            ? 'badge-primary'
                            : booking.status === 'completed'
                            ? 'badge-success'
                            : 'badge-danger'
                        }`}
                      >
                        {booking.status.toUpperCase()}
                      </span>
                      <span className="badge badge-neutral">
                        Escrow: {booking.escrowStatus.replace('_', ' ')}
                      </span>
                    </div>
                    <h3 style={{ margin: '0 0 4px', fontSize: '1.08rem' }}>
                      {offer?.title || booking.offerId}
                    </h3>
                    <div className="offer-meta">
                      <span>Mentor: <strong>{mentor?.name}</strong></span>
                      <span>&bull;</span>
                      <span>Scheduled: {formatDateTime(booking.startTime)}</span>
                      {booking.status === 'booked' && (
                        <>
                          <span>&bull;</span>
                          <span>{formatRelativeTimeUntil(booking.startTime, nowMs)}</span>
                        </>
                      )}
                      <span>&bull;</span>
                      <span>Cost: <strong>{booking.creditCost} cr</strong></span>
                    </div>
                  </div>

                  {booking.status === 'booked' && cancelPreview && (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
                      <span
                        className={`badge ${
                          cancelPreview.isFullRefund ? 'badge-success' : 'badge-warning'
                        }`}
                      >
                        {cancelPreview.isFullRefund
                          ? `Cancel >=2h: 100% refund (${cancelPreview.refundAmount} cr)`
                          : `Cancel <2h: 50% refund (${cancelPreview.refundAmount} cr, ${cancelPreview.reserveAmount} cr reserve)`}
                      </span>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            setRescheduleOpenId(isRescheduling ? '' : booking.id);
                            setRescheduleSlotId(alternativeSlots[0]?.id || '');
                          }}
                        >
                          {isRescheduling ? 'Close Reschedule' : 'Reschedule'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => onCancelBooking(booking.id)}
                        >
                          Cancel Session &amp; Release Slot
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {isRescheduling && booking.status === 'booked' && (
                  <div className="card-muted" style={{ marginTop: '12px' }}>
                    <strong style={{ fontSize: '0.88rem' }}>
                      Reschedule {booking.id} to Another Open 7-Day Slot
                    </strong>
                    {alternativeSlots.length === 0 ? (
                      <p style={{ margin: '6px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                        No alternative open slots are currently available on this offer.
                      </p>
                    ) : (
                      <div
                        style={{
                          display: 'flex',
                          gap: '8px',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          marginTop: '8px',
                        }}
                      >
                        <select
                          className="select"
                          style={{ maxWidth: '340px' }}
                          value={rescheduleSlotId}
                          onChange={(e) => setRescheduleSlotId(e.target.value)}
                          aria-label="Select new time slot for rescheduling"
                        >
                          {alternativeSlots.map((slot) => (
                            <option key={slot.id} value={slot.id}>
                              {formatDateTime(slot.startTime)} ({formatRelativeTimeUntil(slot.startTime, nowMs)})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="btn btn-lime btn-sm"
                          onClick={() => handleConfirmReschedule(booking.id)}
                        >
                          Save New Time
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {booking.status === 'cancelled' && (
                  <div className="card-muted" style={{ marginTop: '12px', fontSize: '0.86rem' }}>
                    Cancelled at {formatDateTime(booking.cancelledAt)}. Refunded{' '}
                    <strong>{booking.refundAmount} credit(s)</strong> to wallet;{' '}
                    <strong>{booking.reserveAmount} credit(s)</strong> retained in Cancellation Reserve.
                  </div>
                )}

                {booking.status === 'completed' && (
                  <div className="card-muted" style={{ marginTop: '12px' }}>
                    {existingRating ? (
                      <div style={{ fontSize: '0.88rem' }}>
                        <strong>Your Rating: {existingRating.score} / 5 ★</strong>
                        {existingRating.comment && (
                          <p style={{ margin: '4px 0 0', color: 'var(--text-muted)' }}>
                            &ldquo;{existingRating.comment}&rdquo;
                          </p>
                        )}
                      </div>
                    ) : (
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          gap: '12px',
                        }}
                      >
                        <strong style={{ fontSize: '0.88rem' }}>Rate Completed Session:</strong>
                        <div className="star-picker" role="group" aria-label="Select 1 to 5 stars">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              className={`star-btn ${draft.score === star ? 'active' : ''}`}
                              onClick={() => updateDraft(booking.id, { score: star })}
                            >
                              {star} ★
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          className="input"
                          style={{ maxWidth: '280px', padding: '6px 10px' }}
                          placeholder="Optional feedback comment..."
                          value={draft.comment}
                          onChange={(e) => updateDraft(booking.id, { comment: e.target.value })}
                        />
                        <button
                          type="button"
                          className="btn btn-accent btn-sm"
                          onClick={() =>
                            onRateSession({
                              bookingId: booking.id,
                              learnerId: activeMember.id,
                              score: draft.score,
                              comment: draft.comment,
                            })
                          }
                        >
                          Submit Rating
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
