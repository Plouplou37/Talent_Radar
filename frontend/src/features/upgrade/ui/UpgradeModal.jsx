import { useState } from 'react';
import toast from 'react-hot-toast';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMeta } from '@/entities/meta';
import { recruiterApi, useRecruiter } from '@/entities/recruiter';
import { errorMessage } from '@/shared/api';
import { partnerOf } from '@/shared/config';
import { Button, LoadingSpinner, Modal, PartnerMark } from '@/shared/ui';
import { rememberCheckoutFrom } from '../lib/checkoutFrom';
import { FREE_FEATURES } from '../lib/plans';
import { formatPrice } from '../lib/price';
import { FeatureList } from './FeatureList';

/**
 * What Scout Pro adds, and the way to its payment.
 * @param {Object} props
 * @param {boolean} props.open - Whether it shows
 * @param {Function} props.onClose - Asked to close
 */
export const UpgradeModal = ({ open, onClose }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { meta } = useMeta();
  const { isPro } = useRecruiter();
  const [starting, setStarting] = useState(false);

  const plan = meta?.plans?.[0];
  const provider = meta?.payments?.provider;

  const startCheckout = async () => {
    if (!plan || starting) return;
    setStarting(true);
    // The page to come back to once paid: kept across the provider's redirect.
    const from = `${location.pathname}${location.search}`;
    rememberCheckoutFrom(from);
    try {
      const checkout = await recruiterApi.checkout(plan.key, window.location.origin);
      const url = checkout?.checkout_url || '';
      if (/^https?:\/\//i.test(url)) {
        // The payment provider's own page: the browser leaves the application.
        window.location.assign(url);
        return;
      }
      setStarting(false);
      onClose?.();
      navigate(`${url}${url.includes('?') ? '&' : '?'}from=${encodeURIComponent(from)}`);
    } catch (error) {
      setStarting(false);
      toast.error(errorMessage(error, 'The checkout could not be opened.'));
    }
  };

  let body;
  if (isPro) {
    body = (
      <div className="space-y-4">
        <p className="text-sm text-content-secondary">
          Scout Pro is active: names and clubs are revealed, and you can request contact.
        </p>
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    );
  } else if (!plan) {
    body = (
      <div className="flex justify-center py-8">
        <LoadingSpinner label="Loading the package" />
      </div>
    );
  } else {
    body = (
      <div className="space-y-5">
        <div>
          <p className="text-sm text-content-secondary">{plan.tagline}</p>
          <p className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold tracking-tight text-content tabular-nums">
              {formatPrice(plan.amount, plan.currency)}
            </span>
            <span className="text-sm text-content-muted">/ {plan.period}</span>
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-surface-bg p-4">
            <p className="eyebrow">Free</p>
            <p className="mt-1 mb-3 text-sm font-semibold text-content">Scout Access</p>
            <FeatureList items={FREE_FEATURES} />
          </div>
          <div className="rounded-lg border border-primary bg-primary-dark p-4">
            <p className="eyebrow">Everything in free, and</p>
            <p className="mt-1 mb-3 text-sm font-semibold text-content">{plan.name}</p>
            <FeatureList items={plan.features} accent />
          </div>
        </div>

        <div>
          <Button className="w-full" size="lg" loading={starting} onClick={startCheckout}>
            Continue to payment
          </Button>
          <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-content-muted">
            <span>Payments by</span>
            <PartnerMark partner={partnerOf('mollie')} size="sm" />
          </div>
          <p className="mt-1 text-center text-xs text-content-muted">
            {provider === 'mollie'
              ? "You pay on Mollie's secure checkout, then come back here."
              : 'Demo checkout: no money is taken.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title="Unlock Scout Pro" size="lg">
      {body}
    </Modal>
  );
};
