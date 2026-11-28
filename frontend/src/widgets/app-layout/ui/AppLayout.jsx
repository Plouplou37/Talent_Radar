import {
  ArrowPathIcon,
  ArrowUturnLeftIcon,
  Bars3Icon,
  EllipsisVerticalIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { contactsApi, recruiterApi, useRecruiter } from '@/entities/recruiter';
import { useViewer } from '@/entities/viewer';
import { RoleSwitch } from '@/features/role-switch';
import { UpgradeModal } from '@/features/upgrade';
import { api, errorMessage } from '@/shared/api';
import { BRAND } from '@/shared/config';
import { Badge, Button, EngineBadge, Modal, menu } from '@/shared/ui';
import { PartnersFooter } from './PartnersFooter';

/** The links of the bar, for each role. */
const navigationFor = (role, personas) => {
  if (role === 'club') {
    return [
      { name: 'My club', href: `/clubs/${personas.club_id}` },
      { name: 'Matches', href: '/matches' },
      { name: 'Upload a match', href: '/matches/new' },
      { name: 'Players', href: '/discover' },
    ];
  }
  if (role === 'player') {
    return [
      { name: 'My card', href: `/players/${personas.player_id}` },
      { name: 'Matches', href: '/matches' },
      { name: 'Upload a match', href: '/matches/new' },
      { name: 'Requests', href: '/contacts', counter: 'pending' },
    ];
  }
  return [
    { name: 'Discover', href: '/discover' },
    { name: 'Shortlist', href: '/shortlist' },
    { name: 'Contacts', href: '/contacts' },
    { name: 'Pricing', href: '/pricing' },
  ];
};

/** The number on a link: the requests waiting for the player's answer. */
const NavCounter = ({ count }) =>
  count > 0 ? (
    <span
      className="ml-1.5 inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold leading-none text-content-inverse tabular-nums"
      aria-label={`${count} waiting for your answer`}
    >
      {count}
    </span>
  ) : null;

const Logo = ({ onClick }) => (
  <Link
    to="/"
    onClick={onClick}
    className="flex shrink-0 items-center gap-2 text-base font-extrabold tracking-tight text-content"
  >
    <img src={BRAND.mark} alt="" className="h-6 w-auto" />
    {BRAND.name}
  </Link>
);

const AppLayout = () => {
  const location = useLocation();
  const { role, isRecruiter, personas } = useViewer();
  const { account, isPro, refresh, upgradeOpen, openUpgrade, closeUpgrade } = useRecruiter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoMenuOpen, setDemoMenuOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [pending, setPending] = useState(0);
  const demoMenuRef = useRef(null);

  // The player is told a request is waiting: read again on every page, so an
  // answer given on the requests page is counted at once.
  useEffect(() => {
    const playerId = personas?.player_id;
    if (role !== 'player' || !playerId) {
      setPending(0);
      return undefined;
    }
    let live = true;
    contactsApi
      .forPlayer(playerId)
      .then(requests => {
        if (live) setPending(requests.filter(request => request.status === 'pending').length);
      })
      .catch(() => live && setPending(0));
    return () => {
      live = false;
    };
  }, [role, personas?.player_id, location.pathname]);

  const counts = { pending };

  const navigation = useMemo(() => navigationFor(role, personas), [role, personas]);

  // A page under a link lights it up: a match under "Matches", a profile
  // under the list of players.
  const isActive = href => {
    const path = location.pathname;
    if (path === href) return true;
    if (href === '/matches') return path.startsWith('/matches/') && path !== '/matches/new';
    if (href === '/discover') {
      return path.startsWith('/players/') && !navigation.some(item => item.href === path);
    }
    return false;
  };

  const closeMenus = () => {
    setMobileMenuOpen(false);
    setDemoMenuOpen(false);
  };

  // Close the demo menu when clicking outside.
  useEffect(() => {
    if (!demoMenuOpen) return undefined;
    const onClick = event => {
      if (demoMenuRef.current && !demoMenuRef.current.contains(event.target)) {
        setDemoMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [demoMenuOpen]);

  // A new page closes the panels.
  useEffect(() => {
    setMobileMenuOpen(false);
    setDemoMenuOpen(false);
  }, [location.pathname]);

  const resetDemo = async () => {
    setResetting(true);
    try {
      await api.post('/demo/reset');
      // Everything on screen is stale: start again from the home page.
      window.location.assign('/');
    } catch (error) {
      toast.error(errorMessage(error, 'The demo could not be reset'));
      setResetting(false);
    }
  };

  const backToFree = async () => {
    closeMenus();
    try {
      await recruiterApi.resetPlan();
      await refresh();
      // The profiles on screen were read with the package: read them again.
      window.location.reload();
    } catch (error) {
      toast.error(errorMessage(error, 'The plan could not be changed'));
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* The bar at the top, full width */}
      <nav className="fixed top-0 inset-x-0 z-40 h-(--navbar-height) border-b border-border nav-bg">
        <div className="mx-auto max-w-[100rem] h-full flex items-center gap-4 px-4 sm:px-6 lg:px-8">
          <Logo onClick={closeMenus} />

          {/* Desktop links */}
          <div className="hidden lg:flex flex-1 min-w-0 items-center gap-1">
            {navigation.map(item => (
              <Link
                key={item.name}
                to={item.href}
                data-active={isActive(item.href)}
                className="nav-link inline-flex items-center"
              >
                {item.name}
                {item.counter && <NavCounter count={counts[item.counter]} />}
              </Link>
            ))}
          </div>

          <div className="flex-1 lg:hidden" />

          <div className="flex items-center gap-2 shrink-0">
            {/* The badge sets its own display: the wrapper hides it on small screens. */}
            <span className="hidden xl:inline-flex">
              <EngineBadge />
            </span>

            {isRecruiter &&
              account &&
              (isPro ? (
                <span className="hidden sm:inline-flex">
                  <Badge variant="brand">Scout Pro</Badge>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={openUpgrade}
                  className="hidden sm:inline-flex rounded-full focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent-blue/60"
                  title="See what Scout Pro adds"
                >
                  <Badge variant="neutral">Free plan</Badge>
                </button>
              ))}

            <RoleSwitch className="hidden sm:flex" />

            {/* The demo's own controls */}
            <div className="relative" ref={demoMenuRef}>
              <button
                type="button"
                onClick={() => setDemoMenuOpen(open => !open)}
                className="p-1.5 rounded-md text-content-secondary hover:text-content hover:bg-surface-hover transition-colors"
                aria-label="Demo menu"
                aria-expanded={demoMenuOpen}
              >
                <EllipsisVerticalIcon className="h-5 w-5" />
              </button>
              {demoMenuOpen && (
                <div
                  className={`absolute right-0 top-full mt-2 min-w-60 z-50 origin-top-right animate-scale-in ${menu.panel}`}
                >
                  <div className={menu.header}>
                    <p className="eyebrow">Demo</p>
                    <p className="mt-0.5 text-xs text-content-muted">
                      No sign-in: the role is picked in the bar.
                    </p>
                  </div>
                  <div className="py-1">
                    <button type="button" className={menu.item} onClick={backToFree}>
                      <ArrowUturnLeftIcon className="h-4 w-4 shrink-0" />
                      Back to the free plan
                    </button>
                    <button
                      type="button"
                      className={menu.itemDanger}
                      onClick={() => {
                        closeMenus();
                        setResetOpen(true);
                      }}
                    >
                      <ArrowPathIcon className="h-4 w-4 shrink-0" />
                      Reset the demo
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Menu button below lg */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(open => !open)}
              aria-label={mobileMenuOpen ? 'Close the menu' : 'Open the menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-1.5 rounded-md text-content-secondary hover:text-content hover:bg-surface-hover transition-colors"
            >
              {mobileMenuOpen ? (
                <XMarkIcon className="h-6 w-6" />
              ) : (
                <Bars3Icon className="h-6 w-6" />
              )}
            </button>
          </div>
        </div>
      </nav>

      {/* Navigation panel below lg */}
      {mobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 z-30 modal-backdrop animate-fade-in lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div
            className={`fixed z-40 top-[calc(var(--navbar-height)+0.5rem)] inset-x-2 sm:inset-x-4 py-2 lg:hidden origin-top animate-scale-in ${menu.panel}`}
          >
            <div className="px-4 py-2 sm:hidden">
              <RoleSwitch />
            </div>
            {navigation.map(item => (
              <Link
                key={item.name}
                to={item.href}
                onClick={closeMenus}
                className={`${menu.item} ${isActive(item.href) ? 'bg-surface-hover' : ''}`}
              >
                {item.name}
                {item.counter && <NavCounter count={counts[item.counter]} />}
              </Link>
            ))}
          </div>
        </>
      )}

      {/* Page content */}
      <main className="flex-1 w-full navbar-spacing px-4 sm:px-6 lg:px-8 pb-12">
        <Outlet />
      </main>

      <PartnersFooter />

      <UpgradeModal open={upgradeOpen} onClose={closeUpgrade} />

      <Modal
        open={resetOpen}
        onClose={() => !resetting && setResetOpen(false)}
        title="Reset the demo?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setResetOpen(false)} disabled={resetting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={resetDemo} loading={resetting}>
              Reset
            </Button>
          </>
        }
      >
        <p className="text-sm text-content-secondary">
          Everything goes back to the starting data set: the matches uploaded since and their
          footage are removed, and so are the shortlist, the contact requests and the package. It
          takes a few seconds.
        </p>
      </Modal>
    </div>
  );
};

export default AppLayout;
