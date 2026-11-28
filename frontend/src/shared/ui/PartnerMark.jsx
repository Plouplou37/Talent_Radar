// The look of each wordmark, when no logo file is given.
const WORDMARKS = {
  openai: 'font-semibold tracking-tight',
  mollie: 'font-extrabold tracking-tighter',
};

const SIZES = {
  sm: { text: 'text-sm', logo: 'h-4' },
  md: { text: 'text-xl', logo: 'h-6' },
  lg: { text: 'text-3xl', logo: 'h-9' },
};

/**
 * A partner's logo: its file when there is one, else its name as a wordmark.
 * @param {Object} props
 * @param {Object} props.partner - An entry of PARTNERS (shared/config)
 * @param {'sm'|'md'|'lg'} props.size
 */
export const PartnerMark = ({ partner, size = 'md', className = '' }) => {
  const scale = SIZES[size] || SIZES.md;
  if (partner.logo) {
    return (
      <img src={partner.logo} alt={partner.name} className={`${scale.logo} w-auto ${className}`} />
    );
  }
  return (
    <span
      className={`leading-none text-content ${scale.text} ${WORDMARKS[partner.key] || 'font-bold'} ${className}`}
    >
      {partner.wordmark || partner.name}
    </span>
  );
};
