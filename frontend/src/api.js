import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  withXSRFToken: true,
  headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
});

export async function beginSession(path, payload) {
  const serverUrl = (import.meta.env.VITE_SERVER_URL || '').replace(/\/$/, '');
  await axios.get(`${serverUrl}/sanctum/csrf-cookie`, {
    withCredentials: true,
  });
  return api.post(path, payload);
}

export function apiMessage(error) {
  return error?.response?.data?.message || error?.message || 'Something went wrong. Please try again.';
}

export function unwrap(data) {
  return data?.data ?? data;
}
