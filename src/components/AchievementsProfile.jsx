import React, { Suspense, lazy, useEffect, useState } from 'react';
import { formatDateTime } from '../logic/dateUtils.js';

const SectionVisual3D = lazy(() => import('./three/SectionVisual3D.jsx'));

export default function AchievementsProfile({
  state,
  activeMember,
  isAuthenticated,
  onUpdateProfile,
  onOpenAuth,
}) {
  const [name, setName] = useState(activeMember?.name || '');
  const [tagline, setTagline] = useState(activeMember?.tagline || '');
  const [bio, setBio] = useState(activeMember?.bio || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(activeMember?.name || '');
    setTagline(activeMember?.tagline || '');
    setBio(activeMember?.bio || '');
  }, [activeMember?.id, activeMember?.name, activeMember?.tagline, activeMember?.bio]);

  const catalog = state.achievementsCatalog || [];
  const unlockedList = state.achievementsByUser?.[activeMember.id] || [];
  const unlockedMap = new Map(unlockedList.map((a) => [a.key, a.unlockedAt]));

  const completedLearned = state.bookings.filter(
    (b) => b.learnerId === activeMember.id && b.status === 'completed'
  ).length;
  const completedTaught = state.bookings.filter(
    (b) => b.mentorId === activeMember.id && b.status === 'completed'
  ).length;

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!isAuthenticated) {
      onOpenAuth('login');
      return;
    }
    setSaving(true);
    try {
      await onUpdateProfile({ name, tagline, bio });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <Suspense fallback={<div className="section-3d-banner" style={{ minHeight: '190px' }} />}>
        <SectionVisual3D variant="achievements" />
      </Suspense>

      <div className="page-header">
        <div>
          <h1 className="page-title">Achievements &amp; Profile</h1>
          <p className="page-subtitle">
            Earn verified skill badges from real completed sessions and manage {activeMember.name}&apos;s profile in SQLite.
          </p>
        </div>
        <span className="badge badge-accent" style={{ fontSize: '0.86rem', padding: '7px 14px' }}>
          Unlocked: {unlockedList.length} / {catalog.length} Badges
        </span>
      </div>

      <div className="two-col-layout">
        <section>
          <h2 style={{ marginTop: 0, marginBottom: '12px', fontSize: '1.2rem' }}>
            Achievement Badges
          </h2>
          <div className="achievements-grid">
            {catalog.map((item) => {
              const unlockedAt = unlockedMap.get(item.key);
              const isUnlocked = Boolean(unlockedAt);
              return (
                <article
                  key={item.key}
                  className={`achievement-card ${isUnlocked ? 'unlocked' : 'locked'}`}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span className={`badge ${isUnlocked ? 'badge-primary' : 'badge-neutral'}`}>
                      {item.badge}
                    </span>
                    <span className="font-heading" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                      {isUnlocked ? 'UNLOCKED' : 'LOCKED'}
                    </span>
                  </div>
                  <strong className="font-heading" style={{ fontSize: '1.05rem' }}>
                    {item.title}
                  </strong>
                  <p style={{ margin: 0, fontSize: '0.86rem', opacity: 0.9 }}>
                    {item.description}
                  </p>
                  {isUnlocked && (
                    <div style={{ fontSize: '0.75rem', opacity: 0.85, marginTop: 'auto' }}>
                      Earned {formatDateTime(unlockedAt)}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <aside className="card">
          <h2 style={{ marginTop: 0, marginBottom: '10px', fontSize: '1.2rem' }}>
            Member Profile
          </h2>
          <div className="card-muted" style={{ marginBottom: '14px', fontSize: '0.86rem' }}>
            <div><strong>Email:</strong> {activeMember.email || `${activeMember.id}@skillswap.edu`}</div>
            <div><strong>Sessions Learned:</strong> {completedLearned} completed</div>
            <div><strong>Sessions Taught:</strong> {completedTaught} completed</div>
            <div><strong>Credits:</strong> {activeMember.balance} available ({activeMember.totalEarned} earned)</div>
          </div>

          <form onSubmit={handleSaveProfile} style={{ display: 'grid', gap: '12px' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="profile-name">
                Display Name
              </label>
              <input
                id="profile-name"
                type="text"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="profile-tagline">
                Skill Tagline
              </label>
              <input
                id="profile-tagline"
                type="text"
                className="input"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="profile-bio">
                About / Learning Goals
              </label>
              <textarea
                id="profile-bio"
                className="textarea"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isAuthenticated ? 'Save Profile to Database' : 'Sign In to Edit Profile'}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
