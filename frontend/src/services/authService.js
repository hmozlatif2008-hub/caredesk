import { api, beginSession, unwrap } from '../api.js';

export const authService = {
  current: async () => unwrap((await api.get('/user')).data),
  login: credentials => beginSession('/login', credentials),
  register: details => beginSession('/register', details),
  logout: () => api.post('/logout'),
};
