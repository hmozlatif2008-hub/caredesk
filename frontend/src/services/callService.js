import { api } from '../api.js';

export const callService = {
  list: params => api.get('/appels', { params }),
  get: id => api.get(`/appels/${id}`),
};
