/**
 * Thin fetch wrapper around the PramaanVault API.
 * During development Vite proxies /api and /uploads to the Express server,
 * so relative URLs work without any configuration.
 */
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const TOKEN_KEY = 'wv_auth_token';
const ADMIN_TOKEN_KEY = 'wv_admin_token';

export function getAuthToken() {
  try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
}
export function setAuthToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* ignore */ }
}
export function getAdminToken() {
  try { return localStorage.getItem(ADMIN_TOKEN_KEY) || ''; } catch { return ''; }
}
export function setAdminToken(token) {
  try {
    if (token) localStorage.setItem(ADMIN_TOKEN_KEY, token);
    else localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch { /* ignore */ }
}
function tokenForPath(path) {
  return String(path).startsWith('/api/admin') ? getAdminToken() : getAuthToken();
}

/** Resolve a stored file path (e.g. "/uploads/x.jpg") against the API origin. */
export function fileUrl(path) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const resolved = `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;
  // /uploads is auth-protected; add token so <img> works when cookies are blocked.
  if (resolved.includes('/uploads/')) {
    const token = getAuthToken() || getAdminToken();
    if (token) {
      const sep = resolved.includes('?') ? '&' : '?';
      return `${resolved}${sep}token=${encodeURIComponent(token)}`;
    }
  }
  return resolved;
}

function notifyUnauthorized(status, path = '') {
  if (status === 401 && typeof window !== 'undefined') {
    if (String(path).startsWith('/api/admin')) setAdminToken(null);
    else setAuthToken(null);
    window.dispatchEvent(new CustomEvent('wv:unauthorized'));
  }
}

async function request(path, { method = 'GET', body, headers = {}, auth = true } = {}) {
  const config = {
    method,
    headers: { ...headers },
    credentials: 'include',
  };

  const token = auth ? tokenForPath(path) : '';
  if (token) config.headers.Authorization = `Bearer ${token}`;

  if (body !== undefined) {
    config.headers['Content-Type'] = 'application/json';
    config.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, config);
  } catch {
    throw new Error('Cannot reach the PramaanVault server. Is it running?');
  }

  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    notifyUnauthorized(response.status, path);
    const error = new Error(payload?.error || `Request failed (${response.status}).`);
    error.status = response.status;
    error.details = payload?.details;
    throw error;
  }

  return payload;
}

async function uploadImage(file, fieldName = 'bill') {
  const formData = new FormData();
  formData.append(fieldName, file, 'upload.jpg');

  const token = getAuthToken();
  let response;
  try {
    response = await fetch(`${API_BASE}/api/uploads`, {
      method: 'POST',
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
  } catch {
    throw new Error('Cannot reach the PramaanVault server. Is it running?');
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    notifyUnauthorized(response.status);
    const error = new Error(payload?.error || 'Could not upload the image.');
    error.status = response.status;
    throw error;
  }
  return payload;
}

async function uploadBill(file) {
  return uploadImage(file, 'bill');
}

export const api = {
  // Auth
  me: () => request('/api/auth/me'),
  register: async (payload) => { const data = await request('/api/auth/register', { method: 'POST', body: payload }); if (data?.token) setAuthToken(data.token); return data; },
  login: async (payload) => { const data = await request('/api/auth/login', { method: 'POST', body: payload }); if (data?.token) setAuthToken(data.token); return data; },
  logout: async () => { try { return await request('/api/auth/logout', { method: 'POST' }); } finally { setAuthToken(null); } },
  forgotPassword: (payload) => request('/api/auth/forgot-password', { method: 'POST', body: payload }),
  resetPassword: async (payload) => { const data = await request('/api/auth/reset-password', { method: 'POST', body: payload }); if (data?.token) setAuthToken(data.token); return data; },
  getNotificationSettings: () => request('/api/auth/settings'),
  updateNotificationSettings: (payload) => request('/api/auth/settings', { method: 'PUT', body: payload }),
  updateProfile: (payload) => request('/api/auth/profile', { method: 'PUT', body: payload }),
  testReminder: () => request('/api/auth/settings/test-reminder', { method: 'POST' }),
  runReminders: () => request('/api/auth/reminders/run', { method: 'POST' }),

  // Products
  listProducts: () => request('/api/products'),
  getProduct: (id) => request(`/api/products/${id}`),
  createProduct: (product) => request('/api/products', { method: 'POST', body: product }),
  updateProduct: (id, changes) => request(`/api/products/${id}`, { method: 'PUT', body: changes }),
  deleteProduct: (id) => request(`/api/products/${id}`, { method: 'DELETE' }),
  deleteSamples: () => request('/api/products/samples', { method: 'DELETE' }),
  deleteAll: () => request('/api/products', { method: 'DELETE' }),

  // Service history
  addServiceRecord: (productId, record) => request(`/api/products/${productId}/service-history`, { method: 'POST', body: record }),
  updateServiceRecord: (productId, recordId, changes) => request(`/api/products/${productId}/service-history/${recordId}`, { method: 'PUT', body: changes }),
  deleteServiceRecord: (productId, recordId) => request(`/api/products/${productId}/service-history/${recordId}`, { method: 'DELETE' }),

  // Files
  uploadBill,
  uploadImage,
};

/**
 * Hidden admin portal API. Uses the same HTTP-only cookie but every endpoint
 * is guarded by the server's requireAdmin middleware.
 */
export const adminApi = {
  login: async (payload) => { const data = await request('/api/admin/login', { method: 'POST', body: payload }); if (data?.token) setAdminToken(data.token); return data; },
  logout: async () => { try { return await request('/api/admin/logout', { method: 'POST' }); } finally { setAdminToken(null); } },
  session: () => request('/api/admin/session'),
  stats: () => request('/api/admin/stats'),
  listUsers: (search = '') => request(`/api/admin/users${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  createUser: (payload) => request('/api/admin/users', { method: 'POST', body: payload }),
  updateUser: (id, changes) => request(`/api/admin/users/${id}`, { method: 'PATCH', body: changes }),
  resetUserPassword: (id, password) => request(`/api/admin/users/${id}/reset-password`, { method: 'POST', body: { password } }),
  deleteUser: (id) => request(`/api/admin/users/${id}`, { method: 'DELETE' }),
  listProducts: ({ search = '', status = 'all' } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (status && status !== 'all') params.set('status', status);
    const query = params.toString();
    return request(`/api/admin/products${query ? `?${query}` : ''}`);
  },
  deleteProduct: (id) => request(`/api/admin/products/${id}`, { method: 'DELETE' }),
  activity: () => request('/api/admin/activity'),
};

export default api;
