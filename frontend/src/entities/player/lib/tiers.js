// The tiers of a card, from the overall rating (engine/ratings.py sets them).
export const TIERS = {
  prospect: { label: 'Prospect', color: 'var(--tier-prospect)', range: 'under 60' },
  contender: { label: 'Contender', color: 'var(--tier-contender)', range: '60 to 69' },
  standout: { label: 'Standout', color: 'var(--tier-standout)', range: '70 to 79' },
  elite: { label: 'Elite', color: 'var(--tier-elite)', range: '80 and over' },
};

export const tierOf = key => TIERS[key] || TIERS.prospect;

/** A sport as the components take it: its key, or its description from /api/meta. */
export const resolveSport = (sport, sportOf) =>
  typeof sport === 'string' ? sportOf(sport) : sport;
