export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(value) {
  return EMAIL_RE.test(String(value || '').trim());
}

export function passwordProblem(value) {
  if (typeof value !== 'string' || value.length < 8) {
    return 'Password must be at least 8 characters.';
  }
  if (value.length > 128) return 'Password is too long.';
  if (!/[a-zA-Z]/.test(value) || !/[0-9]/.test(value)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}
