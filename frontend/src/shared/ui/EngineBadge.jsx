import { SparklesIcon } from '@heroicons/react/16/solid';
import { Badge } from './Badge';

/**
 * Says that what is shown comes from the simulated engine. Goes wherever a
 * result of the analysis appears: ratings, statistics, events.
 */
export const EngineBadge = ({ className = '' }) => (
  <Badge
    variant="ai"
    icon={SparklesIcon}
    className={className}
    title="The analysis is simulated in this demo: the figures are drawn, not read from the footage."
  >
    Simulated engine
  </Badge>
);
