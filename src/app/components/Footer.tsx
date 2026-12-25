import React from 'react';
import { Link } from 'react-router';
import { useStore } from '../context/StoreContext';
import { MsikaLogo } from './MsikaLogo';
import { useCategories } from '../../lib/categories';
import '../../styles/site-footer.css';

// Shown only while the category exists and isn't hidden (admins manage them).
const SHOP_CATEGORIES = [
  'Fashion & Clothing', 'Beauty & Personal Care', 'Food & Groceries', 'Phones & Computers', 'Thrift / Second Hand',
];

const PAYMENT_METHODS = ['EcoCash', 'Innbucks', 'OneMoney', 'Cash on Delivery', 'Bank Transfer'];

export const Footer = () => {
  const { user } = useStore();
  const live = new Set(useCategories().map(c => c.name));

  return (
    <footer className="sf">
      <div className="sf-flag" aria-hidden="true"><span /><span /><span /></div>

      <div className="sf-main">
        <div className="sf-about">
          <Link to="/" aria-label="Msika home"><MsikaLogo size="lg" color="light" /></Link>
          <p>Empowering Zimbabwe's youth entrepreneurs to sell online, powered by mobile money and local delivery.</p>
          <h2>Ways to pay</h2>
          <ul className="sf-pay">
            {PAYMENT_METHODS.map(m => <li key={m}>{m}</li>)}
          </ul>
        </div>

        <nav aria-label="Shop">
          <h2>Shop</h2>
          <ul>
            {SHOP_CATEGORIES.filter(c => live.has(c)).map(c => (
              <li key={c}><Link to={`/categories?cat=${encodeURIComponent(c)}`}>{c}</Link></li>
            ))}
            <li><Link to="/all-categories">All categories</Link></li>
          </ul>
        </nav>

        <nav aria-label="Sell">
          <h2>Sell</h2>
          <ul>
            <li><Link to={user ? '/seller-onboarding' : '/signup?role=seller'}>Become a seller</Link></li>
            <li><Link to="/shops">Browse shops</Link></li>
          </ul>
        </nav>

        <nav aria-label="Support">
          <h2>Support</h2>
          <ul>
            <li><Link to="/orders">Track an order</Link></li>
            <li><Link to="/dashboard">My account</Link></li>
            <li><Link to="/cart">Shopping cart</Link></li>
            <li><Link to="/trust-center">Trust and safety</Link></li>
            <li><Link to="/contact">Contact us</Link></li>
          </ul>
        </nav>
      </div>

      <p className="sf-made">Made in Zimbabwe</p>

      <div className="sf-legal">
        <p>&copy; {new Date().getFullYear()} Msika Zimbabwe</p>
        <Link to="/terms">Terms</Link>
        <Link to="/privacy">Privacy</Link>
      </div>
    </footer>
  );
};
