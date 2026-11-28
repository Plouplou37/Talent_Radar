import { ChevronRightIcon } from '@heroicons/react/16/solid';
import { Link } from 'react-router-dom';
import { pageHeader } from './styles';

/** The trail above a page title: "Home" first, the page itself last. */
const Breadcrumb = ({ items }) => (
  <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-xs">
    <Link to="/" className="text-content-muted hover:text-content transition-colors">
      Home
    </Link>
    {items.map((item, index) => (
      <span key={`${item.label}-${index}`} className="flex items-center gap-1">
        <ChevronRightIcon className="h-3 w-3 text-content-muted" />
        {item.href ? (
          <Link to={item.href} className="text-content-muted hover:text-content transition-colors">
            {item.label}
          </Link>
        ) : (
          <span className="text-content-secondary">{item.label}</span>
        )}
      </span>
    ))}
  </nav>
);

/**
 * Page header shared by every screen: optional breadcrumb, title, subtitle,
 * actions on the right of the title, a hairline below.
 * @param {Object} props
 * @param {Array<{label: string, href?: string}>} props.breadcrumb - Trail after "Home"
 * @param {React.ReactNode} props.title - Page title
 * @param {React.ReactNode} props.subtitle - Optional line under the title
 * @param {React.ReactNode} props.meta - Optional small line under the subtitle
 * @param {React.ReactNode} props.actions - Buttons shown on the right of the title
 */
export const PageHeader = ({ breadcrumb, title, subtitle, meta, actions }) => (
  <div>
    {breadcrumb && <Breadcrumb items={breadcrumb} />}
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className={pageHeader.title}>{title}</h1>
        {subtitle && <p className={pageHeader.subtitle}>{subtitle}</p>}
        {meta && <div className="mt-2 text-xs text-content-muted">{meta}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
    <div className={pageHeader.hairline} />
  </div>
);
