// A contact request, as its badge reads.
const STATUSES = {
  pending: { label: 'Pending', variant: 'warning' },
  accepted: { label: 'Accepted', variant: 'success' },
  declined: { label: 'Declined', variant: 'error' },
};

/** 'accepted' -> {label: 'Accepted', variant: 'success'} (a Badge variant). */
export const contactStatus = status => STATUSES[status] || { label: status, variant: 'neutral' };
