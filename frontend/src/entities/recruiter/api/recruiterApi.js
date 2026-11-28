import { api } from '@/shared/api';

const data = response => response.data;

/** The recruiter of the demo: the account, the shortlist, the package, the contact requests. */
export const recruiterApi = {
  account: () => api.get('/recruiter').then(data),
  shortlist: () => api.get('/recruiter/shortlist').then(data),
  add: playerId => api.put(`/recruiter/shortlist/${playerId}`).then(data),
  remove: playerId => api.delete(`/recruiter/shortlist/${playerId}`).then(data),

  /** A payment to make: `{order, provider, checkout_url}`. `returnUrl` is the
   *  origin of the application, which the payer comes back to. */
  checkout: (plan, returnUrl) =>
    api.post('/recruiter/checkout', { plan, return_url: returnUrl }).then(data),
  /** The "Pay" button of the demo checkout page. */
  payDemo: order => api.post(`/recruiter/checkout/${order}/pay`).then(data),
  /** The state of the order, checked with the provider; grants the package when paid. */
  confirm: order => api.get(`/recruiter/checkout/${order}`).then(data),
  resetPlan: () => api.post('/recruiter/plan/reset').then(data),

  contacts: () => api.get('/recruiter/contacts').then(data),
  requestContact: (playerId, message = '') =>
    api.post('/recruiter/contacts', { player_id: playerId, message }).then(data),
};

/** Contact requests as the player reads and answers them. */
export const contactsApi = {
  forPlayer: playerId => api.get(`/players/${playerId}/contacts`).then(data),
  respond: (id, accept) => api.post(`/contacts/${id}/respond`, { accept }).then(data),
};
