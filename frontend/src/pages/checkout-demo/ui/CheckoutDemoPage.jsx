import { InformationCircleIcon, LockClosedIcon } from '@heroicons/react/24/outline';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { recruiterApi } from '@/entities/recruiter';
import { useViewer } from '@/entities/viewer';
import { checkoutFrom, formatPrice } from '@/features/upgrade';
import { errorMessage } from '@/shared/api';
import { BRAND, partnerOf } from '@/shared/config';
import { useAsync } from '@/shared/lib';
import { Button, LoadingSpinner, PartnerMark } from '@/shared/ui';

const returnPath = order => `/checkout/return?order=${encodeURIComponent(order)}`;

// A card form that takes nothing: the fields are filled and cannot be changed.
const CardField = ({ label, value, className = '' }) => (
  <label className={`block ${className}`}>
    <span className="mb-1.5 block text-xs font-medium text-content-secondary">{label}</span>
    <input className="form-input w-full" value={value} disabled readOnly />
  </label>
);

const Notice = ({ title, text, children }) => (
  <div className="px-6 py-8 text-center">
    <p className="text-base font-semibold text-content">{title}</p>
    {text && <p className="mt-1.5 text-sm text-content-secondary">{text}</p>}
    {children && <div className="mt-5 flex justify-center gap-2">{children}</div>}
  </div>
);

/**
 * The checkout of the demo: it stands where the payment provider's page is,
 * and takes no money.
 */
const CheckoutDemoPage = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const order = params.get('order') || '';
  // Where the payer was before the checkout: Cancel goes back there.
  const fromParam = params.get('from') || '';
  const from = fromParam.startsWith('/') && !fromParam.startsWith('//') ? fromParam : '';
  const { personas } = useViewer();
  const [paying, setPaying] = useState(false);

  const { data, error, loading } = useAsync(
    () => (order ? recruiterApi.confirm(order) : Promise.resolve(null)),
    [order]
  );

  const pay = async () => {
    setPaying(true);
    try {
      await recruiterApi.payDemo(order);
      navigate(returnPath(order));
    } catch (failure) {
      setPaying(false);
      toast.error(errorMessage(failure, 'The payment did not go through.'));
    }
  };

  const toPricing = () => navigate('/pricing');
  const cancel = () => navigate(checkoutFrom(from || '/pricing'));
  const amount = data
    ? formatPrice(data.package?.amount, data.package?.currency, { cents: true })
    : '';

  let content;
  if (!order) {
    content = (
      <Notice title="No order to pay" text="This page opens from the Scout Pro package.">
        <Button variant="secondary" onClick={toPricing}>
          Back to pricing
        </Button>
      </Notice>
    );
  } else if (loading) {
    content = (
      <div className="flex justify-center px-6 py-12">
        <LoadingSpinner label="Loading the order" />
      </div>
    );
  } else if (error || !data) {
    content = (
      <Notice title="Order not found" text={errorMessage(error, 'This order does not exist.')}>
        <Button variant="secondary" onClick={toPricing}>
          Back to pricing
        </Button>
      </Notice>
    );
  } else if (data.status === 'paid') {
    content = (
      <Notice title="This order is already paid">
        <Button onClick={() => navigate(returnPath(order))}>Continue</Button>
      </Notice>
    );
  } else if (data.provider !== 'demo') {
    content = (
      <Notice
        title="This order is paid at the payment provider"
        text="Start again from the package to open its checkout."
      >
        <Button variant="secondary" onClick={toPricing}>
          Back to pricing
        </Button>
      </Notice>
    );
  } else {
    content = (
      <>
        <div className="border-b border-border px-6 py-5">
          <p className="eyebrow">Order</p>
          <div className="mt-2 flex items-baseline justify-between gap-4">
            <p className="text-base font-semibold text-content">{data.package?.name}</p>
            <p className="text-base font-semibold text-content tabular-nums">{amount}</p>
          </div>
          <p className="mt-1 text-sm text-content-muted">
            {BRAND.name}, billed to {personas?.recruiter?.organisation || 'your organisation'}
          </p>
        </div>

        <div className="space-y-4 px-6 py-5">
          <CardField label="Name on card" value={personas?.recruiter?.name || 'Demo recruiter'} />
          <CardField label="Card number" value="0000 0000 0000 0000" />
          <div className="grid grid-cols-2 gap-4">
            <CardField label="Expiry" value="12 / 30" />
            <CardField label="Security code" value="000" />
          </div>
        </div>

        <div className="space-y-2 px-6 pb-6">
          <Button className="w-full" size="lg" icon={LockClosedIcon} loading={paying} onClick={pay}>
            Pay {amount}
          </Button>
          <Button variant="ghost" className="w-full" disabled={paying} onClick={cancel}>
            Cancel
          </Button>
          <div className="flex items-center justify-center gap-1.5 pt-2 text-xs text-content-muted">
            <span>Payments by</span>
            <PartnerMark partner={partnerOf('mollie')} size="sm" />
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="flex min-h-screen items-start justify-center bg-surface-bg px-4 py-10 sm:items-center">
      <div className="w-full max-w-md space-y-4 animate-fade-in">
        <img src={BRAND.logo} alt={BRAND.name} className="mx-auto h-20 w-auto" />
        <div
          role="note"
          className="flex gap-2.5 rounded-lg border border-accent-blue/35 bg-accent-blue/10 px-4 py-3 text-sm text-content-secondary"
        >
          <InformationCircleIcon
            className="mt-0.5 h-4 w-4 shrink-0 text-accent-blue"
            aria-hidden="true"
          />
          <p>
            <span className="font-semibold text-content">Demo checkout</span>: no money is taken.
            With a Mollie key, this step is Mollie&apos;s own payment page.
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface">{content}</div>
      </div>
    </div>
  );
};

export default CheckoutDemoPage;
