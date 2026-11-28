import { useEffect, useState } from 'react';

/** The seconds since the component came on screen. */
export const useElapsed = () => {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const began = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - began) / 1000)), 250);
    return () => clearInterval(timer);
  }, []);
  return seconds;
};

/** 75 -> '1:15'. */
export const formatElapsed = seconds =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
