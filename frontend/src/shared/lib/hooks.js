import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Run an async function and follow it: `{data, error, loading, reload}`.
 *
 * It runs again when `deps` change. `data` is then emptied until the new
 * answer is there, unless `keep` is set (a list being filtered keeps what it
 * shows meanwhile). `reload()` runs it again in place: `data` stays, `loading`
 * does not come back.
 */
export const useAsync = (fn, deps = [], { keep = false } = {}) => {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const latest = useRef(fn);
  latest.current = fn;
  const call = useRef(0);

  const run = useCallback(silent => {
    const id = ++call.current;
    if (!silent) {
      setState(previous => ({
        data: keep ? previous.data : null,
        error: null,
        loading: true,
      }));
    }
    return Promise.resolve()
      .then(() => latest.current())
      .then(data => {
        if (id === call.current) setState({ data, error: null, loading: false });
        return data;
      })
      .catch(error => {
        if (id === call.current) {
          setState(previous => ({
            data: silent ? previous.data : null,
            error,
            loading: false,
          }));
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    run(false);
    // An answer that comes after the page has moved on is dropped.
    return () => {
      call.current += 1;
    };
  }, [run]);

  const reload = useCallback(() => run(true), [run]);

  return { ...state, reload };
};

/**
 * Call `callback` every `intervalMs` while `enabled`. A call still running
 * when the next one is due is not doubled.
 */
export const usePolling = (callback, intervalMs, enabled = true) => {
  const latest = useRef(callback);
  latest.current = callback;

  useEffect(() => {
    if (!enabled) return undefined;
    let busy = false;
    const timer = setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        await latest.current();
      } catch {
        // The next tick tries again.
      } finally {
        busy = false;
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs, enabled]);
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * A number that counts up (or down) to `target`, from `from` the first time
 * and from where it stands afterwards. Returns a whole number.
 */
export const useCountUp = (target, { from, duration = 900 } = {}) => {
  const goal = Number.isFinite(target) ? target : 0;
  const start = Number.isFinite(from) ? from : goal;
  const [value, setValue] = useState(start);
  const shown = useRef(start);

  useEffect(() => {
    const origin = shown.current;
    if (origin === goal || prefersReducedMotion() || duration <= 0) {
      shown.current = goal;
      setValue(goal);
      return undefined;
    }
    let frame;
    const began = performance.now();
    const settle = () => {
      shown.current = goal;
      setValue(goal);
    };
    const tick = now => {
      const progress = Math.min(1, (now - began) / duration);
      if (progress >= 1) {
        settle();
        return;
      }
      const eased = 1 - (1 - progress) ** 3;
      const current = origin + (goal - origin) * eased;
      shown.current = current;
      setValue(current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // A tab in the background gets no frame: the number still ends on its value.
    const timer = setTimeout(settle, duration + 200);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [goal, duration]);

  return Math.round(value);
};

/** The value, once it has stopped changing for `delay` ms. */
export const useDebounce = (value, delay = 300) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
};
