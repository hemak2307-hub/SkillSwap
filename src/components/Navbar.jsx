import React, { useState } from 'react';

const NAV_ITEMS = [
  { id: 'marketplace', label: 'Skill Marketplace' },
  { id: 'booking', label: 'Session Booking' },
  { id: 'sessions', label: 'My Sessions' },
  { id: 'wallet', label: 'Credit Wallet' },
  { id: 'mentor', label: 'Mentor Desk' },
  { id: 'achievements', label: 'Achievements & Profile' },
];

export default function Navbar({
  activeModule,
  onSelectModule,
  onGoHome,
  members,
  activeMember,
  isAuthenticated,
  onSwitchMember,
  onOpenAuth,
  onLogout,
  notifications,
  onMarkNotificationsRead,
  onRequestReset,
  theme,
  onToggleTheme,
}) {
  const [showNotifs, setShowNotifs] = useState(false);

  const demoMembers = members.filter((m) => m.isDemo !== false).slice(0, 4);
  const memberNotifs = notifications.filter((n) => n.memberId === activeMember.id);
  const unreadCount = memberNotifs.filter((n) => !n.read).length;

  function handleToggleNotifs() {
    const nextOpen = !showNotifs;
    setShowNotifs(nextOpen);
    if (nextOpen && unreadCount > 0 && isAuthenticated) {
      onMarkNotificationsRead(activeMember.id);
    }
  }

  return (
    <header className="app-header">
      <div className="container">
        <div className="app-header-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="brand-mark"
              onClick={onGoHome}
              title="Back to Landing Page"
            >
              <span className="brand-icon" aria-hidden="true">S</span>
              <span>SkillSwap</span>
            </button>
            <span className="roll-pill-nav">ROLL NO: 36</span>
          </div>

          <div className="header-controls">
            <div className="member-switcher" role="group" aria-label="Quick switch demo member">
              {demoMembers.map((member) => {
                const isActive = isAuthenticated && member.id === activeMember.id;
                return (
                  <button
                    key={member.id}
                    type="button"
                    className={`member-pill ${isActive ? 'active' : ''}`}
                    onClick={() => onSwitchMember(member.id)}
                  >
                    <span>{member.name}</span>
                    <span className="member-pill-credits">{member.balance} cr</span>
                  </button>
                );
              })}
            </div>

            {isAuthenticated ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span className="badge badge-accent">
                  {activeMember.name} ({activeMember.balance} cr)
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={onLogout}
                >
                  Logout
                </button>
              </div>
            ) : (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  className="btn btn-lime btn-sm"
                  onClick={() => onOpenAuth('login')}
                >
                  Login / Register
                </button>
              </div>
            )}

            <div className="notif-wrapper">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleToggleNotifs}
                aria-label="Booking notifications"
              >
                Alerts {unreadCount > 0 ? `(${unreadCount})` : ''}
              </button>

              {showNotifs && (
                <div className="notif-popover" role="dialog" aria-label="Notifications">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '8px',
                    }}
                  >
                    <strong style={{ fontSize: '0.88rem' }}>
                      Notifications for {activeMember.name}
                    </strong>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setShowNotifs(false)}
                    >
                      Close
                    </button>
                  </div>
                  {memberNotifs.length === 0 ? (
                    <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                      No notifications yet.
                    </p>
                  ) : (
                    memberNotifs.slice(0, 10).map((n) => (
                      <div key={n.id} className="notif-item">
                        <div>{n.message}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {new Date(n.createdAt).toLocaleString()}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={onToggleTheme}
            >
              {theme === 'dark' ? 'Light' : 'Dark'}
            </button>

            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={onRequestReset}
            >
              Reset Demo
            </button>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Primary modules">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-tab ${activeModule === item.id ? 'active' : ''}`}
              onClick={() => onSelectModule(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}
