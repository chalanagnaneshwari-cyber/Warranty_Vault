import { Product } from './models/Product.js';
import { User } from './models/User.js';
import { sendWarrantyReminderEmail, mailIsConfigured } from './mailer.js';
import { daysUntilExpiry, todayISO } from './utils/warranty.js';

const DEFAULT_DAYS = [9, 2, 1]; // 9 days = "1 week and 2 days" before

function normalizeDays(days) {
  const source = Array.isArray(days) && days.length ? days : DEFAULT_DAYS;
  const cleaned = source
    .map((d) => Number(d))
    .filter((d) => Number.isFinite(d) && d >= 0 && d <= 365)
    .map((d) => Math.round(d));
  return [...new Set(cleaned)].sort((a, b) => b - a);
}

function labelForDays(days) {
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === 7) return 'in 1 week';
  if (days === 9) return 'in 1 week and 2 days';
  if (days % 7 === 0) return `in ${days / 7} week${days / 7 === 1 ? '' : 's'}`;
  if (days > 7) {
    const weeks = Math.floor(days / 7);
    const rem = days % 7;
    return `in ${weeks} week${weeks === 1 ? '' : 's'} and ${rem} day${rem === 1 ? '' : 's'}`;
  }
  return `in ${days} days`;
}

/**
 * Sends expiry reminders for products due in the configured windows.
 * Safe to call repeatedly: each (product, day) pair is recorded after sending.
 */
export async function runExpiryReminders({ force = false } = {}) {
  if (!mailIsConfigured()) {
    return { sent: 0, skipped: 0, reason: 'smtp-not-configured' };
  }

  const today = todayISO();
  const users = await User.find({}).select('name email notificationEmail expiryRemindersEnabled reminderDays');
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const user of users) {
    const enabled = user.expiryRemindersEnabled !== false;
    const to = (user.notificationEmail || user.email || '').trim();
    if (!enabled || !to) continue;

    const daysList = normalizeDays(user.reminderDays);
    const maxDay = Math.max(...daysList, 0);

    // Only products that could be inside any reminder window.
    const products = await Product.find({ owner: user._id });
    for (const product of products) {
      const { expiryDate, daysRemaining } = daysUntilExpiry(product, today);
      if (daysRemaining < 0 || daysRemaining > maxDay) continue;
      if (!daysList.includes(daysRemaining)) continue;

      const alreadySent = Array.isArray(product.reminderSentDays)
        && product.reminderSentDays.includes(daysRemaining);
      if (alreadySent && !force) {
        skipped += 1;
        continue;
      }

      try {
        const ok = await sendWarrantyReminderEmail({
          to,
          name: user.name,
          product: {
            name: product.name,
            brand: product.brand,
            category: product.category,
            recordType: product.recordType,
            expiryDate,
            daysRemaining,
            label: labelForDays(daysRemaining),
          },
        });

        if (ok) {
          await Product.updateOne(
            { _id: product._id },
            { $addToSet: { reminderSentDays: daysRemaining } },
          );
          sent += 1;
          console.log(`[reminders] sent ${daysRemaining}-day reminder for "${product.name}" to ${to}`);
        }
      } catch (error) {
        failed += 1;
        console.error(`[reminders] failed for product ${product._id}:`, error.message);
      }
    }
  }

  return { sent, skipped, failed, reason: null };
}

/** Runs the reminder check once per day (and once on startup). */
export function startReminderScheduler() {
  const enabled = process.env.REMINDERS_ENABLED !== 'false';
  if (!enabled) {
    console.log('[reminders] disabled (REMINDERS_ENABLED=false)');
    return () => {};
  }

  let running = false;
  const tick = async (label) => {
    if (running) return;
    running = true;
    try {
      const result = await runExpiryReminders();
      if (result.reason === 'smtp-not-configured') {
        console.log('[reminders] SMTP not configured — email reminders skipped (configure SMTP_* in server/.env).');
      } else if (result.sent || result.skipped) {
        console.log(`[reminders] ${label}: sent=${result.sent} skipped=${result.skipped}`);
      }
    } catch (error) {
      console.error('[reminders] check failed:', error.message);
    } finally {
      running = false;
    }
  };

  // Run shortly after startup so newly-due items are caught.
  const startupTimer = setTimeout(() => tick('startup'), 5000);
  // Then check every 6 hours (idempotent, so safe to run often).
  const interval = setInterval(() => tick('scheduled'), 6 * 60 * 60 * 1000);

  return () => {
    clearTimeout(startupTimer);
    clearInterval(interval);
  };
}
