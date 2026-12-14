import { createInitialState } from './seedData.js';

export const STORAGE_KEY = 'skillswap_platform_state_v1';
export const THEME_STORAGE_KEY = 'skillswap_theme_v1';

export function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialState(Date.now());
      saveState(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.members)) {
      const fresh = createInitialState(Date.now());
      saveState(fresh);
      return fresh;
    }
    return parsed;
  } catch {
    const fresh = createInitialState(Date.now());
    saveState(fresh);
    return fresh;
  }
}

export function saveState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function resetDemoState() {
  const fresh = createInitialState(Date.now());
  saveState(fresh);
  return fresh;
}

export function loadTheme() {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore
  }
}
