import { User } from './models/User.js';

/**
 * Ensures the hidden admin portal always has at least one usable account.
 *
 * Configure in server/.env:
 *   ADMIN_EMAIL=you@example.com
 *   ADMIN_PASSWORD=YourStrongPassword123
 *   ADMIN_EMAILS=second@example.com,third@example.com   (optional, promote existing accounts)
 *
 * If the email already exists it is promoted to admin (its password is left alone).
 * If it does not exist, it is created with ADMIN_PASSWORD.
 */
export async function ensureAdminAccount() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const extraEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

  if (!email && !extraEmails.length) {
    const existingAdmins = await User.countDocuments({ role: 'admin' });
    if (!existingAdmins) {
      console.warn('[admin] No ADMIN_EMAIL configured and no admin account exists. The hidden /admin portal has no one to sign in.');
    }
    return null;
  }

  let primary = null;

  if (email) {
    let user = await User.findOne({ email });
    if (!user) {
      if (password.length < 8) {
        console.warn('[admin] ADMIN_PASSWORD is missing or shorter than 8 characters. Could not create the admin account.');
      } else {
        user = new User({
          name: 'Vault Admin',
          email,
          role: 'admin',
          status: 'active',
        });
        await user.setPassword(password);
        await user.save();
        console.log(`[admin] created admin account ${email}`);
      }
    } else if (user.role !== 'admin' || user.status !== 'active') {
      user.role = 'admin';
      user.status = 'active';
      await user.save();
      console.log(`[admin] promoted existing account ${email} to admin`);
    }
    primary = user || null;
  }

  for (const extraEmail of extraEmails) {
    if (extraEmail === email) continue;
    const user = await User.findOne({ email: extraEmail });
    if (!user) {
      console.warn(`[admin] ADMIN_EMAILS entry not found, skipped: ${extraEmail}`);
      continue;
    }
    if (user.role !== 'admin' || user.status !== 'active') {
      user.role = 'admin';
      user.status = 'active';
      await user.save();
      console.log(`[admin] promoted account ${extraEmail} to admin`);
    }
  }

  return primary;
}
