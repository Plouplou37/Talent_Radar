import { api } from '@/shared/api';

// The model reads the brief, then the cards are searched and ranked: it can
// take 5 to 20 seconds. Past this, the request is given up.
const TIMEOUT_MS = 60000;

export const aiScoutApi = {
  /**
   * A brief in plain words (3 to 500 characters) turned into filters, then
   * the ranked players. Returns `{query, summary, model, filters, applied,
   * relaxed, players}`; each player carries its `ai_reason` (or null).
   */
  search: query =>
    api
      .post('/recruiter/ai-search', { query }, { timeout: TIMEOUT_MS })
      .then(response => response.data),
};
