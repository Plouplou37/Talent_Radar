import { panel } from './styles';

/**
 * Figure tile.
 * @param {Object} props
 * @param {string} props.label - Small-caps label
 * @param {React.ReactNode} props.value - The figure
 * @param {React.ReactNode} props.hint - Optional line under the figure
 * @param {React.ComponentType} props.icon - Optional heroicon
 * @param {string} props.iconClass - Colour class of the icon
 */
export const StatTile = ({ label, value, hint, icon: Icon, iconClass = 'text-content-muted' }) => (
  <div className={`${panel.base} overflow-hidden`}>
    <div className="flex items-center gap-4 px-5 py-4">
      {Icon && <Icon className={`h-6 w-6 shrink-0 ${iconClass}`} />}
      <dl className="min-w-0 flex-1">
        <dt className="eyebrow truncate">{label}</dt>
        <dd className="mt-1 text-2xl font-semibold tracking-tight text-content tabular-nums truncate">
          {value}
        </dd>
        {hint && <dd className="mt-0.5 text-xs text-content-muted truncate">{hint}</dd>}
      </dl>
    </div>
  </div>
);
