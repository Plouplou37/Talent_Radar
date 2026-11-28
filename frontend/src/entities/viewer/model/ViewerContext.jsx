import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useMeta } from '@/entities/meta';
import { setApiViewer } from '@/shared/api';

const STORAGE_KEY = 'TALENT_RADAR_ROLE';

export const ROLES = [
  { key: 'recruiter', label: 'Recruiter' },
  { key: 'club', label: 'Club' },
  { key: 'player', label: 'Player' },
];

const isRole = value => ROLES.some(role => role.key === value);

// A link can pick the role: /players/1?as=club opens the page as the club.
const roleOfAddress = () => {
  try {
    const asked = new URLSearchParams(window.location.search).get('as');
    return isRole(asked) ? asked : null;
  } catch {
    return null;
  }
};

const readRole = () => {
  const role = storedRole();
  // Before the first page asks anything of the API.
  setApiViewer(role);
  return role;
};

const storedRole = () => {
  const asked = roleOfAddress();
  try {
    if (asked) {
      localStorage.setItem(STORAGE_KEY, asked);
      return asked;
    }
    const stored = localStorage.getItem(STORAGE_KEY);
    return isRole(stored) ? stored : 'recruiter';
  } catch {
    return asked || 'recruiter';
  }
};

const ViewerContext = createContext(null);

/**
 * Who is looking. The demo has no sign-in: the role is picked in the bar, and
 * each role stands for one persona (a recruiter, a club, one of its players).
 */
export const ViewerProvider = ({ children }) => {
  const { meta } = useMeta();
  const [role, setRoleState] = useState(readRole);

  const setRole = useCallback(next => {
    if (!isRole(next)) return;
    setApiViewer(next);
    setRoleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The role then lasts for this page only.
    }
  }, []);

  const value = useMemo(
    () => ({
      role,
      setRole,
      isRecruiter: role === 'recruiter',
      isClub: role === 'club',
      isPlayer: role === 'player',
      personas: meta?.personas || {},
      // What the API is told (`viewer=`): it decides what this role may read.
      viewerParam: role,
    }),
    [role, setRole, meta]
  );

  return <ViewerContext.Provider value={value}>{children}</ViewerContext.Provider>;
};

/** `{role, setRole, isRecruiter, isClub, isPlayer, personas, viewerParam}`. */
export const useViewer = () => {
  const context = useContext(ViewerContext);
  if (!context) throw new Error('useViewer must be used inside ViewerProvider');
  return context;
};
