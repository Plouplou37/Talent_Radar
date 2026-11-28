/**
 * What a match changed to a rating: "▲2" in green, "▼1" in red. Nothing when
 * it did not move, unless `showZero`.
 */
export const DeltaChip = ({ delta, size = 'md', showZero = false, className = '' }) => {
  const value = Number(delta) || 0;
  if (value === 0 && !showZero) return null;
  const tone =
    value > 0
      ? 'bg-theme-success-bg border-theme-success-border text-theme-success'
      : value < 0
        ? 'bg-theme-error-bg border-theme-error-border text-theme-error'
        : 'bg-surface-hover border-border-hover text-content-muted';
  const sizes = {
    sm: 'px-1 text-[0.625rem] leading-4',
    md: 'px-1.5 text-[0.6875rem] leading-[1.125rem]',
    lg: 'px-2 text-sm leading-6',
  };
  return (
    <span
      className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded-full border font-bold tabular-nums ${tone} ${sizes[size] || sizes.md} ${className}`}
      title={
        value === 0
          ? 'Unchanged by the last match'
          : `${value > 0 ? 'Up' : 'Down'} ${Math.abs(value)} with the last match`
      }
    >
      <span aria-hidden="true">{value > 0 ? '▲' : value < 0 ? '▼' : '='}</span>
      {Math.abs(value)}
    </span>
  );
};
