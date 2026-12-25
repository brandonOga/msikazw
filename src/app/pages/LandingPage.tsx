import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Check, Clock, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useProducts } from '../../lib/hooks/useProducts';
import { LandingHero } from '../components/LandingHero';
import { ProductCard } from '../components/ProductCard';
import type { Product } from '../data/mockData';
import '../../styles/landing-page.css';
import { useSiteSettings } from '../../lib/siteSettings';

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

// The chat in the contact section: customer questions and the Msika team's replies.
// Keep the replies true to what the site does (see Orders, the trust page and the
// payment methods in Footer).
const TALK_CHAT: { from: 'customer' | 'team'; text: string }[] = [
  { from: 'customer', text: 'Where is my order?' },
  { from: 'team',     text: 'Open My orders to follow it from payment to delivery.' },
  { from: 'customer', text: 'How do I open a shop?' },
  { from: 'team',     text: 'Tap Start selling. Our team reviews every seller before their shop opens.' }, // swapped when sellers are auto-approved
  { from: 'customer', text: 'Can I pay with EcoCash?' },
  { from: 'team',     text: 'Yes, and InnBucks, OneMoney, cash on delivery or bank transfer too.' },
];

/** How long the typing dots show before each bubble, and the pause after it. */
const TYPING_MS = 900;
const PAUSE_MS = 350;

/** Each time the card scrolls into view, each bubble shows typing dots and then
    pops in, one after another. It resets once the card is fully off screen. Every bubble keeps its space throughout, so
    nothing moves as they appear. */
const TalkChat = () => {
  const ref = useRef<HTMLUListElement>(null);
  const { autoApproveSellers } = useSiteSettings();
  const chat = autoApproveSellers
    ? TALK_CHAT.map((m, i) => i === 3 ? { ...m, text: 'Tap Start selling and fill in your shop details. It opens as soon as you finish.' } : m)
    : TALK_CHAT;
  // Each bubble takes two steps: 2i + 1 shows its typing dots, 2i + 2 shows it
  const [step, setStep] = useState(0);
  const last = TALK_CHAT.length * 2;

  useEffect(() => {
    const el = ref.current;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!el || reduced || typeof IntersectionObserver === 'undefined') { setStep(last); return; }
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) setStep(0);                              // fully off screen: reset
      else if (entry.intersectionRatio >= 0.25) setStep(s => s || 1);    // a quarter in view: play
    }, { threshold: [0, 0.25] });
    io.observe(el);
    return () => io.disconnect();
  }, [last]);

  useEffect(() => {
    if (step === 0 || step >= last) return;
    const t = setTimeout(() => setStep(s => s + 1), step % 2 ? TYPING_MS : PAUSE_MS);
    return () => clearTimeout(t);
  }, [step, last]);

  return (
    <ul ref={ref}>
      {chat.map((m, i) => {
        const state = step >= 2 * i + 2 ? 'is-shown' : step === 2 * i + 1 ? 'is-typing' : undefined;
        return (
          <li key={m.text} className={[m.from === 'team' ? 'is-team' : '', state].filter(Boolean).join(' ') || undefined}>
            <span className="sr-only">{m.from === 'team' ? 'Msika team: ' : 'Customer: '}</span>
            <span>{m.text}</span>
            {state === 'is-typing' && <span className="hp-typing" aria-hidden="true"><i /><i /><i /></span>}
          </li>
        );
      })}
    </ul>
  );
};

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

// The link sits beside the title on wide screens and below the content on phones.
const Shelf = ({ title, to, link, children }: { title: string; to: string; link: string; children: React.ReactNode }) => (
  <div className="hp-shelf">
    <h2 className="pg-h2">{title}</h2>
    <div className="hp-shelf-content">{children}</div>
    <Link to={to} className="hp-more">{link} <ArrowRight strokeWidth={2.4} aria-hidden="true" /></Link>
  </div>
);

const ProductRow = ({ products }: { products: Product[] }) => (
  <div className="hp-products">
    {products.map(p => <ProductCard key={p.id} product={p} />)}
  </div>
);

export const LandingPage = () => {
  const { user } = useStore();
  const { products } = useProducts({ limit: 100 });

  const topRated = [...products].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount).slice(0, 5);
  const deals = products.filter(p => p.originalPrice && p.originalPrice > p.price).slice(0, 5);
  const newProducts = products.filter(p => p.isNew).slice(0, 5);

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
        <Shelf title="Find your thing" to="/all-categories" link="All categories">
          <div className="hp-mosaic">
            {BROWSE_CATEGORIES.map(c => (
              <Link key={c.label} to={`/categories?cat=${encodeURIComponent(c.cat)}`} className="hp-tile">
                <img src={photoUrl(c.photo, 1000)} alt="" loading="lazy" />
                <span className="lh-label">{c.label} <ArrowRight strokeWidth={2.4} aria-hidden="true" /></span>
              </Link>
            ))}
          </div>
        </Shelf>
      </section>

      {topRated.length > 0 && (
        <section className="hp-section hp-flush" aria-label="Top rated products">
          <Shelf title="Top rated" to="/shop?filter=top-rated" link="All top rated">
            <ProductRow products={topRated} />
          </Shelf>
        </section>
      )}

      {deals.length > 0 && (
        <section className="hp-section hp-green" aria-label="Deals">
          <Shelf title="Good deals" to="/shop?filter=deals" link="All deals">
            <ProductRow products={deals} />
          </Shelf>
        </section>
      )}

      {newProducts.length > 0 && (
        <section className="hp-section" aria-label="New arrivals">
          <Shelf title="Just landed" to="/shop?filter=new" link="All new arrivals">
            <ProductRow products={newProducts} />
          </Shelf>
        </section>
      )}

      <section className="hp-stall" aria-label="Sell on Msika">
        <div className="hp-awning" aria-hidden="true">
          {Array.from({ length: AWNING_STRIPES }, (_, i) => <span key={i} />)}
        </div>
        <div className="hp-stall-body">
          <div className="hp-pitch">
            <h2 className="pg-h2">Open your stall</h2>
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
          <h2 className="pg-h2">Where we're headed</h2>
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

      <section className="hp-section" aria-label="Get in touch">
        <div className="hp-talk">
          <div className="hp-talk-main">
            <h2 className="pg-h2">Talk to us</h2>
            <p>Questions about buying, selling or partnerships? The Msika team answers on WhatsApp.</p>
            <p className="hp-talk-hours"><Clock aria-hidden="true" /> Monday to Saturday, 8 am to 8 pm</p>
            <a href="https://wa.me/263778108027" target="_blank" rel="noopener noreferrer" className="hp-talk-btn">
              <MessageCircle strokeWidth={2.2} aria-hidden="true" />
              <span>Message us on WhatsApp <small>+263 77 810 8027</small></span>
              <ArrowRight strokeWidth={2.4} aria-hidden="true" />
            </a>
            <Link to="/contact" className="hp-talk-alt">Or send us a message</Link>
          </div>
          <div className="hp-talk-chat">
            <p className="hp-talk-label">How we help</p>
            <TalkChat />
          </div>
        </div>
      </section>
    </div>
  );
};
