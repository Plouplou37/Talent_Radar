import { CheckCircleIcon, ClockIcon, XCircleIcon } from '@heroicons/react/24/outline';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { recruiterApi, useRecruiter } from '@/entities/recruiter';
import { FeatureList, UNLOCKED, backLabel, checkoutFrom, formatPrice } from '@/features/upgrade';
import { errorMessage } from '@/shared/api';
import { Button, PageLoader } from '@/shared/ui';

// An open payment is asked again every 2 s, for about half a minute.
const RECHECK_MS = 2000;
const MAX_CHECKS = 15;

const FAILURES = {
  failed: 'The payment failed. Nothing was charged.',
  canceled: 'The payment was cancelled. Nothing was charged.',
  expired: 'The payment took too long and has expired. Nothing was charged.',
};

const Panel = ({ icon: Icon, tone, title, text, children }) => (
  <div className="mx-auto max-w-lg animate-fade-in pt-6 sm:pt-12">
    <div className="rounded-xl border border-border bg-surface px-6 py-8 text-center">
      <Icon className={`mx-auto h-12 w-12 ${tone}`} aria-hidden="true" />
      <h1 className="mt-4 text-xl font-bold tracking-tight text-content">{title}</h1>
      {text && <p className="mt-1.5 text-sm text-content-secondary">{text}</p>}
      {children}
    </div>
  </div>
);

const Actions = ({ children }) => (
  <div className="mt-6 flex flex-wrap justify-center gap-2">{children}</div>
);

/**
 * Where the payer comes back to, from Mollie's checkout or from the demo one.
 * The package is granted by the API once the provider says "paid": this page
 * asks, and shows the answer.
 */
const CheckoutReturnPage = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const order = params.get('order') || '';
  const { refresh } = useRecruiter();

  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [checks, setChecks] = useState(0);
  const [checking, setChecking] = useState(false);
  const refreshed = useRef(false);

  const check = useCallback(async () => {
    if (!order) return;
    try {
      const data = await recruiterApi.confirm(order);
      setResult(data);
      setError(null);
    } catch (failure) {
      setError(errorMessage(failure, 'This order could not be checked.'));
    } finally {
      setChecks(count => count + 1);
      setChecking(false);
    }
  }, [order]);

  useEffect(() => {
    check();
  }, [check]);

  const status = result?.status;

  // Still open: the provider may confirm in a moment.
  useEffect(() => {
    if (status !== 'open' || checks >= MAX_CHECKS) return undefined;
    const timer = setTimeout(check, RECHECK_MS);
    return () => clearTimeout(timer);
  }, [status, checks, check]);

  // Paid: the rest of the application learns that the plan has changed.
  useEffect(() => {
    if (status === 'paid' && !refreshed.current) {
      refreshed.current = true;
      refresh();
    }
  }, [status, refresh]);

  const checkAgain = () => {
    setChecking(true);
    check();
  };

  const toPricing = (
    <Button variant="secondary" onClick={() => navigate('/pricing')}>
      Back to pricing
    </Button>
  );

  if (!order) {
    return (
      <Panel
        icon={XCircleIcon}
        tone="text-theme-error"
        title="No order to check"
        text="This page opens when you come back from a payment."
      >
        <Actions>{toPricing}</Actions>
      </Panel>
    );
  }

  if (!result && !error) return <PageLoader label="Checking your payment" />;

  if (!result) {
    return (
      <Panel icon={XCircleIcon} tone="text-theme-error" title="Order not found" text={error}>
        <Actions>
          <Button variant="secondary" loading={checking} onClick={checkAgain}>
            Check again
          </Button>
          {toPricing}
        </Actions>
      </Panel>
    );
  }

  if (status === 'paid') {
    const paid = formatPrice(result.package?.amount, result.package?.currency, { cents: true });
    // Back where the upgrade started; Discover and the shortlist next to it.
    const back = checkoutFrom('/discover');
    const others = [
      { path: '/discover', label: 'Discover' },
      { path: '/shortlist', label: 'Open my shortlist' },
    ].filter(other => other.path !== back.split(/[?#]/)[0]);
    return (
      <Panel
        icon={CheckCircleIcon}
        tone="text-theme-success"
        title={`${result.package?.name || 'Scout Pro'} is active`}
        text={`Payment received: ${paid}.`}
      >
        <div className="mx-auto mt-5 max-w-xs text-left">
          <p className="eyebrow mb-2">Unlocked now</p>
          <FeatureList items={UNLOCKED} accent />
        </div>
        <Actions>
          <Button onClick={() => navigate(back)}>{backLabel(back)}</Button>
          {others.map(other => (
            <Button key={other.path} variant="secondary" onClick={() => navigate(other.path)}>
              {other.label}
            </Button>
          ))}
        </Actions>
      </Panel>
    );
  }

  if (status === 'open') {
    const waiting = checks < MAX_CHECKS;
    return (
      <Panel
        icon={ClockIcon}
        tone="text-theme-warning"
        title="Waiting for the payment"
        text={
          waiting
            ? 'The payment provider has not confirmed it yet. This page checks again by itself.'
            : 'The payment provider has still not confirmed it. If you paid, check again in a moment.'
        }
      >
        <Actions>
          <Button variant="secondary" loading={waiting || checking} onClick={checkAgain}>
            Check again
          </Button>
          {!waiting && toPricing}
        </Actions>
        {error && <p className="mt-3 text-xs text-theme-error">{error}</p>}
      </Panel>
    );
  }

  return (
    <Panel
      icon={XCircleIcon}
      tone="text-theme-error"
      title="The package was not paid"
      text={FAILURES[status] || 'The payment did not go through. Nothing was charged.'}
    >
      <Actions>{toPricing}</Actions>
    </Panel>
  );
};

export default CheckoutReturnPage;
