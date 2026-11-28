import { PARTNERS } from '@/shared/config';
import { PartnerMark } from '@/shared/ui';

/** The partners of the hackathon, one line at the foot of every page. */
export const PartnersFooter = () => (
  <footer className="border-t border-border px-4 py-6 sm:px-6 lg:px-8">
    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs text-content-muted">
      <span className="eyebrow">Hackathon partners</span>
      {PARTNERS.map(partner => (
        <a
          key={partner.key}
          href={partner.url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 opacity-80 transition-opacity hover:opacity-100"
        >
          <PartnerMark partner={partner} size="sm" />
          <span>{partner.role}</span>
        </a>
      ))}
    </div>
  </footer>
);
