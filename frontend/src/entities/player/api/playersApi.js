import { api } from '@/shared/api';

const data = response => response.data;

export const playersApi = {
  /** `params`: `{viewer, sport, position, region, q, min_overall, max_age, sort, club_id}`. */
  list: params => api.get('/players', { params }).then(data),
  /** `params`: `{viewer}`. Returns `{player, history, season, matches, highlights, rank, locked, contact}`. */
  profile: (id, params) => api.get(`/players/${id}`, { params }).then(data),
  /** The player's consent to be seen by recruiters. */
  setVisibility: (id, visible) => api.patch(`/players/${id}/visibility`, { visible }).then(data),
  /** The contact requests a player has received. */
  contacts: id => api.get(`/players/${id}/contacts`).then(data),
};
