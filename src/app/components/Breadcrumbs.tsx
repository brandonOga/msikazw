import { Link } from 'react-router';
import { ChevronRight, Home } from 'lucide-react';

export interface Crumb {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  crumbs: Crumb[];
  className?: string;
}

export function Breadcrumbs({ crumbs, className = '' }: BreadcrumbsProps) {
  return (
    <nav aria-label="Breadcrumb" className={`pg-crumbs flex items-center gap-1.5 flex-wrap ${className}`}>
      <Link
        to="/"
        className="flex items-center shrink-0"
        aria-label="Home"
      >
        <Home className="w-4 h-4" />
      </Link>

      {crumbs.map((crumb, i) => {
        const isLast = i === crumbs.length - 1;
        return (
          <span key={i} className="flex items-center gap-1 min-w-0">
            <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {isLast || !crumb.href ? (
              <span
                className="truncate max-w-[220px]"
                aria-current={isLast ? 'page' : undefined}
              >
                {crumb.label}
              </span>
            ) : (
              <Link
                to={crumb.href}
                className="truncate max-w-[220px]"
              >
                {crumb.label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
