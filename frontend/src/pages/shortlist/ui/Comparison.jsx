import { useMeta } from '@/entities/meta';
import { AttributeRadar, PlayerCard } from '@/entities/player';
import { Button, tableStyles } from '@/shared/ui';

const shown = value => (value === null || value === undefined ? '-' : value);

// The better of two values stands out; equal values stay plain.
const valueClass = (value, other) =>
  typeof value === 'number' && typeof other === 'number' && value > other
    ? 'font-bold text-theme-primary'
    : '';

const Legend = ({ dashed, children }) => (
  <span className="inline-flex min-w-0 items-center gap-2 text-xs text-content-secondary">
    <span
      aria-hidden="true"
      className={`h-0 w-5 shrink-0 border-t-2 ${
        dashed ? 'border-dashed border-content-muted' : 'border-primary'
      }`}
    />
    <span className="truncate">{children}</span>
  </span>
);

/**
 * Two players of the shortlist, side by side: their cards, one radar for both,
 * and the attributes line by line.
 */
export const Comparison = ({ first, second, onClear }) => {
  const { sportOf } = useMeta();
  const sameSport = first.sport === second.sport;
  const sport = sportOf(first.sport);
  const a = first.card?.attributes || {};
  const b = second.card?.attributes || {};

  const rows = sameSport
    ? [
        { key: 'overall', label: 'Overall', a: first.card?.overall, b: second.card?.overall },
        ...(sport?.attributes || []).map(attribute => ({
          key: attribute.key,
          label: attribute.label,
          a: a[attribute.key],
          b: b[attribute.key],
        })),
        {
          key: 'potential',
          label: 'Potential',
          a: first.card?.potential,
          b: second.card?.potential,
        },
      ]
    : [];

  return (
    <section className="rounded-xl border border-border bg-surface animate-fade-in">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-content">Side by side</h2>
          <p className="truncate text-xs text-content-muted">
            {first.full_name} and {second.full_name}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onClear}>
          Clear
        </Button>
      </div>

      {sameSport ? (
        <div className="grid items-center gap-6 p-5 lg:grid-cols-[auto_minmax(0,1fr)_auto]">
          <div className="flex justify-center">
            <PlayerCard player={first} size="sm" />
          </div>

          <div className="min-w-0 space-y-4">
            <div className="flex flex-col items-center gap-3">
              <AttributeRadar sport={first.sport} attributes={a} compare={b} size={260} />
              <div className="flex max-w-full flex-wrap justify-center gap-x-5 gap-y-1">
                <Legend>{first.full_name}</Legend>
                <Legend dashed>{second.full_name}</Legend>
              </div>
            </div>

            <div className={`${tableStyles.wrapper} rounded-lg border border-border`}>
              <table className={`${tableStyles.table} ${tableStyles.inPanel}`}>
                <thead className={tableStyles.thead}>
                  <tr>
                    <th className={tableStyles.th}>Attribute</th>
                    <th className={tableStyles.thRight}>{first.full_name}</th>
                    <th className={tableStyles.thRight}>{second.full_name}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(row => (
                    <tr key={row.key} className={tableStyles.row}>
                      <td className={tableStyles.td}>{row.label}</td>
                      <td className={`${tableStyles.tdRight} ${valueClass(row.a, row.b)}`}>
                        {shown(row.a)}
                      </td>
                      <td className={`${tableStyles.tdRight} ${valueClass(row.b, row.a)}`}>
                        {shown(row.b)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-center">
            <PlayerCard player={second} size="sm" />
          </div>
        </div>
      ) : (
        <p className="m-5 rounded-lg border border-theme-warning-border bg-theme-warning-bg px-4 py-3 text-sm text-theme-warning">
          {first.sport_name} and {second.sport_name} do not share their attributes: pick two players
          of the same sport to compare them.
        </p>
      )}
    </section>
  );
};
