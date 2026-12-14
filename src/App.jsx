import React, { useEffect, useState } from 'react';
import { api, getStoredToken } from './api/client.js';
import AchievementsProfile from './components/AchievementsProfile.jsx';
import AuthModal from './components/AuthModal.jsx';
import ConfirmResetModal from './components/ConfirmResetModal.jsx';
import CreditWallet from './components/CreditWallet.jsx';
import LandingPage from './components/LandingPage.jsx';
import MentorDesk from './components/MentorDesk.jsx';
import MySessions from './components/MySessions.jsx';
import Navbar from './components/Navbar.jsx';
import SessionBooking from './components/SessionBooking.jsx';
import SkillMarketplace from './components/SkillMarketplace.jsx';
import ToastStack from './components/ToastStack.jsx';
import { loadTheme, saveTheme } from './logic/storage.js';

const VALID_MODULES = [
  'marketplace',
  'wallet',
  'sessions',
  'mentor',
  'booking',
  'achievements',
];

function getInitialRoute() {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (VALID_MODULES.includes(hash)) {
    return { view: 'app', module: hash };
  }
  return { view: 'landing', module: 'marketplace' };
}

export default function App() {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [theme, setTheme] = useState(() => loadTheme());
  const initialRoute = getInitialRoute();
  const [view, setView] = useState(initialRoute.view);
  const [activeModule, setActiveModule] = useState(initialRoute.module);
  const [selectedOfferId, setSelectedOfferId] = useState('');
  const [toasts, setToasts] = useState([]);
  const [showResetModal, setShowResetModal] = useState(false);
  const [authModal, setAuthModal] = useState({ open: false, mode: 'login' });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    function handleHashChange() {
      const nextRoute = getInitialRoute();
      setView(nextRoute.view);
      setActiveModule(nextRoute.module);
    }
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  async function refreshFromDatabase() {
    setApiError('');
    const res = await api.fetchState();
    if (res.ok && res.state) {
      setState(res.state);
    } else {
      setApiError(res.error || 'Failed to load SkillSwap database.');
    }
    setLoading(false);
  }

  useEffect(() => {
    refreshFromDatabase();
  }, []);

  function addToast(type, message) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }

  function dismissToast(id) {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }

  function navigateToModule(moduleId) {
    setActiveModule(moduleId);
    setView('app');
    window.location.hash = `#/${moduleId}`;
  }

  function navigateToLanding() {
    setView('landing');
    window.location.hash = '';
  }

  function requireAuthOrPrompt() {
    if (state?.currentUser && getStoredToken()) return true;
    setAuthModal({ open: true, mode: 'login' });
    addToast('error', 'Please sign in or register first so your actions persist to your account.');
    return false;
  }

  function handleApiResult(res) {
    if (!res.ok) {
      if (res.status === 401) {
        api.logout();
        setAuthModal({ open: true, mode: 'login' });
      }
      addToast('error', res.error || 'Action failed.');
      return res;
    }
    if (res.state) {
      setState(res.state);
    }
    if (res.message) {
      addToast('success', res.message);
    }
    return res;
  }

  async function handleSwitchMember(memberId) {
    const res = await api.demoLogin(memberId);
    return handleApiResult(res);
  }

  async function handleLogin(payload) {
    const res = await api.login(payload);
    return handleApiResult(res);
  }

  async function handleRegister(payload) {
    const res = await api.register(payload);
    return handleApiResult(res);
  }

  async function handleLogout() {
    api.logout();
    await refreshFromDatabase();
    addToast('success', 'Logged out. Sign in anytime to access your saved bookings and wallet.');
  }

  function handleSelectOfferToBook(offerId) {
    setSelectedOfferId(offerId);
    navigateToModule('booking');
  }

  async function handleBookSession(payload) {
    if (!requireAuthOrPrompt()) return { ok: false, error: 'Authentication required.' };
    const res = await api.bookSession(payload);
    return handleApiResult(res);
  }

  async function handleRescheduleBooking(bookingId, newSlotId) {
    if (!requireAuthOrPrompt()) return { ok: false, error: 'Authentication required.' };
    const res = await api.rescheduleBooking(bookingId, newSlotId);
    return handleApiResult(res);
  }

  async function handleCancelBooking(bookingId) {
    if (!requireAuthOrPrompt()) return { ok: false, error: 'Authentication required.' };
    const res = await api.cancelBooking(bookingId);
    return handleApiResult(res);
  }

  async function handleCompleteSession(bookingId) {
    if (!requireAuthOrPrompt()) return { ok: false, error: 'Authentication required.' };
    const res = await api.completeSession(bookingId);
    return handleApiResult(res);
  }

  async function handleRateSession(payload) {
    if (!requireAuthOrPrompt()) return { ok: false, error: 'Authentication required.' };
    const res = await api.rateSession(payload.bookingId, {
      score: payload.score,
      comment: payload.comment,
    });
    return handleApiResult(res);
  }

  async function handleCreateOffer(payload) {
    if (!requireAuthOrPrompt()) return { ok: false, error: 'Authentication required.' };
    const res = await api.createOffer(payload);
    return handleApiResult(res);
  }

  async function handleAddSlotToOffer(payload) {
    if (!requireAuthOrPrompt()) return { ok: false, error: 'Authentication required.' };
    const res = await api.addSlotToOffer(payload.offerId, payload.startTime);
    return handleApiResult(res);
  }

  async function handleUpdateProfile(payload) {
    if (!requireAuthOrPrompt()) return { ok: false, error: 'Authentication required.' };
    const res = await api.updateProfile(payload);
    return handleApiResult(res);
  }

  async function handleMarkNotificationsRead() {
    if (!state?.currentUser) return;
    const res = await api.markNotificationsRead();
    if (res.ok && res.state) {
      setState(res.state);
    }
  }

  async function handleConfirmReset() {
    const res = await api.resetDemo();
    setShowResetModal(false);
    setSelectedOfferId('');
    return handleApiResult(res);
  }

  function handleToggleTheme() {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }

  if (loading) {
    return (
      <div className="container" style={{ padding: '64px 20px', textAlign: 'center' }}>
        <div className="card" style={{ maxWidth: '420px', margin: '0 auto' }}>
          <h2 style={{ marginTop: 0 }}>Connecting to SkillSwap Database...</h2>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            Loading persistent offers, bookings, and time-credit ledger.
          </p>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="container" style={{ padding: '64px 20px', textAlign: 'center' }}>
        <div className="card" style={{ maxWidth: '520px', margin: '0 auto' }}>
          <h2 style={{ marginTop: 0 }}>Backend Connection Required</h2>
          <p style={{ color: 'var(--text-muted)' }}>{apiError}</p>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Start the backend server with <code>npm run server</code> (port 4000), then click retry.
          </p>
          <button type="button" className="btn btn-lime" onClick={refreshFromDatabase}>
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const isAuthenticated = Boolean(state.currentUser);
  const activeMember = state.currentUser || state.members[0];
  const demoMembers = state.members.filter((m) => m.isDemo);

  return (
    <>
      {view === 'landing' ? (
        <LandingPage
          onExplore={() => navigateToModule('marketplace')}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          members={demoMembers}
        />
      ) : (
        <div>
          <Navbar
            activeModule={activeModule}
            onSelectModule={navigateToModule}
            onGoHome={navigateToLanding}
            members={state.members}
            activeMember={activeMember}
            isAuthenticated={isAuthenticated}
            onSwitchMember={handleSwitchMember}
            onOpenAuth={(mode) => setAuthModal({ open: true, mode })}
            onLogout={handleLogout}
            notifications={state.notifications}
            onMarkNotificationsRead={handleMarkNotificationsRead}
            onRequestReset={() => setShowResetModal(true)}
            theme={theme}
            onToggleTheme={handleToggleTheme}
          />

          <main className="main-content">
            <div className="container">
              {!isAuthenticated && (
                <div className="alert alert-info">
                  <span>
                    Browsing in guest preview mode (showing {activeMember.name}&apos;s sample view).
                    Sign in, register, or click any demo member above to book sessions and save changes to SQLite.
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setAuthModal({ open: true, mode: 'login' })}
                  >
                    Login / Register
                  </button>
                </div>
              )}

              {activeModule === 'marketplace' && (
                <SkillMarketplace
                  state={state}
                  activeMember={activeMember}
                  onSelectOfferToBook={handleSelectOfferToBook}
                />
              )}
              {activeModule === 'booking' && (
                <SessionBooking
                  state={state}
                  activeMember={activeMember}
                  selectedOfferId={selectedOfferId}
                  onSelectOfferId={setSelectedOfferId}
                  onBookSession={handleBookSession}
                />
              )}
              {activeModule === 'sessions' && (
                <MySessions
                  state={state}
                  activeMember={activeMember}
                  onCancelBooking={handleCancelBooking}
                  onRescheduleBooking={handleRescheduleBooking}
                  onRateSession={handleRateSession}
                />
              )}
              {activeModule === 'wallet' && (
                <CreditWallet state={state} activeMember={activeMember} />
              )}
              {activeModule === 'mentor' && (
                <MentorDesk
                  state={state}
                  activeMember={activeMember}
                  onCreateOffer={handleCreateOffer}
                  onAddSlotToOffer={handleAddSlotToOffer}
                  onCompleteSession={handleCompleteSession}
                />
              )}
              {activeModule === 'achievements' && (
                <AchievementsProfile
                  state={state}
                  activeMember={activeMember}
                  isAuthenticated={isAuthenticated}
                  onUpdateProfile={handleUpdateProfile}
                  onOpenAuth={(mode) => setAuthModal({ open: true, mode })}
                />
              )}
            </div>
          </main>
        </div>
      )}

      <AuthModal
        isOpen={authModal.open}
        initialMode={authModal.mode}
        onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onDemoLogin={handleSwitchMember}
        demoMembers={demoMembers}
      />

      <ConfirmResetModal
        isOpen={showResetModal}
        onCancel={() => setShowResetModal(false)}
        onConfirm={handleConfirmReset}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
