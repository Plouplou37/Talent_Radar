import { MagnifyingGlassIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMeta } from '@/entities/meta';
import { PlayerCard, playersApi } from '@/entities/player';
import { useRecruiter } from '@/entities/recruiter';
import { useViewer } from '@/entities/viewer';
import { ShortlistButton } from '@/features/shortlist-toggle';
import { UpgradeBanner } from '@/features/upgrade';
import { errorMessage } from '@/shared/api';
import { useAsync, useDebounce } from '@/shared/lib';
import {
  Button,
  Card,
  EmptyState,
  EngineBadge,
  LoadingSpinner,
  PageHeader,
  PageLoader,
  Tabs,
  field,
  pageLayout,
} from '@/shared/ui';

const SORTS = [
  { key: 'overall', label: 'Highest rated' },
  { key: 'potential', label: 'Highest potential' },
  { key: 'rising', label: 'Rising fastest' },
  { key: 'youngest', label: 'Youngest' },
];

const AGES = [16, 17, 18, 19, 21, 23, 25];

// The slider of the minimum overall rating: at its lowest, no minimum.
const OVERALL_MIN = 50;
const OVERALL_MAX = 90;

// The filters, as the address keeps them.
const FILTERS = ['sport', 'position', 'region', 'max_age', 'min_overall', 'sort', 'q'];

const Discover = () => {
  const { meta, sportOf } = useMeta();
  const { isRecruiter, viewerParam } = useViewer();
  const { isPro } = useRecruiter();
  const [params, setParams] = useSearchParams();

  const filters = useMemo(
    () => Object.fromEntries(FILTERS.map(key => [key, params.get(key) || ''])),
    [params]
  );
  const sport = sportOf(filters.sport);
  const sort = SORTS.some(option => option.key === filters.sort) ? filters.sort : 'overall';

  /** Change filters in the address; an empty value removes the filter. */
  const update = changes => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => {
      if (value === '' || value === null || value === undefined) next.delete(key);
      else next.set(key, String(value));
    });
    // A position belongs to a sport.
    if ('sport' in changes) next.delete('position');
    setParams(next, { replace: true });
  };

  // The search box and the slider are typed and dragged: the address (and the
  // request) follow once they rest.
  const [search, setSearch] = useState(filters.q);
  const [minimum, setMinimum] = useState(Number(filters.min_overall) || OVERALL_MIN);
  const restedSearch = useDebounce(search, 300);
  const restedMinimum = useDebounce(minimum, 250);

  useEffect(() => {
    if (restedSearch.trim() !== filters.q) update({ q: restedSearch.trim() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restedSearch]);

  useEffect(() => {
    const wanted = restedMinimum > OVERALL_MIN ? String(restedMinimum) : '';
    if (wanted !== filters.min_overall) update({ min_overall: wanted });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restedMinimum]);

  const query = params.toString();
  const { data, error, loading } = useAsync(
    () => {
      const request = { viewer: viewerParam, sort };
      ['sport', 'position', 'region', 'max_age', 'min_overall', 'q'].forEach(key => {
        if (filters[key]) request[key] = filters[key];
      });
      return playersApi.list(request);
    },
    [query, viewerParam, isPro],
    { keep: true }
  );

  const players = data || [];
  const filtered = FILTERS.some(key => key !== 'sort' && filters[key]);

  const clear = () => {
    setSearch('');
    setMinimum(OVERALL_MIN);
    setParams(sort === 'overall' ? {} : { sort }, { replace: true });
  };

  const sportTabs = [
    { key: 'all', label: 'All sports' },
    ...(meta.sports || []).map(option => ({ key: option.key, label: option.name })),
  ];

  return (
    <div className={pageLayout.container}>
      <PageHeader
        title={isRecruiter ? 'Discover players' : 'Players'}
        subtitle="Every card is built from analysed matches, and adjusted to the level of the league the player plays in."
        actions={<EngineBadge />}
      />

      {isRecruiter && <UpgradeBanner />}

      <Tabs
        tabs={sportTabs}
        value={filters.sport || 'all'}
        onChange={key => update({ sport: key === 'all' ? '' : key })}
      />

      <Card>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label htmlFor="discover-search" className={field.label}>
              Search
            </label>
            <div className="relative">
              <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
              <input
                id="discover-search"
                type="search"
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder={isRecruiter && !isPro ? 'A region' : 'A player, a club, a city'}
                className={`${field.input} pl-9`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="discover-position" className={field.label}>
              Position
            </label>
            <select
              id="discover-position"
              value={filters.position}
              onChange={event => update({ position: event.target.value })}
              disabled={!sport}
              className={field.input}
            >
              <option value="">{sport ? 'Any position' : 'Pick a sport first'}</option>
              {(sport?.positions || []).map(position => (
                <option key={position.key} value={position.key}>
                  {position.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="discover-region" className={field.label}>
              Region
            </label>
            <select
              id="discover-region"
              value={filters.region}
              onChange={event => update({ region: event.target.value })}
              className={field.input}
            >
              <option value="">Any region</option>
              {(meta.regions || []).map(region => (
                <option key={region} value={region}>
                  {region}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="discover-age" className={field.label}>
              Age
            </label>
            <select
              id="discover-age"
              value={filters.max_age}
              onChange={event => update({ max_age: event.target.value })}
              className={field.input}
            >
              <option value="">Any age</option>
              {AGES.map(age => (
                <option key={age} value={age}>
                  {age} and under
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="discover-sort" className={field.label}>
              Sort by
            </label>
            <select
              id="discover-sort"
              value={sort}
              onChange={event =>
                update({ sort: event.target.value === 'overall' ? '' : event.target.value })
              }
              className={field.input}
            >
              {SORTS.map(option => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border pt-4">
          <label htmlFor="discover-overall" className="text-sm font-medium text-content">
            Minimum overall
          </label>
          <input
            id="discover-overall"
            type="range"
            min={OVERALL_MIN}
            max={OVERALL_MAX}
            step={1}
            value={minimum}
            onChange={event => setMinimum(Number(event.target.value))}
            className="w-56 max-w-full"
          />
          <span className="w-10 text-sm font-bold tabular-nums text-content">
            {minimum > OVERALL_MIN ? minimum : 'Any'}
          </span>
          <div className="flex-1" />
          <span className="flex items-center gap-2 text-sm text-content-secondary">
            {loading && <LoadingSpinner />}
            <span className="tabular-nums">
              {players.length} {players.length === 1 ? 'player' : 'players'}
            </span>
          </span>
          {filtered && (
            <Button variant="ghost" size="sm" onClick={clear}>
              Clear filters
            </Button>
          )}
        </div>
      </Card>

      {error ? (
        <Card>
          <EmptyState
            icon={UserGroupIcon}
            title="The players could not be loaded"
            text={errorMessage(error)}
          />
        </Card>
      ) : !data ? (
        <PageLoader label="Loading the players" />
      ) : players.length === 0 ? (
        <Card>
          <EmptyState
            icon={UserGroupIcon}
            title="No player matches these filters"
            text="Widen the age or the minimum overall, or look at another sport."
            action={
              filtered && (
                <Button variant="secondary" onClick={clear}>
                  Clear filters
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div
          className={`grid justify-items-center gap-5 grid-cols-[repeat(auto-fill,minmax(232px,1fr))] transition-opacity duration-150 ${
            loading ? 'opacity-60' : ''
          }`}
        >
          {players.map(player => (
            <PlayerCard
              key={player.id}
              player={player}
              size="md"
              footer={
                isRecruiter ? (
                  <ShortlistButton playerId={player.id} size="sm" className="w-full" />
                ) : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default Discover;
