import React from 'react';
import { Link } from 'react-router';
import { ArrowRight, CheckCircle, MessageCircle, Search, X } from 'lucide-react';
import { Breadcrumbs, type Crumb } from './Breadcrumbs';
import { SellerBanner } from './SellerBanner';
import { SellerLogo } from './SellerLogo';

/** Big page title, with the breadcrumb above and an optional action beside it. */
export function PageTitle({ title, sub, crumbs, action, tone = 'plain' }: {
  title: React.ReactNode; sub?: React.ReactNode; crumbs?: Crumb[]; action?: React.ReactNode; tone?: 'plain' | 'green' | 'yellow';
}) {
  return (
    <header className={`pg-head pg-head-${tone}`}>
      {crumbs && <Breadcrumbs crumbs={crumbs} />}
      <div className="pg-head-row">
        <div>
          <h1 className="pg-h1">{title}</h1>
          {sub && <div className="pg-head-sub">{sub}</div>}
        </div>
        {action}
      </div>
    </header>
  );
}

/** A title with its content. The link sits beside the title, or after the content on phones. */
export function Shelf({ title, to, onMore, more = 'View all', children }: {
  title: React.ReactNode; to?: string; onMore?: () => void; more?: string; children: React.ReactNode;
}) {
  const label = <>{more} <ArrowRight aria-hidden="true" /></>;
  return (
    <section className="pg-shelf">
      <h2 className="pg-h2">{title}</h2>
      {to
        ? <Link to={to} className="pg-btn pg-btn-line pg-btn-arrow">{label}</Link>
        : onMore && <button type="button" onClick={onMore} className="pg-btn pg-btn-line pg-btn-arrow">{label}</button>}
      <div className="pg-shelf-content">{children}</div>
    </section>
  );
}

export function Awning() {
  return <div className="pg-awning" aria-hidden="true">{Array.from({ length: 23 }, (_, i) => <span key={i} />)}</div>;
}

export function EmptyState({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="pg-empty">
      <h2 className="pg-h2">{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function SearchField({ value, onChange, placeholder, small }: { value: string; onChange: (v: string) => void; placeholder: string; small?: boolean }) {
  return (
    <div className={`pg-field${small ? ' pg-field-sm' : ''}`}>
      <Search aria-hidden="true" />
      <input type="text" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {value && <button type="button" onClick={() => onChange('')} aria-label="Clear search"><X className="w-4 h-4" /></button>}
    </div>
  );
}

export function ShopCard({ seller, badge }: {
  seller: { id: string; name: string; banner: string; logo: string; verified: boolean; location: string; rating: number; reviewCount: number; productCount: number; category: string };
  badge?: string;
}) {
  return (
    <Link to={`/store/${seller.id}`} className="pg-shop">
      <div className="pg-shop-photo">
        <SellerBanner name={seller.name} src={seller.banner} className="" />
        {badge && <span className="pg-shop-tag">{badge}</span>}
      </div>
      <div className="pg-shop-body">
        <SellerLogo name={seller.name} src={seller.logo} className="pg-shop-logo" />
        <div className="min-w-0">
          <h3 className="pg-h3">{seller.name}{seller.verified && <CheckCircle aria-label="Verified" />}</h3>
          <p>{[seller.category, seller.location].filter(Boolean).join(', ')}</p>
          <p>{seller.reviewCount > 0 ? `★ ${seller.rating}` : 'No reviews yet'} · {seller.productCount} {seller.productCount === 1 ? 'item' : 'items'}</p>
        </div>
        <span className="pg-shop-go" aria-hidden="true"><ArrowRight /></span>
      </div>
    </Link>
  );
}

export function ContactBand({ children }: { children: React.ReactNode }) {
  return (
    <section className="pg-contact" aria-label="Get in touch">
      <h2 className="pg-h2">Chat with us</h2>
      <div>
        <p>{children}</p>
        <a href="https://wa.me/263778108027" target="_blank" rel="noopener noreferrer" className="pg-btn">
          <MessageCircle aria-hidden="true" /> Message us on WhatsApp
        </a>
        <p className="mt-4" style={{ fontSize: 'var(--text-base)' }}>Mon to Sat, 8 am to 8 pm.</p>
      </div>
    </section>
  );
}

/** Two-part layout for signing in and up: the market stall beside the form. */
export function AuthShell({ title, wide, children }: { title: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className="pg pg-auth">
      <aside className="pg-auth-side" aria-hidden="true">
        <Awning />
        <p className="pg-h1">{title}</p>
      </aside>
      <main className="pg-auth-main"><div className={wide ? 'max-w-2xl' : 'max-w-md'}>{children}</div></main>
    </div>
  );
}
