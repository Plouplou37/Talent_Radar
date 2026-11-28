import { useCallback, useState } from 'react';
import { matchesApi } from '@/entities/match';
import { errorMessage } from '@/shared/api';
import { unwrap } from '../lib/unwrap';

/**
 * Send a match, then start its analysis.
 *
 * `phase`: idle, uploading (with `progress`, 0 to 100) or starting.
 * `submit` resolves to `{matchId, started}`: the match exists as soon as
 * `matchId` is there, even when the analysis could not be started (`started`
 * false, `error` says why); it resolves to null when the match was refused.
 */
export const useMatchUpload = ({ clubId, uploadedBy }) => {
  const [phase, setPhase] = useState('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);

  const submit = useCallback(
    async ({ opponent, date, competition, home, video }) => {
      setError(null);
      setProgress(0);
      setPhase('uploading');

      const form = new FormData();
      form.append('club_id', String(clubId));
      form.append('opponent', opponent.trim());
      form.append('match_date', date);
      form.append('competition', competition.trim() || 'League');
      form.append('home', home ? 'true' : 'false');
      form.append('uploaded_by', uploadedBy === 'player' ? 'player' : 'club');
      if (video) form.append('video', video);

      let match;
      try {
        match = unwrap(
          await matchesApi.create(form, {
            onUploadProgress: event => {
              if (event.total) setProgress(Math.round((100 * event.loaded) / event.total));
            },
          })
        );
      } catch (failure) {
        setError(errorMessage(failure, 'The match could not be sent.'));
        setPhase('idle');
        return null;
      }

      setProgress(100);
      setPhase('starting');
      try {
        await matchesApi.analyse(match.id);
        return { matchId: match.id, started: true };
      } catch (failure) {
        setError(errorMessage(failure, 'The analysis could not be started.'));
        return { matchId: match.id, started: false };
      } finally {
        setPhase('idle');
      }
    },
    [clubId, uploadedBy]
  );

  return { phase, progress, error, busy: phase !== 'idle', submit };
};
