import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api';
import { aiScoutApi } from '../api/aiScoutApi';

/**
 * Ask the AI scout. `{search(query), result, loading, error, reset}`.
 *
 * Only the answer of the latest search is kept: one that comes back after a
 * new search started (or after `reset`) is dropped. `error` is the message to
 * show, the API's own when it gave one.
 */
export const useAiScout = () => {
  const [state, setState] = useState({ result: null, loading: false, error: null });
  const call = useRef(0);

  useEffect(
    () => () => {
      call.current += 1;
    },
    []
  );

  const search = useCallback(async query => {
    const id = ++call.current;
    setState({ result: null, loading: true, error: null });
    try {
      const result = await aiScoutApi.search(query);
      if (id === call.current) setState({ result, loading: false, error: null });
      return result;
    } catch (failure) {
      if (id === call.current) {
        setState({
          result: null,
          loading: false,
          error:
            failure?.code === 'ECONNABORTED'
              ? 'The AI scout took too long to answer. Try again in a moment.'
              : errorMessage(failure, 'The AI scout could not answer. Try again in a moment.'),
        });
      }
      return null;
    }
  }, []);

  const reset = useCallback(() => {
    call.current += 1;
    setState({ result: null, loading: false, error: null });
  }, []);

  return { ...state, search, reset };
};
