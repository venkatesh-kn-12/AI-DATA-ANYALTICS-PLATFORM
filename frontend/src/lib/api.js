const API_ROOT = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');
const SESSION_KEYS = ['token', 'username', 'role', 'activeFileId'];

export function clearSession() {
  SESSION_KEYS.forEach((key) => {
    sessionStorage.removeItem(key);
    // Remove data written by the old shared guest demo.
    localStorage.removeItem(key);
  });
}

export async function apiFetch(path, options = {}) {
  if (!path.startsWith('/api/v1/')) throw new Error('Invalid API path');
  const headers = new Headers(options.headers);
  const token = sessionStorage.getItem('token');
  if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(API_ROOT + path, { ...options, headers });
  if (response.status === 401 && !['/api/v1/auth/login', '/api/v1/auth/register'].includes(path)) {
    clearSession();
    if (window.location.pathname !== '/login') window.location.replace('/login');
  }
  return response;
}
