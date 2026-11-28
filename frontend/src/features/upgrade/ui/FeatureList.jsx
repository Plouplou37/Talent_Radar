import { CheckIcon } from '@heroicons/react/24/outline';

/**
 * What a plan gives, one checked line each.
 * @param {Object} props
 * @param {string[]} props.items - The lines
 * @param {boolean} props.accent - Checks in the action colour (the paid plan)
 */
export const FeatureList = ({ items = [], accent = false }) => (
  <ul className="space-y-2">
    {items.map(item => (
      <li key={item} className="flex gap-2 text-sm text-content-secondary">
        <CheckIcon
          className={`mt-0.5 h-4 w-4 shrink-0 ${accent ? 'text-theme-primary' : 'text-content-muted'}`}
          aria-hidden="true"
        />
        <span>{item}</span>
      </li>
    ))}
  </ul>
);
