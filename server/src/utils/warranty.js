/**
 * Server-side warranty date math (mirrors the client's src/utils/dates.js).
 * Kept dependency-free so the reminder job can run in Node.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

function parseISO(iso) {
  const [year, month, day] = String(iso).split('-').map(Number);
  return new Date(Date.UTC(year, (month || 1) - 1, day || 1));
}

export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addPeriod(purchaseISO, value, unit) {
  const [year, month, day] = String(purchaseISO).split('-').map(Number);
  const date = new Date(Date.UTC(year, (month || 1) - 1, day || 1));
  const amount = Number(value) || 0;

  if (unit === 'days') date.setUTCDate(date.getUTCDate() + amount);
  else if (unit === 'months') date.setUTCMonth(date.getUTCMonth() + amount);
  else date.setUTCFullYear(date.getUTCFullYear() + amount);

  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysUntilExpiry(product, fromISO = todayISO()) {
  const expiry = addPeriod(product.purchaseDate, product.warrantyValue, product.warrantyUnit);
  const days = Math.round((parseISO(expiry) - parseISO(fromISO)) / DAY_MS);
  return { expiryDate: expiry, daysRemaining: days };
}

export function formatDate(iso) {
  if (!iso) return '—';
  const date = parseISO(iso);
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(date);
}
