import React from 'react';
import { Link } from 'react-router';
import { ArrowRight, Check } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useProducts } from '../../lib/hooks/useProducts';
import { LandingHero } from '../components/LandingHero';
import { ProductCard } from '../components/ProductCard';
import type { Product } from '../data/mockData';
import '../../styles/landing-page.css';

const photoUrl = (id: string, width: number) =>
  `https://images.unsplash.com/photo-${id}?w=${width}&q=80&fit=crop`;

const TICKER_ITEMS = [
  'Shop local', 'Pay with EcoCash', 'Sellers approved by our team',
  'Same-day InDrive delivery', 'Made in Zimbabwe',
];

// Deliberately different from the categories in LandingHero. `cat` must match a
// category sellers can list under (see `categories` in mockData).
const BROWSE_CATEGORIES = [
  { label: 'Crafts', cat: 'Handmade & Crafts',    photo: '1596626417050-39c7f6ddd2c9' },
  { label: 'Home',   cat: 'Home & Furniture',     photo: '1555041469-a586c61ea9bc' },
  { label: 'Tech',   cat: 'Phones & Computers',   photo: '1568746980529-9061a45c8c88' },
  { label: 'Thrift', cat: 'Thrift / Second Hand', photo: '1770012117468-9b1ee7aba977' },
];

const PLANS = [
  {
    name: 'Early access', price: '$0', per: 'for 6 months', note: 'For the first 1,000 sellers',
    features: ['Your own branded storefront', 'Featured in the marketplace', 'No store fees for 6 months'],
  },
  {
    name: 'Verified store', price: '$2', per: 'a month', note: 'After your free period',
    features: ['Everything in early access', 'Seller dashboard and analytics', 'Verified seller badge', 'EcoCash payouts', 'Priority support'],
  },
];

const ROADMAP = [
  { year: '2025–26', status: 'Happening now',  title: 'Onboard 1,000 sellers',   desc: 'Recruit and approve 1,000 quality Zimbabwean sellers before opening up to every buyer.' },
  { year: '2026',    status: 'In development', title: 'Better local search',     desc: 'Filter products by category, city, price and seller rating.' },
  { year: '2026–27', status: 'Planned',        title: 'EcoCash escrow payments', desc: 'Pay with EcoCash, Innbucks or OneMoney. Sellers are paid once delivery is confirmed.' },
  { year: '2027',    status: 'Planned',        title: 'Live delivery tracking',  desc: 'Real-time updates from InDrive, DHL and trusted couriers, or collect from the seller.' },
];

const SELLER_CHECKS = [
  { label: 'Business documents', note: 'Proof of registration' },
  { label: 'Address',            note: 'Physical location' },
  { label: 'Identity',           note: 'National ID or passport' },
  { label: 'Payment details',    note: 'EcoCash or bank account' },
  { label: 'Msika approval',     note: 'Reviewed by a person' },
];

const AWNING_STRIPES = 31;

const SectionHead = ({ title, to, link }: { title: string; to: string; link: string }) => (
  <div className="hp-head">
    <h2 className="hp-title">{title}</h2>
    <Link to={to} className="hp-more">{link} <ArrowRight strokeWidth={2.4} aria-hidden="true" /></Link>
  </div>
);

const ProductRow = ({ products }: { products: Product[] }) => (
  <div className="hp-products">
    {products.map(p => <ProductCard key={p.id} product={p} />)}
  </div>
);

export const LandingPage = () => {
  const { user, formatPrice } = useStore();
  const { products } = useProducts({ limit: 100 });

  const topRated = [...products].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount).slice(0, 5);
  const deals = products.filter(p => p.originalPrice && p.originalPrice > p.price).slice(0, 4);
  const newProducts = products.filter(p => p.isNew).slice(0, 4);

  return (
    <div className="hp">
      <LandingHero />

      <div className="hp-ticker" aria-hidden="true">
        <div className="hp-ticker-track">
          {/* Two identical halves, so sliding by 50% loops without a jump */}
          {[0, 1, 2, 3].flatMap(n => TICKER_ITEMS.map(item => <span key={`${n}-${item}`}>{item}</span>))}
        </div>
      </div>

      <section className="hp-section" aria-label="Browse by category">
        <SectionHead title="Find your thing" to="/all-categories" link="All categories" />
        <div className="hp-mosaic">
          {BROWSE_CATEGORIES.map(c => (
            <Link key={c.label} to={`/categories?cat=${encodeURIComponent(c.cat)}`} className="hp-tile">
              <img src={photoUrl(c.photo, 1200)} alt="" loading="lazy" />
              <span className="lh-label">{c.label} <ArrowRight strokeWidth={2.4} aria-hidden="true" /></span>
            </Link>
          ))}
        </div>
      </section>

      {topRated.length > 0 && (
        <section className="hp-section hp-flush" aria-label="Top rated products">
          <SectionHead title="Top rated" to="/shop?filter=top-rated" link="All top rated" />
          <div className="hp-rated">
            {topRated.map(p => (
              <Link key={p.id} to={`/product/${p.id}`} className="hp-tile">
                <img src={p.image} alt="" loading="lazy" />
                <span className="lh-label">
                  <span className="hp-tile-name">{p.name}</span>
                  <span className="hp-tile-price">{formatPrice(p.price)}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {deals.length > 0 && (
        <section className="hp-section hp-green" aria-label="Deals">
          <SectionHead title="Good deals" to="/shop?filter=deals" link="All deals" />
          <ProductRow products={deals} />
        </section>
      )}

      {newProducts.length > 0 && (
        <section className="hp-section" aria-label="New arrivals">
          <SectionHead title="Just landed" to="/shop?filter=new" link="All new arrivals" />
          <ProductRow products={newProducts} />
        </section>
      )}

      <section className="hp-stall" aria-label="Sell on Msika">
        <div className="hp-awning" aria-hidden="true">
          {Array.from({ length: AWNING_STRIPES }, (_, i) => <span key={i} />)}
        </div>
        <div className="hp-stall-body">
          <div className="hp-pitch">
            <h2 className="hp-title">Open your stall</h2>
            <p>Set up your own storefront, reach buyers across Zimbabwe and get paid with EcoCash.</p>
            <Link to={user ? '/seller-onboarding' : '/signup?role=seller'} className="hp-cta">
              Start selling <ArrowRight strokeWidth={2.4} aria-hidden="true" />
            </Link>
          </div>
          {PLANS.map(plan => (
            <div key={plan.name} className="hp-plan">
              <h3>{plan.name}</h3>
              <p className="hp-plan-note">{plan.note}</p>
              <p className="hp-price"><strong>{plan.price}</strong> {plan.per}</p>
              <ul>
                {plan.features.map(f => <li key={f}><Check strokeWidth={2.6} aria-hidden="true" /> {f}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="hp-section hp-dark" aria-label="Platform roadmap">
        <div className="hp-head">
          <h2 className="hp-title">Where we're headed</h2>
          <p>We're building Msika in public. These are the milestones we're working towards.</p>
        </div>
        <ol className="hp-roadmap">
          {ROADMAP.map((r, i) => (
            <li key={r.title} className={i === 0 ? 'is-now' : undefined}>
              <span className="hp-year">{r.year}</span>
              <span className="hp-status">{r.status}</span>
              <h3>{r.title}</h3>
              <p>{r.desc}</p>
            </li>
          ))}
        </ol>

        <div className="hp-checks">
          <div>
            <h3>Five checks for every seller</h3>
            <p>Full verification launches in 2027. Until then, the Msika team approves every seller by hand.</p>
          </div>
          <ul>
            {SELLER_CHECKS.map(c => <li key={c.label}><strong>{c.label}</strong><span>{c.note}</span></li>)}
          </ul>
        </div>
      </section>

      <section className="hp-contact" aria-label="Get in touch">
        <h2 className="hp-woven"><span>Talk</span> <span>to us.</span></h2>
        <div className="hp-contact-row">
          <p>Questions about buying, selling or partnerships? Message the Msika team, Monday to Saturday, 8 am to 8 pm. We typically reply within an hour.</p>
          <a href="https://wa.me/263778108027" target="_blank" rel="noopener noreferrer" className="hp-whatsapp">
            <span>WhatsApp <span className="hp-number">+263 77 810 8027</span></span>
            <span className="hp-whatsapp-btn">Message us</span>
          </a>
        </div>
      </section>
    </div>
  );
};
