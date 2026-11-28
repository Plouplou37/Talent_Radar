import { useState } from 'react';
import { Tabs } from '@/shared/ui';
import { CardsGrid } from './CardsGrid';
import { EventsPanel } from './EventsPanel';
import { PlayersTable } from './PlayersTable';

/**
 * What the analysis of a match found, in three tabs: the cards it updated,
 * its events, its players.
 * @param {Object} props
 * @param {Object} props.detail - The match detail: `{match, players, events}`
 * @param {Object} props.sport - The sport of the match (entities/meta)
 * @param {string|null} props.videoUrl - The footage, when the match has one
 * @param {number|null} props.initialT - A moment to open on (`?t=`): opens the events
 */
export const MatchResults = ({ detail, sport, videoUrl, initialT = null }) => {
  const { match, players, events } = detail;
  const [tab, setTab] = useState(initialT === null ? 'cards' : 'events');
  const tabs = [
    { key: 'cards', label: 'Cards', count: players.length },
    { key: 'events', label: 'Events', count: events.length },
    { key: 'players', label: 'Players' },
  ];

  return (
    <div className="flex flex-col gap-5">
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'cards' && <CardsGrid rows={players} sport={sport} />}
      {tab === 'events' && (
        <EventsPanel
          match={match}
          events={events}
          players={players}
          videoUrl={videoUrl}
          initialT={initialT}
        />
      )}
      {tab === 'players' && <PlayersTable rows={players} sport={sport} club={match.club} />}
    </div>
  );
};
