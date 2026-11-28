import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { errorMessage } from '@/shared/api';
import { recruiterApi } from '../api/recruiterApi';

const RecruiterContext = createContext(null);

/**
 * The recruiter's account (the package, the shortlist), and whether the
 * upgrade dialog is open: any screen can open it.
 */
export const RecruiterProvider = ({ children }) => {
  const [account, setAccount] = useState(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const refresh = useCallback(
    () =>
      recruiterApi
        .account()
        .then(next => {
          setAccount(next);
          return next;
        })
        .catch(() => null),
    []
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  const inShortlist = useCallback(
    playerId => Boolean(account?.shortlist?.includes(Number(playerId))),
    [account]
  );

  const toggleShortlist = useCallback(
    async playerId => {
      const listed = Boolean(account?.shortlist?.includes(Number(playerId)));
      try {
        const next = listed
          ? await recruiterApi.remove(playerId)
          : await recruiterApi.add(playerId);
        setAccount(next);
        toast.success(listed ? 'Removed from your shortlist' : 'Added to your shortlist');
        return !listed;
      } catch (error) {
        toast.error(errorMessage(error, 'The shortlist could not be changed'));
        return listed;
      }
    },
    [account]
  );

  const openUpgrade = useCallback(() => setUpgradeOpen(true), []);
  const closeUpgrade = useCallback(() => setUpgradeOpen(false), []);

  const value = useMemo(
    () => ({
      account,
      isPro: account?.plan === 'pro',
      inShortlist,
      toggleShortlist,
      refresh,
      upgradeOpen,
      openUpgrade,
      closeUpgrade,
    }),
    [account, inShortlist, toggleShortlist, refresh, upgradeOpen, openUpgrade, closeUpgrade]
  );

  return <RecruiterContext.Provider value={value}>{children}</RecruiterContext.Provider>;
};

/** `{account, isPro, inShortlist(id), toggleShortlist(id), refresh(), upgradeOpen, openUpgrade(), closeUpgrade()}`. */
export const useRecruiter = () => {
  const context = useContext(RecruiterContext);
  if (!context) throw new Error('useRecruiter must be used inside RecruiterProvider');
  return context;
};
