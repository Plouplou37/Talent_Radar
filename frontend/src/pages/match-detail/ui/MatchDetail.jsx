import { useMemo } from 'react';
import { ExclamationTriangleIcon, FilmIcon, SparklesIcon } from '@heroicons/react/24/outline';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { MatchStatusBadge, matchesApi } from '@/entities/match';
import { useMeta } from '@/entities/meta';
import { useViewer } from '@/entities/viewer';
import { LockedPanel, lockOf } from '@/features/upgrade';
import { formatBytes, formatDate } from '@/shared/lib';
import { Button, EmptyState, PageHeader, PageLoader, pageLayout } from '@/shared/ui';
import { AnalysisPipeline, StageStepper } from '@/widgets/analysis-pipeline';
import { FieldSketch, MatchResults, SummaryTiles } from '@/widgets/match-results';
import { useMatchDetail } from '../model/useMatchDetail';
import { Scoreboard } from './Scoreboard';

/** `?t=0.37` -> 0.37; anything else -> null. */
const momentOf = searchParams => {
  const raw = searchParams.get('t');
  if (raw === null) return null;
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : null;
};

/**
 * A match: its analysis while it runs, stage by stage, then what it found
 * (the cards updated, the events, the players).
 */
export const MatchDetail = () => {
  const { matchId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { sportOf } = useMeta();
  const { role } = useViewer();
  const { detail, error, failure, revealed, starting, start } = useMatchDetail(matchId, role);
  const initialT = useMemo(() => momentOf(searchParams), [searchParams]);

  if (!detail) {
    if (!error) return <PageLoader />;
    const lock = lockOf(failure);
    if (lock) {
      return (
        <div className={pageLayout.container}>
          <LockedPanel
            kind={lock}
            title={lock === 'other-club' ? 'This match belongs to another club' : undefined}
            text={
              lock === 'upgrade'
                ? 'A match page names the players and their club. Scout Pro opens it, with the footage and the moments of each player.'
                : 'Clubs and players open the matches of their own club.'
            }
            backTo="/matches"
            backLabel="See your club's matches"
          />
        </div>
      );
    }
    return (
      <div className={pageLayout.container}>
        <EmptyState
          icon={ExclamationTriangleIcon}
          title="This match could not be loaded"
          text={error}
          action={
            <Button variant="secondary" onClick={() => navigate('/matches')}>
              Back to the matches
            </Button>
          }
        />
      </div>
    );
  }

  const { match, run } = detail;
  const sport = sportOf(match.sport);
  const videoUrl = match.has_video ? matchesApi.videoUrl(match.id) : null;
  const footage = match.has_video
    ? `${match.video_name || 'Footage'}${match.video_size ? `, ${formatBytes(match.video_size)}` : ''}`
    : 'Sample footage';

  return (
    <div className={pageLayout.container}>
      <PageHeader
        breadcrumb={[
          { label: 'Matches', href: '/matches' },
          { label: `${match.home ? 'vs' : 'at'} ${match.opponent}` },
        ]}
        // The home team first, as on the scoreboard.
        title={
          match.home
            ? `${match.club.name} vs ${match.opponent}`
            : `${match.opponent} vs ${match.club.name}`
        }
        subtitle={`${formatDate(match.date)} · ${match.competition} · ${match.sport_name}`}
        meta={
          <span className="inline-flex items-center gap-1.5">
            <FilmIcon aria-hidden="true" className="h-3.5 w-3.5" />
            {footage}
            {match.uploaded_by === 'player' ? ' · sent by a player' : ' · sent by the club'}
          </span>
        }
        actions={<MatchStatusBadge status={match.status} />}
      />

      <Scoreboard match={match} />

      {match.status === 'processing' && (
        <AnalysisPipeline
          match={match}
          run={run}
          videoUrl={videoUrl}
          fallback={<FieldSketch sport={match.sport} />}
        />
      )}

      {match.status === 'uploaded' && (
        <section className="rounded-xl border border-border bg-surface px-6 py-10 text-center">
          <SparklesIcon aria-hidden="true" className="mx-auto h-9 w-9 text-theme-ai" />
          <h2 className="mt-3 text-lg font-semibold text-content">
            This match is waiting for its analysis
          </h2>
          <p className="mx-auto mt-1.5 max-w-prose text-sm text-content-secondary">
            The analysis reads the match, rates every player of the squad and updates their cards.
            It takes a few seconds.
          </p>
          <div className="mt-6 flex justify-center">
            <Button icon={SparklesIcon} size="lg" loading={starting} onClick={start}>
              Run the analysis
            </Button>
          </div>
        </section>
      )}

      {match.status === 'failed' && (
        <section
          role="alert"
          className="rounded-xl border border-theme-error-border bg-theme-error-bg px-6 py-8 text-center"
        >
          <ExclamationTriangleIcon
            aria-hidden="true"
            className="mx-auto h-9 w-9 text-theme-error"
          />
          <h2 className="mt-3 text-lg font-semibold text-content">The analysis did not finish</h2>
          <p className="mx-auto mt-1.5 max-w-prose text-sm text-content-secondary">
            Nothing was changed: no card moved. You can run it again.
          </p>
          <div className="mt-6 flex justify-center">
            <Button variant="secondary" loading={starting} onClick={start}>
              Run the analysis again
            </Button>
          </div>
        </section>
      )}

      {match.status === 'analysed' && (
        // The key replays the entrance when the analysis has just finished here.
        <div key={revealed ? 'revealed' : 'loaded'} className="flex flex-col gap-6 animate-fade-in">
          <SummaryTiles detail={detail} />
          <MatchResults detail={detail} sport={sport} videoUrl={videoUrl} initialT={initialT} />
          {run?.stages?.length > 0 && (
            <details className="group rounded-xl border border-border bg-surface">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-content">
                How this match was analysed
                <span className="text-xs font-normal text-content-muted group-open:hidden">
                  Show the {run.stages.length} stages
                </span>
                <span className="hidden text-xs font-normal text-content-muted group-open:inline">
                  Hide
                </span>
              </summary>
              <div className="border-t border-border p-5">
                <StageStepper stages={run.stages} />
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  );
};
