const BASE = '/api';

async function req(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Network error' }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

export const api = {
  createUser: (name) => req('POST', '/users', { name }),
  getUser: (id) => req('GET', `/users/${id}`),
  saveLog: (userId, data) => req('POST', `/logs/${userId}`, data),
  getLogs: (userId, days = 14) => req('GET', `/logs/${userId}?days=${days}`),
  getLog: (userId, date) => req('GET', `/logs/${userId}/${date}`),
  getScore: (userId) => req('GET', `/score/${userId}`),
  getScoreHistory: (userId) => req('GET', `/score/${userId}/history`),
  getInsights: (userId) => req('GET', `/insights/${userId}`),
};
