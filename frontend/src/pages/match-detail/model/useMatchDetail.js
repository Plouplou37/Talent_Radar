import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { matchesApi } from '@/entities/match';
import { unwrap } from '@/features/match-upload';
import { errorMessage } from '@/shared/api';

const POLL_MS = 700;

/**
 * A match and its analysis, followed while it runs.
 *
 * The detail is read once, then again every 700 ms for as long as the match
 * is being analysed. `revealed` turns true when the analysis finished under
 * the eyes of this page: the results then make their entrance.
 */
export const useMatchDetail = (matchId, role) => {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState(null);
  // The refused request itself: a lock (402, another club's match) is told
  // apart from a failure by its status.
  const [failure, setFailure] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [starting, setStarting] = useState(false);
  const previousStatus = useRef(null);
  // An answer for a match the page has left is dropped.
  const current = useRef(matchId);
  current.current = matchId;

  const load = useCallback(async () => {
    try {
      const data = unwrap(await matchesApi.detail(matchId));
      if (current.current !== matchId) return null;
      const status = data.match.status;
      if (previousStatus.current === 'processing' && status === 'analysed') {
        setRevealed(true);
        const updated = data.players?.length || 0;
        toast.success(`Analysis complete: ${updated} ${updated === 1 ? 'card' : 'cards'} updated.`);
      }
      if (previousStatus.current === 'processing' && status === 'failed') {
        toast.error('The analysis failed.');
      }
      previousStatus.current = status;
      setDetail(data);
      setError(null);
      setFailure(null);
      return data;
    } catch (failure) {
      if (current.current === matchId) {
        setError(errorMessage(failure, 'This match could not be loaded.'));
        setFailure(failure);
      }
      return null;
    }
    // The role is what the API is told: a new one reads the match again.
  }, [matchId, role]);

  useEffect(() => {
    previousStatus.current = null;
    setDetail(null);
    setError(null);
    setFailure(null);
    setRevealed(false);
    load();
  }, [load]);

  const status = detail?.match?.status;
  useEffect(() => {
    if (status !== 'processing') return undefined;
    let cancelled = false;
    let timer = null;
    // One call at a time: the next is due 700 ms after the answer of the last.
    const tick = async () => {
      await load();
      if (!cancelled) timer = setTimeout(tick, POLL_MS);
    };
    timer = setTimeout(tick, POLL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [status, load]);

  /** Start (or start again) the analysis of this match. */
  const start = useCallback(async () => {
    setStarting(true);
    try {
      await matchesApi.analyse(matchId);
      previousStatus.current = 'processing';
      await load();
    } catch (failure) {
      toast.error(errorMessage(failure, 'The analysis could not be started.'));
    } finally {
      setStarting(false);
    }
  }, [matchId, load]);

  return { detail, error, failure, revealed, starting, start, reload: load };
};
