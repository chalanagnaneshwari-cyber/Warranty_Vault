const KEY = 'wv-theme';
export const THEMES = ['light', 'dark', 'system'];

export function getStoredTheme() {
  try {
    const v = localStorage.getItem(KEY);
    return THEMES.includes(v) ? v : 'system';
  } catch { return 'system'; }
}

export function resolveTheme(theme) {
  if (theme === 'system') {
    try { return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; }
    catch { return 'light'; }
  }
  return theme === 'dark' ? 'dark' : 'light';
}

export function applyTheme(theme) {
  const resolved = resolveTheme(theme);
  const root = document.documentElement;
  root.setAttribute('data-theme', resolved);
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', resolved === 'dark' ? '#0f172a' : '#f4f6fb');
  return resolved;
}

export function setTheme(theme) {
  const next = THEMES.includes(theme) ? theme : 'system';
  try { localStorage.setItem(KEY, next); } catch {}
  applyTheme(next);
  return next;
}

export function initTheme() {
  const theme = getStoredTheme();
  applyTheme(theme);
  try {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => { if (getStoredTheme() === 'system') applyTheme('system'); };
    if (mq.addEventListener) mq.addEventListener('change', handler);
    else if (mq.addListener) mq.addListener(handler);
  } catch {}
  return theme;
}
