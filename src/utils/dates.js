const DAY_MS = 24 * 60 * 60 * 1000;

/** Number of days before a warranty is treated as "expiring soon". */
export const SOON_THRESHOLD_DAYS = 60;

export function parseDate(iso) {
  const [year, month, day] = String(iso).split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function toISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayISO() {
  return toISO(new Date());
}

export function offsetDateISO(days) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return toISO(date);
}

export function addPeriod(purchaseISO, value, unit) {
  const date = parseDate(purchaseISO);
  const amount = Number(value) || 0;

  if (unit === 'days') date.setDate(date.getDate() + amount);
  else if (unit === 'months') date.setMonth(date.getMonth() + amount);
  else date.setFullYear(date.getFullYear() + amount);

  return toISO(date);
}

export function daysBetween(startISO, endISO) {
  return Math.round((parseDate(endISO) - parseDate(startISO)) / DAY_MS);
}

export function daysUntil(iso) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((parseDate(iso) - today) / DAY_MS);
}

const STATUS_META = {
  valid: { status: 'valid', label: 'Valid', tone: 'green' },
  soon: { status: 'soon', label: 'Expiring soon', tone: 'amber' },
  expired: { status: 'expired', label: 'Expired', tone: 'red' },
};

export function getWarrantyInfo(product) {
  const expiryDate = product.expiryDate || addPeriod(
    product.purchaseDate,
    product.warrantyValue,
    product.warrantyUnit,
  );
  const daysRemaining = daysUntil(expiryDate);

  let info;
  if (daysRemaining < 0) info = STATUS_META.expired;
  else if (daysRemaining <= SOON_THRESHOLD_DAYS) info = STATUS_META.soon;
  else info = STATUS_META.valid;

  const totalDays = Math.max(1, daysBetween(product.purchaseDate, expiryDate));
  const elapsedDays = Math.max(0, -daysBetween(todayISO(), product.purchaseDate));
  const progress = Math.min(100, Math.max(0, (elapsedDays / totalDays) * 100));

  return {
    expiryDate,
    daysRemaining,
    progress: Math.round(progress),
    ...info,
  };
}

export function formatDate(iso, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-US', options).format(parseDate(iso));
}

export function formatRemaining(days) {
  if (days === 0) return 'Expires today';
  if (days === 1) return '1 day left';
  if (days > 1) return `${days} days left`;
  if (days === -1) return 'Expired 1 day ago';
  return `Expired ${Math.abs(days)} days ago`;
}

export function monthKey(iso) {
  const date = parseDate(iso);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}
