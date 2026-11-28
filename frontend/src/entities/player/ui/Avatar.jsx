import { UserIcon } from '@heroicons/react/24/solid';
import { colorGradient, readableOn } from '@/shared/lib';

// Diameter, in pixels.
const SIZES = { xs: 28, sm: 40, md: 52, lg: 72, xl: 100 };

const initialsOf = player =>
  [player?.first_name, player?.last_name]
    .filter(Boolean)
    .map(part => part[0].toUpperCase())
    .join('') || '?';

/**
 * A player without a photo: the initials on the colour of the club, the
 * jersey number in the corner. An anonymous player is a plain silhouette.
 */
export const Avatar = ({ player, size = 'md', className = '' }) => {
  // A name of the scale, or a diameter of its own.
  const diameter = typeof size === 'number' ? size : SIZES[size] || SIZES.md;
  const anonymous = Boolean(player?.anonymous);
  const color = player?.club?.color || '#5b6676';
  const number = player?.jersey_number;
  const badge = Math.max(16, Math.round(diameter * 0.36));

  return (
    <span
      className={`relative inline-flex shrink-0 ${className}`}
      style={{ width: diameter, height: diameter }}
      aria-hidden="true"
    >
      <span
        className="flex h-full w-full items-center justify-center rounded-full font-bold tracking-tight"
        style={{
          background: anonymous
            ? 'linear-gradient(145deg, #2a3340, #1a212c)'
            : colorGradient(color),
          color: anonymous ? '#7e8a9b' : readableOn(color),
          fontSize: Math.round(diameter * 0.36),
          boxShadow: `0 0 0 2px #0e1218, 0 0 0 3.5px color-mix(in srgb, ${
            anonymous ? '#5b6676' : color
          } 65%, transparent)`,
        }}
      >
        {anonymous ? (
          <UserIcon style={{ width: diameter * 0.56, height: diameter * 0.56 }} />
        ) : (
          initialsOf(player)
        )}
      </span>
      {!anonymous && number !== null && number !== undefined && diameter >= 40 && (
        <span
          className="absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full border border-border-hover bg-surface-bg font-bold tabular-nums text-content"
          style={{ minWidth: badge, height: badge, fontSize: Math.round(badge * 0.55), padding: 2 }}
        >
          {number}
        </span>
      )}
    </span>
  );
};
