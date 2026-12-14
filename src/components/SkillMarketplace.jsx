import React, { Suspense, lazy, useMemo, useState } from 'react';

const SectionVisual3D = lazy(() => import('./three/SectionVisual3D.jsx'));
import { CATEGORIES, LEVELS } from '../logic/seedData.js';
import {
  getAvailableSlotsForOffer,
  getMemberById,
  getMentorLeaderboard,
  getOfferRatingStats,
  getSmartRecommendations,
} from '../logic/skillSwapEngine.js';

export default function SkillMarketplace({
  state,
  activeMember,
  onSelectOfferToBook,
}) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [levelFilter, setLevelFilter] = useState('All');
  const [sortBy, setSortBy] = useState('default');

  const nowMs = Date.now();

  const enrichedOffers = useMemo(() => {
    return state.offers.map((offer) => {
      const mentor = getMemberById(state, offer.mentorId);
      const ratingStats = getOfferRatingStats(state, offer.id);
      const availableSlots = getAvailableSlotsForOffer(state, offer.id, nowMs);
      return {
        offer,
        mentor,
        ratingStats,
        availableSlotsCount: availableSlots.length,
        isOwnOffer: offer.mentorId === activeMember.id,
      };
    });
  }, [state, activeMember.id, nowMs]);

  const filteredOffers = useMemo(() => {
    const query = search.trim().toLowerCase();

    const list = enrichedOffers.filter(({ offer, mentor }) => {
      if (categoryFilter !== 'All' && offer.category !== categoryFilter) return false;
      if (levelFilter !== 'All' && offer.level !== levelFilter) return false;
      if (!query) return true;
      return (
        offer.title.toLowerCase().includes(query) ||
        offer.description.toLowerCase().includes(query) ||
        offer.category.toLowerCase().includes(query) ||
        (mentor?.name || '').toLowerCase().includes(query)
      );
    });

    if (sortBy === 'price-asc') {
      list.sort((a, b) => a.offer.creditCost - b.offer.creditCost);
    } else if (sortBy === 'price-desc') {
      list.sort((a, b) => b.offer.creditCost - a.offer.creditCost);
    } else if (sortBy === 'rating-desc') {
      list.sort((a, b) => {
        if (b.ratingStats.average !== a.ratingStats.average) {
          return b.ratingStats.average - a.ratingStats.average;
        }
        return b.ratingStats.count - a.ratingStats.count;
      });
    }

    return list;
  }, [enrichedOffers, search, categoryFilter, levelFilter, sortBy]);

  const recommendations = useMemo(
    () => getSmartRecommendations(state, activeMember.id, nowMs),
    [state, activeMember.id, nowMs]
  );

  const leaderboard = useMemo(() => getMentorLeaderboard(state), [state]);

  return (
    <div>
      <Suspense fallback={<div className="section-3d-banner" style={{ minHeight: '190px' }} />}>
        <SectionVisual3D variant="marketplace" />
      </Suspense>

      <div className="page-header">
        <div>
          <h1 className="page-title">Skill Marketplace</h1>
          <p className="page-subtitle">
            Browse peer-taught session passes, filter by category or level, and claim an open 7-day ticket.
          </p>
        </div>
        <div className="badge badge-accent" style={{ fontSize: '0.86rem', padding: '7px 14px' }}>
          Active Learner: {activeMember.name} ({activeMember.balance} cr)
        </div>
      </div>

      {recommendations.length > 0 && (
        <section
          className="card"
          style={{
            marginBottom: '22px',
            backgroundColor: 'var(--plum)',
            color: 'var(--white)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '12px',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            <strong className="font-heading" style={{ fontSize: '1.05rem', color: 'var(--lime)' }}>
              Picked for {activeMember.name}
            </strong>
            <span style={{ fontSize: '0.82rem', color: 'var(--cream)' }}>
              Recommended from your booking history &amp; peer ratings
            </span>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '12px',
            }}
          >
            {recommendations.map(({ offer, ratingStats, availableSlots, reason }) => {
              const mentor = getMemberById(state, offer.mentorId);
              return (
                <div
                  key={offer.id}
                  style={{
                    backgroundColor: 'var(--surface)',
                    color: 'var(--text)',
                    border: '2px solid var(--lime)',
                    borderRadius: '12px',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span className="badge badge-primary">{offer.category}</span>
                    <span className="badge badge-accent">{offer.creditCost} cr</span>
                  </div>
                  <strong className="font-heading" style={{ fontSize: '0.98rem' }}>
                    {offer.title}
                  </strong>
                  <span
                    className="badge badge-coral"
                    style={{ alignSelf: 'flex-start', borderRadius: '6px' }}
                  >
                    {reason}
                  </span>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: 'auto',
                      paddingTop: '8px',
                      borderTop: '1.5px dashed var(--border)',
                    }}
                  >
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {mentor?.name} &bull;{' '}
                      {ratingStats.count > 0 ? `${ratingStats.average} ★` : 'New'} &bull;{' '}
                      {availableSlots} slot(s)
                    </span>
                    <button
                      type="button"
                      className="btn btn-lime btn-sm"
                      onClick={() => onSelectOfferToBook(offer.id)}
                    >
                      Book
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="filters-bar">
        <input
          type="search"
          className="input"
          placeholder="Search skills, topics, or mentor..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search skill offers"
        />
        <select
          className="select"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <select
          className="select"
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          aria-label="Filter by level"
        >
          <option value="All">All Levels</option>
          {LEVELS.map((lvl) => (
            <option key={lvl} value={lvl}>
              {lvl}
            </option>
          ))}
        </select>
        <select
          className="select"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          aria-label="Sort skill offers"
        >
          <option value="default">Sort: Featured</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
          <option value="rating-desc">Rating: Highest First</option>
        </select>
      </div>

      {filteredOffers.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '32px' }}>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            No skill tickets match your current filters. Try clearing your search or filters.
          </p>
        </div>
      ) : (
        <div className="offers-grid">
          {filteredOffers.map(({ offer, mentor, ratingStats, availableSlotsCount, isOwnOffer }) => {
            const isFullyBooked = availableSlotsCount === 0;
            const disabled = isOwnOffer || isFullyBooked;

            return (
              <article key={offer.id} className="ticket-card">
                <div className="ticket-body">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                      marginBottom: '10px',
                    }}
                  >
                    <span className="badge badge-primary">{offer.category}</span>
                    <span className="badge badge-neutral">{offer.level}</span>
                  </div>

                  <h3 style={{ margin: '0 0 8px', fontSize: '1.12rem' }}>{offer.title}</h3>
                  <p style={{ margin: '0 0 14px', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                    {offer.description}
                  </p>

                  <div className="offer-meta">
                    <span>
                      Mentor: <strong>{mentor?.name}</strong>
                    </span>
                    <span>&bull;</span>
                    <span>{offer.durationMinutes} mins</span>
                    <span>&bull;</span>
                    <span>
                      {ratingStats.count > 0
                        ? `${ratingStats.average} ★ (${ratingStats.count})`
                        : 'New Mentor Pass'}
                    </span>
                  </div>
                </div>

                <div className="ticket-seam" aria-hidden="true">
                  <span className="ticket-notch left" />
                  <div className="ticket-dashed-line" />
                  <span className="ticket-notch right" />
                </div>

                <div className="ticket-stub">
                  <div>
                    <div className="font-heading" style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                      {offer.creditCost} {offer.creditCost === 1 ? 'Credit' : 'Credits'}
                    </div>
                    <div style={{ marginTop: '3px' }}>
                      <span
                        className={`badge ${isFullyBooked ? 'badge-danger' : 'badge-accent'}`}
                      >
                        {isFullyBooked
                          ? 'Fully Booked (0 slots)'
                          : `${availableSlotsCount} slot(s) open`}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`btn ${disabled ? 'btn-outline' : 'btn-primary'} btn-sm`}
                    disabled={disabled}
                    onClick={() => onSelectOfferToBook(offer.id)}
                  >
                    {isOwnOffer
                      ? 'Your Offer'
                      : isFullyBooked
                      ? 'Fully Booked'
                      : 'Book Session'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <section style={{ marginTop: '34px' }}>
        <h2 style={{ fontSize: '1.25rem', marginBottom: '12px' }}>
          Mentor Leaderboard (Completed Sessions)
        </h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Mentor</th>
                <th>Completed Sessions</th>
                <th>Credits Earned</th>
                <th>Average Rating</th>
                <th>Active Offers</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.map((row, idx) => (
                <tr key={row.memberId}>
                  <td>
                    <span className={`badge ${idx === 0 ? 'badge-accent' : 'badge-neutral'}`}>
                      #{idx + 1}
                    </span>
                  </td>
                  <td>
                    <strong className="font-heading">{row.name}</strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {row.tagline}
                    </div>
                  </td>
                  <td>{row.completedCount}</td>
                  <td>{row.creditsEarned} cr</td>
                  <td>
                    {row.ratingCount > 0 ? `${row.avgRating} ★ (${row.ratingCount})` : '—'}
                  </td>
                  <td>{row.activeOffers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
