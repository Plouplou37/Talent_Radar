import { Badge } from '@/shared/ui';

const STATUS = {
  uploaded: { label: 'Uploaded', variant: 'neutral' },
  processing: { label: 'Analysing', variant: 'ai' },
  analysed: { label: 'Analysed', variant: 'success' },
  failed: { label: 'Failed', variant: 'error' },
};

/** Where a match stands: uploaded, being analysed, analysed, failed. */
export const MatchStatusBadge = ({ status, size = 'md' }) => {
  const { label, variant } = STATUS[status] || { label: status, variant: 'neutral' };
  return (
    <Badge variant={variant} size={size} dot>
      {label}
    </Badge>
  );
};
