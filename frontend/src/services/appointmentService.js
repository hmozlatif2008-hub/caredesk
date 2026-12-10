import { api } from '../api.js';

const base = '/rendez-vous';
export const appointmentService = {
  list: params => api.get(base, { params }),
  get: id => api.get(`${base}/${id}`),
  create: data => api.post(base, data),
  update: (id, data) => api.put(`${base}/${id}`, data),
  cancel: id => api.delete(`${base}/${id}`),
  practitioners: () => api.get('/practitioners'),
  consultationTypes: () => api.get('/consultation-types'),
};
