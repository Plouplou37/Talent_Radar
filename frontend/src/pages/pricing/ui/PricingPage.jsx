import { useState } from 'react';
import toast from 'react-hot-toast';
import { useMeta } from '@/entities/meta';
import { recruiterApi, useRecruiter } from '@/entities/recruiter';
import { useViewer } from '@/entities/viewer';
import { ATHLETE_FEATURES, FeatureList, formatPrice } from '@/features/upgrade';
import { errorMessage } from '@/shared/api';
import { Badge, Button, PageHeader, PageLoader, pageLayout } from '@/shared/ui';

const SCOUT_ACCESS_FEATURES = [
  'Anonymous cards of every visible player',
  'Ratings, statistics and progression',
  'Filters by sport, position, age and level',
  'Shortlist',
];

const PlanColumn = ({
  audience,
  name,
  price,
  period,
  note,
  features,
  highlighted = false,
  badge,
  children,
}) => (
  <section
    className={`flex flex-col rounded-xl border p-6 ${
      highlighted ? 'border-primary bg-primary-dark' : 'border-border bg-surface'
    }`}
  >
    <div className="flex min-h-6 items-center justify-between gap-2">
      <p className="eyebrow">{audience}</p>
      {badge}
    </div>
    <h2 className="mt-2 text-lg font-semibold text-content">{name}</h2>
    <p className="mt-3 flex items-baseline gap-1.5">
      <span className="text-3xl font-bold tracking-tight text-content tabular-nums">{price}</span>
      {period && <span className="text-sm text-content-muted">/ {period}</span>}
    </p>
    <p className="mt-2 text-sm text-content-secondary lg:min-h-10">{note}</p>
    <div className="mt-5 flex-1">
      <FeatureList items={features} accent={highlighted} />
    </div>
    {children && <div className="mt-6">{children}</div>}
  </section>
);

const PricingPage = () => {
  const { meta } = useMeta();
  const { isRecruiter, setRole } = useViewer();
  const { isPro, openUpgrade, refresh } = useRecruiter();
  const [resetting, setResetting] = useState(false);

  const plan = meta?.plans?.[0];
  if (!plan) return <PageLoader />;

  const backToFree = async () => {
    setResetting(true);
    try {
      await recruiterApi.resetPlan();
      await refresh();
      toast.success('Back on the free plan');
    } catch (error) {
      toast.error(errorMessage(error, 'The plan could not be changed.'));
    } finally {
      setResetting(false);
    }
  };

  let action;
  if (isPro) {
    action = (
      <div className="space-y-2">
        <Button variant="secondary" className="w-full" disabled>
          Active
        </Button>
        <button
          type="button"
          onClick={backToFree}
          disabled={resetting}
          className="block w-full text-center text-xs text-content-muted transition-colors hover:text-content disabled:opacity-50"
        >
          Back to the free plan (demo)
        </button>
      </div>
    );
  } else if (isRecruiter) {
    action = (
      <Button className="w-full" onClick={openUpgrade}>
        Unlock {plan.name}
      </Button>
    );
  } else {
    action = (
      <Button variant="secondary" className="w-full" onClick={() => setRole('recruiter')}>
        View as a recruiter
      </Button>
    );
  }

  return (
    <div className={pageLayout.container}>
      <PageHeader
        title="Pricing"
        subtitle="Athletes and clubs never pay. Recruiters pay to know who is behind a card, and to get in touch."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <PlanColumn
          audience="Athletes and clubs"
          name="Player and Club"
          price="Free"
          period="always"
          note="You bring the footage: it is what the platform is made of."
          features={ATHLETE_FEATURES}
        />
        <PlanColumn
          audience="Recruiters"
          name="Scout Access"
          price="Free"
          note="For verified organisations: clubs, academies, agencies, universities."
          features={SCOUT_ACCESS_FEATURES}
        />
        <PlanColumn
          audience="Recruiters"
          name={plan.name}
          price={formatPrice(plan.amount, plan.currency)}
          period={plan.period}
          note={plan.tagline}
          features={plan.features}
          highlighted
          badge={isPro ? <Badge variant="success">Current plan</Badge> : null}
        >
          {action}
        </PlanColumn>
      </div>

      <p className="text-sm text-content-muted">
        Placement: a success fee on signed contracts is planned later, where sports regulation
        allows it.
      </p>
    </div>
  );
};

export default PricingPage;
