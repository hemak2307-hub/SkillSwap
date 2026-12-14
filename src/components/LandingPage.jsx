import React, { Suspense, lazy } from 'react';

const HeroWorkspace3D = lazy(() => import('./three/HeroWorkspace3D.jsx'));

const DEFAULT_MEMBERS = [
  { id: 'raj', name: 'Raj', tagline: 'Full-Stack & Python Peer Mentor', balance: 10 },
  { id: 'priya', name: 'Priya', tagline: 'UI/UX Design & Communication Coach', balance: 10 },
  { id: 'arun', name: 'Arun', tagline: 'Data Science & Applied Math Guide', balance: 10 },
  { id: 'sneha', name: 'Sneha', tagline: 'Languages, Music & Career Mentor', balance: 10 },
];

export default function LandingPage({ onExplore, theme, onToggleTheme, members = DEFAULT_MEMBERS }) {
  return (
    <div className="landing-wrapper">
      <header className="landing-header">
        <div className="container landing-header-inner">
          <div className="brand-mark">
            <span className="brand-icon" aria-hidden="true">S</span>
            <span>SkillSwap</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <div className="roll-stamp" data-testid="roll-number-box">
              ROLL NO: 36
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </button>
          </div>
        </div>
      </header>

      <main style={{ flex: 1 }}>
        <section className="landing-hero-section">
          <div className="container">
            <div className="landing-hero-grid">
              <div>
                <span className="hero-eyebrow">Peer Skill Exchange &amp; Time-Credit Platform</span>
                <h1 className="hero-oversized-title">
                  Your Skills Are Someone Else&apos;s{' '}
                  <span className="superpower-highlight">Superpower.</span>
                </h1>
                <p className="hero-lead">
                  SkillSwap is a peer-to-peer learning community where students trade hours of
                  practical knowledge instead of money. Teach what you already know, earn verified
                  time credits, and book 1-on-1 sessions held safely in escrow.
                </p>

                <div className="hero-tagline-pill">
                  Teach one hour. Learn one hour. Keep every credit honest.
                </div>

                <div className="hero-cta-row">
                  <button
                    type="button"
                    className="btn btn-lime btn-lg"
                    onClick={onExplore}
                  >
                    Explore SkillSwap &rarr;
                  </button>
                  <div className="roll-stamp">ROLL NO: 36</div>
                </div>
              </div>

              <aside style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <Suspense
                  fallback={
                    <div className="hero-3d-frame" style={{ minHeight: '355px' }}>
                      <span className="badge badge-accent">Loading 3D Learning Studio...</span>
                    </div>
                  }
                >
                  <HeroWorkspace3D />
                </Suspense>

                <div className="exchange-loop-card" aria-label="Learner Escrow Mentor exchange loop" style={{ padding: '18px 22px' }}>
                  <div className="loop-header" style={{ marginBottom: '12px' }}>
                    <span
                      className="badge"
                      style={{
                        backgroundColor: 'var(--coral)',
                        color: 'var(--plum)',
                        borderColor: 'var(--coral)',
                      }}
                    >
                      Time-Credit Loop
                    </span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--cream)' }}>
                      SQLite Escrow &bull; Zero Loss
                    </span>
                  </div>

                  <div className="loop-nodes" style={{ marginBottom: '12px' }}>
                    <div className="loop-node">
                      <div className="loop-node-title">Learner</div>
                      <div className="loop-node-sub">Books 7-day slot</div>
                    </div>
                    <div className="loop-arrow" aria-hidden="true">&rarr;</div>
                    <div className="loop-node escrow">
                      <div className="loop-node-title">Escrow</div>
                      <div className="loop-node-sub">Holds credits safely</div>
                    </div>
                    <div className="loop-arrow" aria-hidden="true">&rarr;</div>
                    <div className="loop-node">
                      <div className="loop-node-title">Mentor</div>
                      <div className="loop-node-sub">Paid on completion</div>
                    </div>
                  </div>

                  <div
                    style={{
                      borderTop: '1px solid rgba(245, 235, 221, 0.22)',
                      paddingTop: '10px',
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '10px',
                      fontSize: '0.82rem',
                      color: 'var(--cream)',
                    }}
                  >
                    <div>
                      <strong style={{ color: 'var(--lime)' }}>&ge; 2h Cancel:</strong> 100% Refund
                    </div>
                    <div>
                      <strong style={{ color: 'var(--coral)' }}>&lt; 2h Cancel:</strong> 50% + Reserve
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </section>

        <section className="members-showcase">
          <div className="container">
            <div style={{ textAlign: 'center', marginBottom: '10px' }}>
              <span className="badge badge-primary">Instant Demo Switching &bull; No Login Required</span>
              <h2 style={{ margin: '10px 0 4px', fontSize: '1.65rem' }}>
                Meet Your Four Peer Mentors
              </h2>
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.94rem' }}>
                Hover any card to inspect. Switch freely between Raj, Priya, Arun, and Sneha inside the app.
              </p>
            </div>

            <div className="tilted-deck">
              {members.map((member) => (
                <article key={member.id} className="member-tilt-card">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '10px',
                    }}
                  >
                    <span
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '50%',
                        backgroundColor: 'var(--plum)',
                        color: 'var(--lime)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: 'var(--font-heading)',
                        fontWeight: 700,
                      }}
                    >
                      {member.name[0]}
                    </span>
                    <span className="badge badge-neutral" style={{ backgroundColor: 'var(--white)', color: 'var(--plum)', borderColor: 'var(--plum)' }}>
                      {member.balance} Credits
                    </span>
                  </div>
                  <h3 style={{ margin: '0 0 4px', fontSize: '1.15rem', color: 'var(--plum)' }}>
                    {member.name}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--plum-soft)' }}>
                    {member.tagline}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="chapters-section">
          <div className="container">
            <div style={{ marginBottom: '22px' }}>
              <span className="badge badge-accent">How It Works</span>
              <h2 style={{ margin: '10px 0 4px', fontSize: '1.75rem' }}>
                Three Honest Chapters of Peer Exchange
              </h2>
            </div>

            <div className="chapters-zigzag">
              <div className="chapter-row left">
                <article className="chapter-card">
                  <div className="chapter-num">01</div>
                  <div>
                    <h3 style={{ margin: '0 0 6px', fontSize: '1.2rem' }}>
                      Pick a Skill &amp; Lock Credits in Escrow
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-muted)' }}>
                      Browse 12+ peer-led sessions across programming, design, math, music, and
                      career prep. Choose an open slot in the next 7 days — credits move immediately
                      into protected escrow.
                    </p>
                  </div>
                </article>
                <div className="chapter-aside-note">
                  Validation protects every learner: no self-booking, no past dates, no overlapping
                  sessions, and max 3 active bookings at once.
                </div>
              </div>

              <div className="chapter-row right">
                <article className="chapter-card">
                  <div className="chapter-num">02</div>
                  <div>
                    <h3 style={{ margin: '0 0 6px', fontSize: '1.2rem' }}>
                      Learn Together &amp; Release Mentor Payout
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-muted)' }}>
                      Once the session finishes, the mentor marks it completed from Mentor Desk.
                      Escrow transfers directly to the mentor&apos;s wallet, unlocking a 1–5 star
                      learner rating.
                    </p>
                  </div>
                </article>
                <div className="chapter-aside-note">
                  Duplicate completions and repeat ratings are strictly blocked, keeping the mentor
                  leaderboard earned and accurate.
                </div>
              </div>

              <div className="chapter-row left">
                <article className="chapter-card">
                  <div className="chapter-num">03</div>
                  <div>
                    <h3 style={{ margin: '0 0 6px', fontSize: '1.2rem' }}>
                      Fair Refunds &amp; Transparent Reserve
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-muted)' }}>
                      Plans change? Cancel at least 2 hours early for a 100% credit refund and
                      instant slot release. Late cancellations (&lt;2 hours) refund 50% rounded
                      down while tracking the remainder in the Cancellation Reserve.
                    </p>
                  </div>
                </article>
                <div className="chapter-aside-note">
                  Total platform credits remain balanced at 40/40 at every moment — inspectable in
                  Credit Wallet or exported to CSV.
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="container">
          <strong>SkillSwap</strong> &bull; Teach one hour. Learn one hour. Keep every credit honest. &bull;{' '}
          <strong>Roll Number: 36</strong>
        </div>
      </footer>
    </div>
  );
}
