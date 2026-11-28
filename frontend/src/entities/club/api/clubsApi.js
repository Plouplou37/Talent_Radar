import { api } from '@/shared/api';

const data = response => response.data;

export const clubsApi = {
  list: () => api.get('/clubs').then(data),
  /** `{club, squad, matches}`. */
  detail: id => api.get(`/clubs/${id}`).then(data),
};
