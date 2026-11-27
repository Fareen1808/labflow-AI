// Single place that talks to the backend and attaches the JWT.
export async function api(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token');
  const API_URL = import.meta.env.VITE_API_URL || '';

const res = await fetch(`${API_URL}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/auth/login') { localStorage.clear(); location.href = '/login'; }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
