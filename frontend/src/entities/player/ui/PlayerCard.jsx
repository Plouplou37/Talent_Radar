import { LockClosedIcon } from '@heroicons/react/16/solid';
import { Link } from 'react-router-dom';
import { useMeta } from '@/entities/meta';
import { useCountUp } from '@/shared/lib';
import { Avatar } from './Avatar';
import { DeltaChip } from './DeltaChip';

// What changes with the size of the card. The width, the padding and the size
// of the overall rating are set in CSS (`.player-card--sm|lg`). The avatar is
// as wide as the rating next to it allows.
const SIZES = {
  sm: {
    avatar: 44,
    gap: 'gap-2',
    position: 'text-[0.6875rem]',
    micro: 'text-[0.5625rem]',
    name: 'text-[0.8125rem]',
    meta: 'text-[0.625rem]',
    value: 'text-xs',
    grid: 'gap-x-2 gap-y-0.5',
    chip: 'sm',
  },
  md: {
    avatar: 62,
    gap: 'gap-3',
    position: 'text-sm',
    micro: 'text-[0.625rem]',
    name: 'text-base',
    meta: 'text-xs',
    value: 'text-sm',
    grid: 'gap-x-3 gap-y-1',
    chip: 'md',
  },
  lg: {
    avatar: 86,
    gap: 'gap-4',
    position: 'text-base',
    micro: 'text-xs',
    name: 'text-xl',
    meta: 'text-sm',
    value: 'text-lg',
    grid: 'gap-x-5 gap-y-1.5',
    chip: 'lg',
  },
};

const TIER_CLASSES = ['prospect', 'contender', 'standout', 'elite'];

/**
 * THE card of a player: the overall rating in the colour of its tier, who the
 * player is (or a code, when the viewer reads anonymous profiles), and the six
 * attributes of the sport.
 *
 * @param {Object} props
 * @param {Object} props.player - A player as the API gives it
 * @param {'sm'|'md'|'lg'} props.size
 * @param {string|null} props.to - Where the card leads; the profile by default, `null` for no link
 * @param {number} props.animateFrom - The overall rating to count up from (after an analysis)
 * @param {number} props.deltaOverride - The change to show instead of the last match's
 * @param {React.ReactNode} props.footer - Shown under the card's own content (buttons work there)
 */
export const PlayerCard = ({
  player,
  size = 'md',
  to,
  animateFrom,
  deltaOverride,
  footer,
  className = '',
}) => {
  const { sportOf } = useMeta();
  const s = SIZES[size] || SIZES.md;
  const card = player?.card || null;
  const overall = useCountUp(card?.overall ?? 0, { from: animateFrom });

  if (!player) return null;

  const sport = sportOf(player.sport);
  const club = player.club || {};
  const tier = card && TIER_CLASSES.includes(card.tier) ? card.tier : card ? 'prospect' : 'unrated';
  const href = to === null ? null : (to ?? `/players/${player.id}`);
  const delta = deltaOverride ?? card?.delta ?? 0;
  const place = player.anonymous ? club.region : club.name;
  const where = [place, club.category].filter(Boolean).join(' · ');

  return (
    <div
      className={`player-card player-card--${size in SIZES ? size : 'md'} player-card--${tier} ${
        href ? 'player-card--link' : ''
      } ${className}`}
    >
      {href && (
        <Link
          to={href}
          className="absolute inset-0 z-[3] rounded-[inherit] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-blue"
          aria-label={`Open the profile of ${player.full_name}`}
        />
      )}

      <div className={`player-card__inner ${s.gap}`}>
        {/* The rating on the left, the player in the middle, the trend on the right. */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-1">
          <div className="min-w-0">
            <div className="player-card__overall">{card ? overall : '--'}</div>
            <div
              className={`mt-1.5 font-bold tracking-wide text-content ${s.position}`}
              title={player.position_label}
            >
              {player.position_abbr || player.position}
            </div>
          </div>

          <Avatar player={player} size={s.avatar} className="mt-1" />

          <div className="flex min-w-0 flex-col items-end gap-1">
            {card && <DeltaChip delta={delta} size={s.chip} />}
            {card && (
              <span
                className={`whitespace-nowrap font-semibold tabular-nums text-content-secondary ${s.micro}`}
                title="Potential: where this card may get to"
              >
                POT {card.potential}
              </span>
            )}
          </div>
        </div>

        <div className="min-w-0 text-center">
          {/* The sport sits here, not under the position: the column next to
              the avatar is too narrow for "Basketball". */}
          <div
            className={`truncate font-semibold uppercase tracking-[0.1em] text-content-muted ${s.micro}`}
          >
            {player.sport_name}
          </div>
          <div className={`truncate font-bold tracking-tight text-content ${s.name}`}>
            {player.full_name}
          </div>
          {player.anonymous && (
            <div
              className={`mt-0.5 flex items-center justify-center gap-1 text-content-muted ${s.micro}`}
            >
              <LockClosedIcon className="h-3 w-3" />
              Identity hidden
            </div>
          )}
          {where && (
            <div className={`mt-0.5 truncate text-content-secondary ${s.meta}`}>{where}</div>
          )}
        </div>

        <div className="player-card__rule" />

        {card && sport ? (
          <div className={`grid grid-cols-3 ${s.grid}`}>
            {sport.attributes.map(attribute => (
              <div
                key={attribute.key}
                className="flex items-baseline justify-between gap-1"
                title={attribute.label}
              >
                <span className="player-card__abbr">{attribute.abbr}</span>
                <span className={`player-card__value ${s.value}`}>
                  {card.attributes?.[attribute.key] ?? '-'}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className={`py-1 text-center font-medium text-content-muted ${s.meta}`}>
            Not rated yet
          </div>
        )}

        <div className={`truncate text-center text-content-muted ${s.micro}`}>
          {card ? (
            card.profile ? (
              <>
                <span className="font-semibold text-content-secondary">{card.profile.label}</span>
                {` · ${card.matches} ${card.matches === 1 ? 'match' : 'matches'}`}
              </>
            ) : (
              `${card.matches} ${card.matches === 1 ? 'match' : 'matches'} analysed`
            )
          ) : (
            'No match analysed'
          )}
        </div>
      </div>

      {footer && <div className="relative z-[4] px-(--pc-pad) pb-(--pc-pad) -mt-1">{footer}</div>}
    </div>
  );
};
