import { tabs as styles } from './styles';

/**
 * Segmented tabs.
 * @param {Object} props
 * @param {Array<{key: string, label: React.ReactNode, count?: number}>} props.tabs
 * @param {string} props.value - The key of the tab shown
 * @param {Function} props.onChange - Called with the key of the tab picked
 */
export const Tabs = ({ tabs, value, onChange, className = '' }) => (
  <div role="tablist" className={`${styles.group} ${className}`}>
    {tabs.map(tab => {
      const active = tab.key === value;
      return (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange?.(tab.key)}
          className={`${styles.tab} ${active ? styles.active : styles.inactive}`}
        >
          {tab.label}
          {tab.count !== undefined && tab.count !== null && (
            <span
              className={`rounded-full px-1.5 text-[0.7rem] tabular-nums ${
                active ? 'bg-surface-bg text-content-secondary' : 'bg-surface text-content-muted'
              }`}
            >
              {tab.count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);
