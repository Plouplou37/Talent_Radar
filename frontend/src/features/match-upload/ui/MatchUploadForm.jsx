import { useState } from 'react';
import { SparklesIcon } from '@heroicons/react/24/outline';
import { Button, Card, ProgressBar } from '@/shared/ui';
import { todayLocal } from '../lib/video';
import { useMatchUpload } from '../model/useMatchUpload';
import { VideoDropZone } from './VideoDropZone';

const LABEL = 'mb-1.5 block text-sm font-medium text-content';

/**
 * The form of a new match: who, when, where, and the footage.
 * Sends the match, starts its analysis, then calls `onDone(matchId)`.
 * @param {Object} props
 * @param {Object} props.club - The club the match belongs to
 * @param {'club'|'player'} props.uploadedBy - Who sends it
 * @param {Function} props.onDone - Called with `(matchId, started)`
 */
export const MatchUploadForm = ({ club, uploadedBy, onDone }) => {
  const today = todayLocal();
  const [opponent, setOpponent] = useState('');
  const [date, setDate] = useState(today);
  const [competition, setCompetition] = useState('League');
  const [home, setHome] = useState(true);
  const [video, setVideo] = useState(null);
  const [touched, setTouched] = useState(false);
  const upload = useMatchUpload({ clubId: club.id, uploadedBy });

  const opponentMissing = !opponent.trim();
  const dateWrong = !date || date > today;

  const handleSubmit = async event => {
    event.preventDefault();
    setTouched(true);
    if (opponentMissing || dateWrong || upload.busy) return;
    const result = await upload.submit({ opponent, date, competition, home, video });
    if (result) onDone(result.matchId, result.started);
  };

  const sideButton = (value, label) => (
    <button
      type="button"
      aria-pressed={home === value}
      onClick={() => setHome(value)}
      disabled={upload.busy}
      className={`flex-1 rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${
        home === value
          ? 'bg-surface-hover text-content'
          : 'text-content-secondary hover:text-content'
      }`}
    >
      {label}
    </button>
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-6 lg:grid-cols-5">
      <Card title="The match" className="lg:col-span-2">
        <div className="flex flex-col gap-5">
          <div>
            <label htmlFor="match-opponent" className={LABEL}>
              Opponent
            </label>
            <input
              id="match-opponent"
              type="text"
              value={opponent}
              maxLength={120}
              autoComplete="off"
              placeholder="The team you played"
              onChange={event => setOpponent(event.target.value)}
              disabled={upload.busy}
              aria-invalid={touched && opponentMissing}
              className={`form-input w-full ${touched && opponentMissing ? 'border-theme-error' : ''}`}
            />
            {touched && opponentMissing && (
              <p role="alert" className="mt-1.5 text-xs text-theme-error">
                Name the opponent of this match.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="match-date" className={LABEL}>
              Date
            </label>
            <input
              id="match-date"
              type="date"
              value={date}
              max={today}
              onChange={event => setDate(event.target.value)}
              disabled={upload.busy}
              aria-invalid={touched && dateWrong}
              className={`form-input w-full ${touched && dateWrong ? 'border-theme-error' : ''}`}
            />
            {touched && dateWrong && (
              <p role="alert" className="mt-1.5 text-xs text-theme-error">
                Pick the day the match was played: today at the latest.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="match-competition" className={LABEL}>
              Competition
            </label>
            <input
              id="match-competition"
              type="text"
              value={competition}
              maxLength={80}
              autoComplete="off"
              onChange={event => setCompetition(event.target.value)}
              disabled={upload.busy}
              className="form-input w-full"
            />
          </div>

          <div>
            <span className={LABEL}>Played</span>
            <div
              role="group"
              aria-label="Home or away"
              className="flex gap-1 rounded-lg border border-border bg-surface-bg p-1"
            >
              {sideButton(true, 'At home')}
              {sideButton(false, 'Away')}
            </div>
          </div>
        </div>
      </Card>

      <Card
        title="The footage"
        description="The analysis reads the video of the match and rates every player of the squad."
        className="lg:col-span-3"
      >
        <VideoDropZone file={video} onChange={setVideo} disabled={upload.busy} />
        <p className="mt-4 text-sm text-content-secondary">
          No footage at hand? Run the analysis on sample footage.
        </p>
      </Card>

      <div className="lg:col-span-5 flex flex-col gap-4 rounded-xl border border-border bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          {upload.phase === 'uploading' && video && (
            <div className="max-w-md">
              <p className="mb-2 text-sm text-content-secondary tabular-nums">
                Sending the footage: {upload.progress}%
              </p>
              <ProgressBar value={upload.progress} />
            </div>
          )}
          {upload.phase === 'uploading' && !video && (
            <p className="text-sm text-content-secondary">Creating the match…</p>
          )}
          {upload.phase === 'starting' && (
            <p className="text-sm text-theme-ai">Starting the analysis…</p>
          )}
          {upload.phase === 'idle' && upload.error && (
            <p role="alert" className="text-sm text-theme-error">
              {upload.error}
            </p>
          )}
          {upload.phase === 'idle' && !upload.error && (
            <p className="text-sm text-content-muted">
              {video
                ? 'The video is sent, then analysed: you follow every stage on the next screen.'
                : 'Without a video, the analysis runs on sample footage.'}
            </p>
          )}
        </div>
        <Button
          type="submit"
          size="lg"
          icon={SparklesIcon}
          loading={upload.busy}
          className="shrink-0"
        >
          {video ? 'Upload and analyse' : 'Analyse sample footage'}
        </Button>
      </div>
    </form>
  );
};
