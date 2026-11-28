import { api, multipart } from '@/shared/api';

const data = response => response.data;

export const matchesApi = {
  /** `params`: `{club_id, status, limit}`. */
  list: params => api.get('/matches', { params }).then(data),
  /** `{match, run, players, events}`. */
  detail: id => api.get(`/matches/${id}`).then(data),
  /** `formData`: club_id, opponent, match_date, competition, home, uploaded_by, video (optional). */
  create: (formData, config = {}) =>
    api.post('/matches', formData, { ...multipart, ...config }).then(data),
  /** Starts the analysis: `{match, run}`. Follow it with `detail`. */
  analyse: id => api.post(`/matches/${id}/analyse`).then(data),
  /** The footage, for a <video> element. */
  videoUrl: id => `/api/matches/${id}/video`,
};
