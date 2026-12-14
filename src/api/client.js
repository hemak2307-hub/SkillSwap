const TOKEN_KEY = 'skillswap_auth_token_v2';

export function getStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}

async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  let res;
  try {
    res = await fetch(path, {
      ...options,
      headers,
    });
  } catch {
    return {
      ok: false,
      error: 'Unable to reach SkillSwap backend API. Ensure the backend server is running on port 4000.',
    };
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    return { ok: false, error: `Unexpected server response (HTTP ${res.status}).` };
  }

  if (!res.ok || !data.ok) {
    return {
      ok: false,
      status: res.status,
      error: data?.error || `Request failed (HTTP ${res.status}).`,
    };
  }

  return data;
}

export const api = {
  fetchState: () => apiRequest('/api/state', { method: 'GET' }),

  register: async (payload) => {
    const res = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.ok && res.data?.token) {
      setStoredToken(res.data.token);
    }
    return res;
  },

  login: async (payload) => {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.ok && res.data?.token) {
      setStoredToken(res.data.token);
    }
    return res;
  },

  demoLogin: async (memberId) => {
    const res = await apiRequest('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ memberId }),
    });
    if (res.ok && res.data?.token) {
      setStoredToken(res.data.token);
    }
    return res;
  },

  logout: () => {
    setStoredToken('');
  },

  updateProfile: (payload) =>
    apiRequest('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  bookSession: (payload) =>
    apiRequest('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  rescheduleBooking: (bookingId, newSlotId) =>
    apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}/reschedule`, {
      method: 'POST',
      body: JSON.stringify({ newSlotId }),
    }),

  cancelBooking: (bookingId) =>
    apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
      method: 'POST',
    }),

  completeSession: (bookingId) =>
    apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}/complete`, {
      method: 'POST',
    }),

  rateSession: (bookingId, payload) =>
    apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}/rate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createOffer: (payload) =>
    apiRequest('/api/offers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  addSlotToOffer: (offerId, startTime) =>
    apiRequest(`/api/offers/${encodeURIComponent(offerId)}/slots`, {
      method: 'POST',
      body: JSON.stringify({ startTime }),
    }),

  markNotificationsRead: () =>
    apiRequest('/api/notifications/read', {
      method: 'POST',
    }),

  resetDemo: async () => {
    const res = await apiRequest('/api/demo/reset', { method: 'POST' });
    if (res.ok && res.data?.token) {
      setStoredToken(res.data.token);
    }
    return res;
  },
};
