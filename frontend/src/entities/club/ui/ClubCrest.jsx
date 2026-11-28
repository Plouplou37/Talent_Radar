import { colorGradient, readableOn } from '@/shared/lib';

const SIZES = {
  xs: 'h-6 w-6 text-[0.5rem] rounded-md',
  sm: 'h-8 w-8 text-[0.6rem] rounded-lg',
  md: 'h-10 w-10 text-xs rounded-lg',
  lg: 'h-14 w-14 text-sm rounded-xl',
  xl: 'h-20 w-20 text-lg rounded-2xl',
};

/**
 * The crest of a club: its short name on its colour. An anonymous club (no
 * short name) shows a plain mark.
 */
export const ClubCrest = ({ club, size = 'md', className = '' }) => {
  const color = club?.color || '#5b6676';
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center font-bold tracking-wide ${SIZES[size] || SIZES.md} ${className}`}
      style={{ background: colorGradient(color), color: readableOn(color) }}
      title={club?.name}
      aria-hidden="true"
    >
      {club?.short_name || '•'}
    </span>
  );
};
