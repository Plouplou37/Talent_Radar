import { tierOf } from '../lib/tiers';

/** The tier of a card, in its colour: Prospect, Contender, Standout, Elite. */
export const TierBadge = ({ tier, className = '' }) => {
  const { label, color, range } = tierOf(tier);
  const key = tier in { prospect: 1, contender: 1, standout: 1, elite: 1 } ? tier : 'prospect';
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${className}`}
      style={{
        borderColor: `color-mix(in srgb, ${color} 45%, transparent)`,
        backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)`,
      }}
      title={`${label}: overall ${range}`}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      <span className={`tier-text-${key}`}>{label}</span>
    </span>
  );
};
