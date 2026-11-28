import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, errorMessage } from '@/shared/api';
import { BRAND } from '@/shared/config';
import { Button, LoadingSpinner } from '@/shared/ui';

const MetaContext = createContext(null);

/**
 * What the application needs before it shows anything: the sports (their
 * attributes, positions, statistics and events), the personas of the demo,
 * the packages. Read once from /api/meta; the pages render once it is there.
 */
export const MetaProvider = ({ children }) => {
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    api
      .get('/meta')
      .then(response => {
        if (!cancelled) setMeta(response.data);
      })
      .catch(failure => {
        if (!cancelled) setError(errorMessage(failure, 'The server cannot be reached.'));
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const sportOf = useCallback(
    key => meta?.sports?.find(sport => sport.key === key) || null,
    [meta]
  );

  const value = useMemo(() => ({ meta, loading: !meta, sportOf }), [meta, sportOf]);

  if (!meta) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-lg font-bold tracking-tight text-content">{BRAND.name}</p>
        {error ? (
          <>
            <p className="max-w-sm text-sm text-content-secondary">
              {error} Start the backend, then try again.
            </p>
            <Button variant="secondary" onClick={() => setAttempt(count => count + 1)}>
              Try again
            </Button>
          </>
        ) : (
          <LoadingSpinner label="Loading" />
        )}
      </div>
    );
  }

  return <MetaContext.Provider value={value}>{children}</MetaContext.Provider>;
};

/** `{meta, loading, sportOf(key)}`. */
export const useMeta = () => {
  const context = useContext(MetaContext);
  if (!context) throw new Error('useMeta must be used inside MetaProvider');
  return context;
};
