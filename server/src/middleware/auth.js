import jwt from 'jsonwebtoken';
import { AppError, asyncHandler } from '../errors.js';
import { User } from '../models/User.js';

export const AUTH_COOKIE = 'wv_token';

let warnedAboutSecret = false;

export function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (!warnedAboutSecret) {
    console.warn('[auth] JWT_SECRET is not set. Using an insecure development secret.');
    warnedAboutSecret = true;
  }
  return 'warrantyvault-development-secret-change-me';
}

export function signAuthToken(user) {
  return jwt.sign(
    { sub: String(user._id), ver: user.tokenVersion || 0 },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' },
  );
}

export function authCookieOptions(maxAge) {
  // For cross-site deployments (Vercel frontend + Render backend), browsers require
  // SameSite=None and Secure. Local dev defaults to lax/non-secure.
  const secure = process.env.COOKIE_SECURE === 'true'
    || (process.env.COOKIE_SECURE !== 'false' && process.env.NODE_ENV === 'production');
  const sameSite = process.env.COOKIE_SAMESITE || (secure ? 'none' : 'lax');
  const options = {
    httpOnly: true,
    sameSite,
    secure: sameSite === 'none' ? true : secure,
    path: '/',
  };
  if (maxAge) options.maxAge = maxAge;
  return options;
}

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const user = await resolveUser(req);
  if (!user) throw new AppError(401, 'Your session has expired. Please sign in again.');
  req.user = user;
  next();
});

/** Returns the signed-in user, or null when there is no valid session. */
export async function resolveUser(req) {
  const header = req.headers.authorization || '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  const token = req.cookies?.[AUTH_COOKIE] || bearer;

  if (!token) return null;

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret());
  } catch {
    return null;
  }

  const user = await User.findById(payload.sub);
  if (!user) return null;

  if ((payload.ver || 0) !== (user.tokenVersion || 0)) return null;

  return user;
}
