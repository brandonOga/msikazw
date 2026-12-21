import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router';
import {
  Search, ShoppingBag, User, Store, Menu, X, Package,
  Heart, LogOut, ChevronDown, Bell, LayoutDashboard, ArrowRight,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { MsikaLogo } from './MsikaLogo';
import { useProducts, useTrendingCategories } from '../../lib/hooks/useProducts';
import { getNotificationDestination } from '../../lib/notificationDestination';
import '../../styles/site-header.css';

export const Navbar = () => {
  const { user, logout, cartItemsCount, openCart, currency, toggleCurrency, formatPrice, notifications, unreadCount, markAllRead, markNotificationRead } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const notifsRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close menus on route change
  useEffect(() => {
    setShowMobileMenu(false);
    setShowProfileMenu(false);
    setShowNotifs(false);
    setShowSearch(false);
  }, [location.pathname]);

  // Close notifs on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifsRef.current && !notifsRef.current.contains(e.target as Node)) {
        setShowNotifs(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Focus input when search opens; close on Escape
  useEffect(() => {
    if (showSearch) {
      searchInputRef.current?.focus();
      const handler = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setShowSearch(false);
      };
      document.addEventListener('keydown', handler);
      return () => document.removeEventListener('keydown', handler);
    }
  }, [showSearch]);

  // Debounce the query before hitting the product suggestions lookup
  useEffect(() => {
    if (!showSearch) { setDebouncedQuery(''); return; }
    const t = setTimeout(() => setDebouncedQuery(searchQuery.trim()), 300);
    return () => clearTimeout(t);
  }, [searchQuery, showSearch]);

  const showSuggestions = debouncedQuery.length >= 2;
  const { products: suggestions, loading: suggestionsLoading } = useProducts({
    search: debouncedQuery,
    limit: 5,
    skip: !showSuggestions,
  });
  const { categories: popularCategories } = useTrendingCategories(6);

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/shop', label: 'Browse Products' },
    { to: '/shops', label: 'Shops' },
    { to: '/all-categories', label: 'Categories' },
    ...(user?.role === 'admin' ? [{ to: '/admin-dashboard', label: 'Admin' }] : []),
  ];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery)}`);
      setSearchQuery('');
      setShowSearch(false);
    }
  };

  const handleCategoryClick = (name: string) => {
    navigate(`/categories?cat=${encodeURIComponent(name)}`);
    setSearchQuery('');
    setShowSearch(false);
  };

  const handleSuggestionClick = (productId: string) => {
    navigate(`/product/${productId}`);
    setSearchQuery('');
    setShowSearch(false);
  };

  return (
    <nav className="sh" aria-label="Main">
      <div className="sh-bar">
        <Link to="/" className="sh-logo">
          <MsikaLogo size="lg" color="dark" />
        </Link>

        <div className="sh-links">
          {navLinks.map(link => (
            <Link key={link.to} to={link.to} aria-current={isActive(link.to) ? 'page' : undefined}>
              {link.label}
            </Link>
          ))}
        </div>

          {/* Actions — right */}
          <div className="sh-actions">
            <button onClick={() => setShowSearch(true)} className="sh-search" aria-label="Search">
              <Search aria-hidden="true" />
              <span>Search</span>
            </button>

            <button onClick={openCart} className="sh-icon" aria-label={`Shopping cart, ${cartItemsCount} items`}>
              <ShoppingBag aria-hidden="true" />
              {cartItemsCount > 0 && <span className="sh-count">{cartItemsCount > 9 ? '9+' : cartItemsCount}</span>}
            </button>

            <button
              onClick={toggleCurrency}
              className="sh-currency"
              aria-label={`Switch to ${currency === 'USD' ? 'ZiG' : 'USD'}`}
            >
              {currency}
            </button>

            {user ? (
              <>
                {/* Notification bell */}
                <div className="relative" ref={notifsRef}>
                  <button
                    onClick={() => setShowNotifs(!showNotifs)}
                    className="sh-icon"
                    aria-label="Notifications"
                  >
                    <Bell aria-hidden="true" />
                    {unreadCount > 0 && (
                      <span className="sh-count">{unreadCount}</span>
                    )}
                  </button>

                  {showNotifs && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setShowNotifs(false)} />
                      <div className="fixed left-5 right-5 top-[68px] sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80 bg-white rounded-2xl border-2 border-brand-black z-50 overflow-hidden">
                        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                          <p className="text-sm text-gray-900" style={{ fontWeight: 700 }}>Notifications</p>
                          <button onClick={markAllRead} className="text-xs text-brand-green bg-transparent border-none cursor-pointer p-0" style={{ fontWeight: 600 }}>
                            Mark all read
                          </button>
                        </div>
                        <div className="max-h-72 overflow-y-auto">
                          {notifications.length === 0 ? (
                            <p className="text-sm text-gray-400 text-center py-8">No notifications</p>
                          ) : notifications.map(n => (
                            <button
                              key={n.id}
                              onClick={() => {
                                markNotificationRead(n.id);
                                setShowNotifs(false);
                                const { path, params } = getNotificationDestination(n, user?.role === 'admin' ? 'admin' : user?.role === 'seller' ? 'seller' : 'buyer');
                                navigate(params ? `${path}?${new URLSearchParams(params)}` : path);
                              }}
                              className="w-full flex items-start gap-2 px-4 py-3 border-0 border-b border-gray-50 last:border-b-0 text-left cursor-pointer bg-transparent hover:bg-gray-50 transition-colors"
                              style={{ background: n.read ? '#fff' : 'color-mix(in srgb, var(--color-brand-green) 4%, transparent)' }}
                            >
                              <div className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ background: n.read ? 'var(--color-gray-300)' : 'var(--color-brand-green)' }} />
                              <div>
                                <p className="text-xs text-gray-900" style={{ fontWeight: 600 }}>{n.title}</p>
                                <p className="text-xs text-gray-500 mt-0.5">{n.body}</p>
                                <p className="text-xs text-gray-400 mt-1">{n.time}</p>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Profile menu */}
                <div className="relative">
                  <button
                    onClick={() => setShowProfileMenu(!showProfileMenu)}
                    className="flex items-center gap-1.5 p-1 rounded-xl hover:bg-gray-100 transition-colors"
                    aria-expanded={showProfileMenu}
                    aria-label="User menu"
                  >
                    {user.avatar
                      ? <img src={user.avatar} alt={user.name} className="w-9 h-9 rounded-[10px] object-cover shrink-0" />
                      : <div className="w-9 h-9 rounded-[10px] bg-brand-green-dark flex items-center justify-center text-white shrink-0" style={{ fontSize: 'var(--text-xs)', fontWeight: 700 }}>
                          {user.name.charAt(0)}
                        </div>
                    }
                    <ChevronDown className="w-3.5 h-3.5 text-gray-600 hidden sm:block" />
                  </button>

                  {showProfileMenu && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setShowProfileMenu(false)} />
                      <div className="absolute right-0 w-56 mt-2 py-2 bg-white rounded-2xl border-2 border-brand-black z-50">
                        <div className="px-4 py-2.5 border-b border-gray-50 mb-1">
                          <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>{user.name}</p>
                          <p className="text-xs text-gray-500 capitalize">{user.role}</p>
                        </div>
                        {(user.role === 'seller' ? [
                          { icon: LayoutDashboard, label: 'Seller Dashboard', path: '/seller-dashboard' },
                          { icon: Store, label: 'My Store', path: `/store/${(user as any).sellerDbId || ''}` },
                        ] : user.role === 'admin' ? [
                          { icon: LayoutDashboard, label: 'Admin Dashboard', path: '/admin-dashboard' },
                        ] : [
                          { icon: LayoutDashboard, label: 'My dashboard', path: '/dashboard' },
                          { icon: Package, label: 'My orders', path: '/dashboard?tab=orders' },
                          { icon: Bell, label: `Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`, path: '/dashboard?tab=notifications' },
                          { icon: Heart, label: 'Saved', path: '/dashboard?tab=saved' },
                          { icon: User, label: 'My details', path: '/dashboard?tab=profile' },
                          { icon: ShoppingBag, label: `Cart (${cartItemsCount})`, action: openCart },
                        ]).map(item => (
                          <button
                            key={item.label}
                            onClick={() => {
                              if ((item as any).path) navigate((item as any).path);
                              else if ((item as any).action) (item as any).action();
                              setShowProfileMenu(false);
                            }}
                            className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
                          >
                            <item.icon className="w-4 h-4 text-gray-400" /> {item.label}
                          </button>
                        ))}
                        <div className="border-t border-gray-50 mt-1 pt-1">
                          <button
                            onClick={() => { logout(); navigate('/'); setShowProfileMenu(false); }}
                            className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2.5"
                          >
                            <LogOut className="w-4 h-4" /> Log out
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : (
              <div className="sh-auth">
                <Link to="/login" className="sh-login">Log in</Link>
                <Link to="/signup" className="sh-signup">Sign up</Link>
              </div>
            )}

            {/* Mobile menu toggle */}
            <button
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className="sh-icon sh-toggle"
              aria-label={showMobileMenu ? 'Close menu' : 'Open menu'}
              aria-expanded={showMobileMenu}
            >
              {showMobileMenu ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            </button>
          </div>
      </div>

      {/* Search panel — slides down over the header */}
      {showSearch && (
        <>
          <div className="fixed inset-0 z-40 bg-black/40" onClick={() => setShowSearch(false)} />
          <div className="sh-panel animate-in slide-in-from-top fade-in-0 duration-300">
              <form onSubmit={handleSearch} role="search">
                <div className="sh-field">
                  <Search aria-hidden="true" />
                  <input
                    ref={searchInputRef}
                    type="search"
                    aria-label="Search products"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search products"
                  />
                  <button type="submit">Search</button>
                </div>
                <button type="button" onClick={() => setShowSearch(false)} className="sh-icon" aria-label="Close search">
                  <X aria-hidden="true" />
                </button>
              </form>

              {showSuggestions ? (
                <>
                  <p className="sh-panel-title" role="status">
                    {suggestionsLoading ? 'Searching' : suggestions.length > 0 ? 'Products' : `No products found for "${debouncedQuery}"`}
                  </p>
                  <div className="sh-results">
                    {suggestions.map(product => (
                      <button key={product.id} type="button" onClick={() => handleSuggestionClick(product.id)}>
                        <img src={product.image} alt="" />
                        <span className="sh-result-name">{product.name}</span>
                        <span className="sh-result-price">{formatPrice(product.price)}</span>
                      </button>
                    ))}
                  </div>
                </>
              ) : popularCategories.length > 0 && (
                <>
                  <p className="sh-panel-title">Popular categories</p>
                  <div className="sh-chips">
                    {popularCategories.map(name => (
                      <button key={name} type="button" onClick={() => handleCategoryClick(name)}>
                        {name} <ArrowRight strokeWidth={2.4} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </>
              )}
          </div>
        </>
      )}

      {/* Mobile menu */}
      {showMobileMenu && (
        <div className="sh-menu">
          <div className="sh-menu-links">
            {navLinks.map(link => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setShowMobileMenu(false)}
                aria-current={isActive(link.to) ? 'page' : undefined}
              >
                {link.label}
              </Link>
            ))}
          </div>
          <div className="sh-menu-actions">
            {!user && (
              <>
                <Link to="/signup" onClick={() => setShowMobileMenu(false)} className="sh-signup">Sign up</Link>
                <Link to="/login" onClick={() => setShowMobileMenu(false)} className="sh-login">Log in</Link>
              </>
            )}
            <button onClick={toggleCurrency} className="sh-login">
              {currency === 'USD' ? 'Show prices in ZiG' : 'Show prices in USD'}
            </button>
          </div>
        </div>
      )}
    </nav>
  );
};
