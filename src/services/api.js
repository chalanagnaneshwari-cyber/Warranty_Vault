/**
 * Thin fetch wrapper around the PramaanVault API.
 * During development Vite proxies /api and /uploads to the Express server,
 * so relative URLs work without any configuration.
 */
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

/** Resolve a stored file path (e.g. "/uploads/x.jpg") against the API origin. */
export function fileUrl(path) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;
}

function notifyUnauthorized(status) {
  if (status === 401 && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wv:unauthorized'));
  }
}

async function request(path, { method = 'GET', body, headers = {} } = {}) {
  const config = {
    method,
    headers: { ...headers },
    credentials: 'include',
  };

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
    notifyUnauthorized(response.status);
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

  let response;
  try {
    response = await fetch(`${API_BASE}/api/uploads`, {
      method: 'POST',
      credentials: 'include',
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
  register: (payload) => request('/api/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  forgotPassword: (payload) => request('/api/auth/forgot-password', { method: 'POST', body: payload }),
  resetPassword: (payload) => request('/api/auth/reset-password', { method: 'POST', body: payload }),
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
  login: (payload) => request('/api/admin/login', { method: 'POST', body: payload }),
  logout: () => request('/api/admin/logout', { method: 'POST' }),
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
