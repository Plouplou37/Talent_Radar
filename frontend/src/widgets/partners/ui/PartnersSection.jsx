import { ArrowTopRightOnSquareIcon } from '@heroicons/react/24/outline';
import { PARTNERS } from '@/shared/config';
import { PartnerMark } from '@/shared/ui';

/** The partners of the hackathon, one panel each: on the home page. */
export const PartnersSection = () => (
  <ul className="grid gap-4 sm:grid-cols-2">
    {PARTNERS.map(partner => (
      <li key={partner.key}>
        <a
          href={partner.url}
          target="_blank"
          rel="noreferrer"
          className="group flex h-full items-center justify-between gap-6 rounded-xl border border-border bg-surface px-6 py-5 transition-colors hover:border-border-hover"
        >
          <div className="min-w-0">
            <PartnerMark partner={partner} size="lg" />
            <p className="mt-3 eyebrow">{partner.role}</p>
            {partner.text && <p className="mt-1 text-sm text-content-secondary">{partner.text}</p>}
          </div>
          <ArrowTopRightOnSquareIcon
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-content-muted transition-colors group-hover:text-content"
          />
        </a>
      </li>
    ))}
  </ul>
);
