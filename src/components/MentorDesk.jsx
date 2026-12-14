import React, { Suspense, lazy, useMemo, useState } from 'react';

const SectionVisual3D = lazy(() => import('./three/SectionVisual3D.jsx'));
import {
  formatDateTime,
  toLocalDateTimeInputValue,
} from '../logic/dateUtils.js';
import { CATEGORIES, LEVELS } from '../logic/seedData.js';
import {
  getAvailableSlotsForOffer,
  getMemberById,
  getOfferById,
  getOfferRatingStats,
} from '../logic/skillSwapEngine.js';

export default function MentorDesk({
  state,
  activeMember,
  onCreateOffer,
  onAddSlotToOffer,
  onCompleteSession,
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [level, setLevel] = useState(LEVELS[0]);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [creditCost, setCreditCost] = useState(2);
  const [description, setDescription] = useState('');
  const [slotTimes, setSlotTimes] = useState(() => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    tomorrow.setHours(15, 0, 0, 0);
    return [tomorrow.toISOString()];
  });
  const [customSlotInput, setCustomSlotInput] = useState(() => {
    const d = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    d.setHours(11, 0, 0, 0);
    return toLocalDateTimeInputValue(d);
  });
  const [formError, setFormError] = useState('');
  const [extraSlotInputs, setExtraSlotInputs] = useState({});

  const nowMs = Date.now();

  const myOffers = useMemo(
    () => state.offers.filter((o) => o.mentorId === activeMember.id),
    [state.offers, activeMember.id]
  );

  const receivedBookings = useMemo(
    () => state.bookings.filter((b) => b.mentorId === activeMember.id),
    [state.bookings, activeMember.id]
  );

  const upcomingCount = receivedBookings.filter((b) => b.status === 'booked').length;
  const completedCount = receivedBookings.filter((b) => b.status === 'completed').length;

  function addPresetSlot(offsetMs, fixedHour = null) {
    const d = new Date(Date.now() + offsetMs);
    if (fixedHour !== null) {
      d.setHours(fixedHour, 0, 0, 0);
    }
    const iso = d.toISOString();
    if (!slotTimes.includes(iso)) {
      setSlotTimes((prev) => [...prev, iso]);
    }
  }

  function addCustomSlot() {
    setFormError('');
    if (!customSlotInput) return;
    const parsed = new Date(customSlotInput);
    if (Number.isNaN(parsed.getTime())) {
      setFormError('Invalid custom date/time.');
      return;
    }
    const iso = parsed.toISOString();
    if (!slotTimes.includes(iso)) {
      setSlotTimes((prev) => [...prev, iso]);
    }
  }

  function removeDraftSlot(iso) {
    setSlotTimes((prev) => prev.filter((item) => item !== iso));
  }

  async function handlePublishOffer(e) {
    e.preventDefault();
    setFormError('');

    const result = await onCreateOffer({
      mentorId: activeMember.id,
      title,
      category,
      level,
      durationMinutes: Number(durationMinutes),
      creditCost: Number(creditCost),
      description,
      slotStartTimes: slotTimes,
    });

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    setTitle('');
    setDescription('');
    const nextDefault = new Date(Date.now() + 24 * 60 * 60 * 1000);
    nextDefault.setHours(15, 0, 0, 0);
    setSlotTimes([nextDefault.toISOString()]);
  }

  async function handleAddExtraSlot(offerId) {
    const raw = extraSlotInputs[offerId];
    if (!raw) return;
    const iso = new Date(raw).toISOString();
    const res = await onAddSlotToOffer({
      offerId,
      mentorId: activeMember.id,
      startTime: iso,
    });
    if (res.ok) {
      setExtraSlotInputs((prev) => ({ ...prev, [offerId]: '' }));
    }
  }

  return (
    <div>
      <Suspense fallback={<div className="section-3d-banner" style={{ minHeight: '190px' }} />}>
        <SectionVisual3D variant="mentor" />
      </Suspense>

      <div className="page-header">
        <div>
          <h1 className="page-title">Mentor Desk</h1>
          <p className="page-subtitle">
            Publish skill offers for {activeMember.name}, manage slots, and complete booked sessions to earn credits.
          </p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">My Skill Offers</div>
          <div className="stat-value">{myOffers.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Upcoming to Teach</div>
          <div className="stat-value">{upcomingCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Completed Taught</div>
          <div className="stat-value">{completedCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Credits Earned</div>
          <div className="stat-value">{activeMember.totalEarned} cr</div>
        </div>
      </div>

      <div className="two-col-layout" style={{ marginBottom: '28px' }}>
        <form className="card" onSubmit={handlePublishOffer}>
          <h2 style={{ marginTop: 0, marginBottom: '14px', fontSize: '1.15rem' }}>
            Create New Skill Offer (as {activeMember.name})
          </h2>

          <div className="form-grid">
            <div className="form-group full">
              <label className="form-label" htmlFor="offer-title">
                Skill Title
              </label>
              <input
                id="offer-title"
                type="text"
                className="input"
                placeholder="e.g., Intro to Node.js APIs"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="offer-category">
                Category
              </label>
              <select
                id="offer-category"
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="offer-level">
                Level
              </label>
              <select
                id="offer-level"
                className="select"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              >
                {LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="offer-duration">
                Duration (minutes)
              </label>
              <input
                id="offer-duration"
                type="number"
                className="input"
                min={15}
                max={180}
                step={15}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="offer-cost">
                Credit Cost (1–10)
              </label>
              <input
                id="offer-cost"
                type="number"
                className="input"
                min={1}
                max={10}
                value={creditCost}
                onChange={(e) => setCreditCost(e.target.value)}
                required
              />
            </div>

            <div className="form-group full">
              <label className="form-label" htmlFor="offer-desc">
                Description
              </label>
              <textarea
                id="offer-desc"
                className="textarea"
                rows={3}
                placeholder="Describe what learners will practice or build in this session..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div className="form-group full">
              <label className="form-label">Available Slots (Within Next 7 Days)</label>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => addPresetSlot(75 * 60 * 1000)}
                >
                  +75m Today
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => addPresetSlot(24 * 60 * 60 * 1000, 10)}
                >
                  +Tomorrow 10 AM
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => addPresetSlot(2 * 24 * 60 * 60 * 1000, 16)}
                >
                  +In 2 Days 4 PM
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => addPresetSlot(4 * 24 * 60 * 60 * 1000, 11)}
                >
                  +In 4 Days 11 AM
                </button>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
                <input
                  type="datetime-local"
                  className="input"
                  style={{ flex: 1, minWidth: '200px' }}
                  value={customSlotInput}
                  onChange={(e) => setCustomSlotInput(e.target.value)}
                  aria-label="Custom slot date and time"
                />
                <button type="button" className="btn btn-outline btn-sm" onClick={addCustomSlot}>
                  Add Custom Slot
                </button>
              </div>

              {slotTimes.length === 0 ? (
                <div style={{ fontSize: '0.84rem', color: 'var(--danger)' }}>
                  No slots added yet. Add at least one slot within the next 7 days.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {slotTimes.map((iso) => (
                    <div
                      key={iso}
                      className="card-muted"
                      style={{
                        padding: '8px 12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span style={{ fontSize: '0.86rem' }}>{formatDateTime(iso)}</span>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => removeDraftSlot(iso)}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {formError && (
            <div className="alert alert-error" style={{ marginTop: '12px' }}>
              {formError}
            </div>
          )}

          <button type="submit" className="btn btn-primary" style={{ marginTop: '14px' }}>
            Publish Skill Offer
          </button>
        </form>

        <section className="card">
          <h2 style={{ marginTop: 0, marginBottom: '14px', fontSize: '1.15rem' }}>
            {activeMember.name}&apos;s Skill Offers ({myOffers.length})
          </h2>
          {myOffers.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>
              No skill offers published yet.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {myOffers.map((offer) => {
                const openSlots = getAvailableSlotsForOffer(state, offer.id, nowMs);
                const stats = getOfferRatingStats(state, offer.id);
                return (
                  <div key={offer.id} className="card-muted">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                      <strong>{offer.title}</strong>
                      <span className="badge badge-primary">{offer.creditCost} cr</span>
                    </div>
                    <div className="offer-meta" style={{ marginTop: '4px', marginBottom: '8px' }}>
                      <span>{offer.category}</span>
                      <span>&bull;</span>
                      <span>{offer.level}</span>
                      <span>&bull;</span>
                      <span>{offer.durationMinutes} mins</span>
                      <span>&bull;</span>
                      <span>{openSlots.length} open slot(s)</span>
                      <span>&bull;</span>
                      <span>{stats.count > 0 ? `${stats.average} ★` : 'No ratings'}</span>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <input
                        type="datetime-local"
                        className="input"
                        style={{ flex: 1, minWidth: '175px', padding: '5px 8px', fontSize: '0.82rem' }}
                        value={extraSlotInputs[offer.id] || ''}
                        onChange={(e) =>
                          setExtraSlotInputs((prev) => ({ ...prev, [offer.id]: e.target.value }))
                        }
                        aria-label={`Add slot to ${offer.title}`}
                      />
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => handleAddExtraSlot(offer.id)}
                      >
                        + Add Slot
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <section>
        <h2 style={{ fontSize: '1.15rem', marginBottom: '12px' }}>
          Received Bookings &amp; Session Completion ({receivedBookings.length})
        </h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Booking ID</th>
                <th>Skill Offer</th>
                <th>Learner</th>
                <th>Scheduled Time</th>
                <th>Escrow</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {receivedBookings.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No bookings received yet for {activeMember.name}&apos;s offers.
                  </td>
                </tr>
              ) : (
                receivedBookings.map((booking) => {
                  const offer = getOfferById(state, booking.offerId);
                  const learner = getMemberById(state, booking.learnerId);
                  return (
                    <tr key={booking.id}>
                      <td>
                        <code>{booking.id}</code>
                      </td>
                      <td>{offer?.title || booking.offerId}</td>
                      <td>{learner?.name || booking.learnerId}</td>
                      <td>{formatDateTime(booking.startTime)}</td>
                      <td>
                        {booking.creditCost} cr ({booking.escrowStatus.replace('_', ' ')})
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            booking.status === 'booked'
                              ? 'badge-primary'
                              : booking.status === 'completed'
                              ? 'badge-success'
                              : 'badge-danger'
                          }`}
                        >
                          {booking.status}
                        </span>
                      </td>
                      <td>
                        {booking.status === 'booked' ? (
                          <button
                            type="button"
                            className="btn btn-accent btn-sm"
                            onClick={() => onCompleteSession(booking.id)}
                          >
                            Mark Completed (+{booking.creditCost} cr)
                          </button>
                        ) : booking.status === 'completed' ? (
                          <span className="badge badge-success">
                            Paid &amp; Completed
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                            Cancelled
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
