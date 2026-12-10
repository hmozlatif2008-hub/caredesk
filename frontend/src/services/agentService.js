import { api } from '../api.js';

const base = '/agents';
export const agentService = {
  list: params => api.get(base, { params }),
  get: id => api.get(`${base}/${id}`),
  create: data => api.post(base, data),
  update: (id, data) => api.put(`${base}/${id}`, data),
  pause: id => api.delete(`${base}/${id}`),
  knowledge: params => api.get('/knowledge-base', { params }),
};
