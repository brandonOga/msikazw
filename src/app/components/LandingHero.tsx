import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowRight, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import '../../styles/landing-hero.css';

// `cat` must match a category sellers can list under (see `categories` in mockData),
// otherwise the card opens an empty results page.
const HERO_CATEGORIES = [
  { label: 'Fashion',   cat: 'Fashion & Clothing',     photo: '1536960495701-78905c1f6c41', position: '50% 25%' },
  { label: 'Beauty',    cat: 'Beauty & Personal Care', photo: '1613876215075-276fd62c89a4', position: '50% 30%' },
  { label: 'Shoes',     cat: 'Heels & Sandals',        photo: '1543163521-1bf539c55dd2',    position: '50% 50%' },
  { label: 'Groceries', cat: 'Food & Groceries',       photo: '1542838132-92c53300491e',    position: '50% 50%' },
];

const AWNING_STRIPES = 7;

const photoUrl = (id: string, width: number) =>
  `https://images.unsplash.com/photo-${id}?w=${width}&q=80&fit=crop`;

export const LandingHero = () => {
  const { user } = useStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const term = query.trim();
    if (term) navigate(`/search?q=${encodeURIComponent(term)}`);
  };

  return (
    <section className="lh" aria-label="Welcome to Msika">
      <h1 className="lh-title"><span>Shop</span> <span>Local.</span></h1>

      <div className="lh-row">
        <p>Zimbabwe's growing online marketplace. Browse products from verified local sellers, all in one place.</p>
        <form className="lh-search" role="search" onSubmit={handleSearch}>
          <Search aria-hidden="true" />
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search products"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
          <button type="submit">Search</button>
        </form>
      </div>

      <div className="lh-cards">
        {HERO_CATEGORIES.map(c => (
          <Link key={c.label} to={`/categories?cat=${encodeURIComponent(c.cat)}`} className="lh-card">
            <img
              src={photoUrl(c.photo, 800)}
              srcSet={`${photoUrl(c.photo, 400)} 400w, ${photoUrl(c.photo, 800)} 800w`}
              sizes="(max-width: 820px) 42vw, 30vw"
              alt=""
              style={{ objectPosition: c.position }}
            />
            <span className="lh-label">{c.label} <ArrowRight strokeWidth={2.4} aria-hidden="true" /></span>
          </Link>
        ))}

        <Link to={user ? '/seller-onboarding' : '/signup?role=seller'} className="lh-card lh-sell">
          <span className="lh-awning" aria-hidden="true">
            {Array.from({ length: AWNING_STRIPES }, (_, i) => <span key={i} />)}
          </span>
          <span className="lh-sell-title">Sell on Msika</span>
          <span className="lh-label">Start selling <ArrowRight strokeWidth={2.4} aria-hidden="true" /></span>
        </Link>
      </div>
    </section>
  );
};
