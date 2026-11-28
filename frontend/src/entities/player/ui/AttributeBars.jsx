import { useMeta } from '@/entities/meta';
import { resolveSport } from '../lib/tiers';
import { DeltaChip } from './DeltaChip';

/**
 * The attributes of a card as bars, one per line.
 * @param {Object} props
 * @param {string|Object} props.sport - The key of the sport, or its description
 * @param {Object} props.attributes - Attribute key -> rating out of 100
 * @param {Object} props.deltas - Attribute key -> what the last match changed (optional)
 */
export const AttributeBars = ({ sport, attributes = {}, deltas, className = '' }) => {
  const { sportOf } = useMeta();
  const description = resolveSport(sport, sportOf);
  const rows = description?.attributes || [];

  return (
    <dl className={`space-y-2.5 ${className}`}>
      {rows.map(attribute => {
        const value = attributes?.[attribute.key];
        const delta = deltas?.[attribute.key];
        return (
          <div key={attribute.key} className="flex items-center gap-3">
            <dt className="w-28 shrink-0 truncate text-sm text-content-secondary">
              {attribute.label}
            </dt>
            <dd className="flex min-w-0 flex-1 items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-hover">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out"
                  style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%` }}
                />
              </div>
              <span className="w-7 text-right text-sm font-bold tabular-nums text-content">
                {value ?? '-'}
              </span>
              {deltas && (
                <span className="flex w-9 justify-start">
                  <DeltaChip delta={delta} size="sm" />
                </span>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
};
