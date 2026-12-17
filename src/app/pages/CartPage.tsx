import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router';
import { useStore } from '../context/StoreContext';
import {
  Trash2, Plus, Minus, ArrowRight, ShoppingBag, Heart, Shield,
  Truck, Clock, Star, Eye, Users, Flame, Package, Bell, MessageCircle,
} from 'lucide-react';
import {
  products, getTrendingProducts, getCustomersAlsoBought,
  getSimilarProducts, getRecentPurchaseCount, getStockLeft,
} from '../data/mockData';
import { ProductCard } from '../components/ProductCard';
import { toast } from 'sonner';
import { EmptyState, PageTitle, Shelf } from '../components/page';

// ── Horizontal scroll carousel ────────────────────────────────────────────────
function ProductCarousel({
  title, items, viewAllPath,
}: {
  title: string;
  items: typeof products;
  viewAllPath?: string;
}) {
  if (items.length === 0) return null;

  return (
    <Shelf title={title} to={viewAllPath}>
      <div
        className="flex gap-5 overflow-x-auto -m-4 p-4 snap-x scroll-px-4"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {items.map(product => (
          <div key={product.id} className="snap-start shrink-0" style={{ width: 'clamp(172px, 44vw, 290px)' }}>
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    </Shelf>
  );
}

// ── Main Cart Page ────────────────────────────────────────────────────────────
export const CartPage = () => {
  const {
    cart, updateQuantity, removeFromCart, addToCart,
    cartTotal, cartItemsCount, formatPrice, user,
    toggleWishlist, isWishlisted, recentlyViewed,
  } = useStore();
  const navigate = useNavigate();
  const [showStickyBar, setShowStickyBar] = useState(false);

  // Sticky checkout bar
  useEffect(() => {
    const handleScroll = () => setShowStickyBar(window.scrollY > 300 && cart.length > 0);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [cart.length]);

  // Recommendation data
  const trending = getTrendingProducts();
  const firstProduct = cart[0]?.product;
  const alsoBought = firstProduct ? getCustomersAlsoBought(firstProduct.id, 8) : products.slice(4, 12);
  const similar = firstProduct ? getSimilarProducts(firstProduct.id, 8) : [];
  const popularInZW = products.filter(p => p.reviewCount > 60).slice(0, 8);

  // Recently viewed
  const recentlyViewedProducts = recentlyViewed
    .map(pid => products.find(p => p.id === pid))
    .filter(Boolean)
    .filter(p => !cart.some(c => c.product.id === p!.id)) as typeof products;

  const platformFee = cartTotal * 0.02;
  const total = cartTotal + platformFee;

  // ── EMPTY CART STATE ────────────────────────────────────────────────────────
  if (cart.length === 0) {
    return (
      <div className="pg">
        <EmptyState
          title="Your cart is empty"
          action={<>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link to="/shop" className="pg-btn"><ShoppingBag aria-hidden="true" /> Start shopping</Link>
              <Link to="/all-categories" className="pg-btn pg-btn-line">Browse categories</Link>
            </div>
            {!user && (
              <p>
                <button onClick={() => navigate('/login')} className="font-bold text-[#007f30] underline underline-offset-4">Sign in</button>
                {' '}to save your cart and track your orders.
              </p>
            )}
          </>}
        >
          Find something you like from sellers across Zimbabwe.
        </EmptyState>

        <div className="pg-wrap pg-shelves pb-24">

          {/* Recommendation sections for empty cart */}
          <ProductCarousel title="Trending on Msika" items={trending} viewAllPath="/shop" />
          <ProductCarousel title="Popular in Zimbabwe" items={popularInZW} viewAllPath="/shop" />

          {recentlyViewedProducts.length > 0 && (
            <ProductCarousel title="Recently Viewed" items={recentlyViewedProducts} />
          )}

          {/* Newsletter */}
          <NewsletterSection />
        </div>
      </div>
    );
  }

  // ── FILLED CART STATE ───────────────────────────────────────────────────────
  return (
    <div className="pg pb-24">

      <PageTitle
        crumbs={[{ label: 'Cart' }]}
        title="Your cart"
        sub={`${cartItemsCount} ${cartItemsCount === 1 ? 'item' : 'items'}`}
        action={<Link to="/shop" className="pg-btn pg-btn-line pg-btn-arrow">Keep shopping <ArrowRight aria-hidden="true" /></Link>}
      />
      <div className="pg-wrap">
        <div className="flex flex-col lg:flex-row gap-10">
          {/* ── Cart items ── */}
          <div className="flex-1 space-y-3">
            {cart.map((item) => {
              const stockLeft = getStockLeft(item.product.id);
              const recentPurchases = getRecentPurchaseCount(item.product.id);
              const wishlisted = isWishlisted(item.product.id);

              return (
                <div key={item.product.id} className="pg-card overflow-hidden">
                  <div className="p-4 sm:p-5">
                    <div className="flex gap-4">
                      {/* Image */}
                      <button
                        onClick={() => navigate(`/product/${item.product.id}`)}
                        className="shrink-0 p-0 border-none bg-transparent cursor-pointer"
                      >
                        <img
                          src={item.product.image}
                          alt={item.product.name}
                          className="w-24 h-28 sm:w-36 sm:h-40 rounded-2xl object-cover"
                          loading="lazy"
                        />
                      </button>

                      {/* Details */}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-[#007f30] font-semibold mb-0.5">{item.product.category}</p>
                        <h3 className="text-base sm:text-lg font-bold mb-0.5">
                          <button
                            onClick={() => navigate(`/product/${item.product.id}`)}
                            className="bg-transparent border-none cursor-pointer p-0 text-left text-gray-900 hover:text-[#009739] transition-colors"
                            style={{ fontWeight: 700 }}
                          >
                            {item.product.name}
                          </button>
                        </h3>
                        <p className="text-sm text-gray-600 mb-2">{item.product.sellerName}</p>

                        {/* Social proof badges */}
                        <div className="flex flex-wrap gap-1.5 mb-3">
                          {stockLeft <= 6 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[13px]"
                              style={{ background: 'rgba(206,17,38,0.08)', color: '#CE1126', fontWeight: 700 }}>
                              <Flame className="w-2.5 h-2.5" /> Only {stockLeft} left
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[13px]"
                            style={{ background: 'rgba(0,151,57,0.06)', color: '#009739', fontWeight: 600 }}>
                            <Users className="w-2.5 h-2.5" /> {recentPurchases}+ bought this week
                          </span>
                        </div>

                        {/* Delivery info */}
                        <div className="flex items-center gap-1.5 text-sm text-gray-500 mb-3">
                          <Truck className="w-3 h-3 text-[#009739]" />
                          <span style={{ fontWeight: 500 }}>{item.product.deliveryBadge}</span>
                        </div>

                        {/* Price + quantity row */}
                        <div className="flex items-center gap-3 flex-wrap">
                          {/* Quantity selector */}
                          <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden">
                            <button
                              onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                              className="w-9 h-9 flex items-center justify-center bg-gray-50 hover:bg-gray-100 transition-colors border-none cursor-pointer"
                              aria-label="Decrease"
                            >
                              <Minus className="w-3.5 h-3.5 text-gray-600" />
                            </button>
                            <span className="w-10 text-center text-sm" style={{ fontWeight: 700 }}>{item.quantity}</span>
                            <button
                              onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                              className="w-9 h-9 flex items-center justify-center bg-gray-50 hover:bg-gray-100 transition-colors border-none cursor-pointer"
                              aria-label="Increase"
                            >
                              <Plus className="w-3.5 h-3.5 text-gray-600" />
                            </button>
                          </div>

                          {/* Price */}
                          <div>
                            <span className="pg-num">
                              {formatPrice(item.product.price * item.quantity)}
                            </span>
                            {item.quantity > 1 && (
                              <span className="text-sm text-gray-600 ml-1">
                                ({formatPrice(item.product.price)} each)
                              </span>
                            )}
                          </div>

                          <div className="flex-1" />

                          {/* Actions */}
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => {
                                toggleWishlist(item.product.id);
                                toast(wishlisted ? 'Removed from wishlist' : 'Saved for later');
                              }}
                              className="w-11 h-11 flex items-center justify-center rounded-xl bg-gray-100 hover:bg-gray-200 transition-colors cursor-pointer"
                              aria-label="Save for later"
                            >
                              <Heart className="w-4 h-4" fill="none" color={wishlisted ? '#CE1126' : '#9ca3af'} />
                            </button>
                            <button
                              onClick={() => { removeFromCart(item.product.id); toast('Item removed'); }}
                              className="w-11 h-11 flex items-center justify-center rounded-xl bg-gray-100 hover:bg-red-50 transition-colors cursor-pointer"
                              aria-label="Remove"
                            >
                              <Trash2 className="w-4 h-4 text-gray-500" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── Order Summary (desktop sidebar) ── */}
          <div className="w-full lg:w-[400px] shrink-0">
            <div className="pg-card p-7 sticky top-24">
              <h2 className="pg-h3 mb-5">Order Summary</h2>

              {/* Items preview */}
              <div className="space-y-2.5 mb-4">
                {cart.map(({ product, quantity }) => (
                  <div key={product.id} className="flex items-center gap-2.5">
                    <img src={product.image} alt="" className="w-9 h-9 rounded-md object-cover shrink-0" />
                    <p className="text-sm text-gray-700 truncate flex-1" style={{ fontWeight: 500 }}>{product.name} x{quantity}</p>
                    <span className="text-sm text-gray-900 shrink-0" style={{ fontWeight: 700 }}>{formatPrice(product.price * quantity)}</span>
                  </div>
                ))}
              </div>

              <div className="border-t border-gray-100 pt-3 space-y-2.5 mb-4">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Subtotal ({cartItemsCount} items)</span>
                  <span className="text-gray-900" style={{ fontWeight: 600 }}>{formatPrice(cartTotal)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Platform fee (2%)</span>
                  <span className="text-gray-600">{formatPrice(platformFee)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Delivery</span>
                  <span className="text-[#009739]" style={{ fontWeight: 600 }}>Calculated at checkout</span>
                </div>
              </div>

              <div className="border-t border-gray-100 pt-3 mb-5">
                <div className="flex justify-between items-baseline">
                  <span className="text-base text-gray-900" style={{ fontWeight: 700 }}>Total</span>
                  <span className="pg-num">{formatPrice(total)}</span>
                </div>
              </div>

              {/* Trust signal */}
              <div className="flex items-center gap-2.5 p-3 rounded-xl mb-4" style={{ background: 'rgba(0,151,57,0.04)', border: '1px solid #EAEAEA' }}>
                <Shield className="w-4 h-4 text-[#009739] shrink-0" />
                <div>
                  <p className="text-sm text-gray-900" style={{ fontWeight: 700 }}>Buyer Protection</p>
                  <p className="text-[13px] text-gray-600">EcoCash escrow. Funds released on delivery.</p>
                </div>
              </div>

              <button
                onClick={() => navigate('/checkout')}
                className="pg-btn w-full"
              >
                Proceed to Checkout <ArrowRight className="w-4 h-4" />
              </button>

              {/* Sign-in hint */}
              {!user && (
                <p className="text-[13px] text-gray-600 text-center mt-3">
                  <button onClick={() => navigate('/login?redirect=checkout')} className="text-[#007f30] text-[13px] bg-transparent border-none cursor-pointer p-0 underline" style={{ fontWeight: 600 }}>
                    Sign in
                  </button>
                  {' '}to save cart and track orders.
                </p>
              )}

              {/* Payment methods */}
              <div className="mt-4 pt-4 border-t border-gray-100">
                <p className="text-[13px] text-gray-600 mb-2" style={{ fontWeight: 600 }}>Accepted payments</p>
                <div className="flex flex-wrap gap-1">
                  {['EcoCash', 'OneMoney', 'Innbucks', 'COD', 'Bank'].map(m => (
                    <span key={m} className="text-[13px] text-gray-600 bg-gray-50 px-2 py-1 rounded">{m}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Recommendation Sections ── */}
        <div className="pg-shelves mt-24 empty:hidden">
          <ProductCarousel title="Customers Also Bought" items={alsoBought} viewAllPath="/shop" />

          {similar.length > 0 && (
            <ProductCarousel title="Similar Products" items={similar} viewAllPath="/shop" />
          )}

          <ProductCarousel title="Trending on Msika" items={trending} viewAllPath="/shop" />

          {recentlyViewedProducts.length > 0 && (
            <ProductCarousel title="Recently Viewed" items={recentlyViewedProducts} />
          )}

          <ProductCarousel title="Popular in Zimbabwe" items={popularInZW} viewAllPath="/shop" />
        </div>

        <div className="mt-24"><NewsletterSection /></div>
      </div>

      {/* ── Sticky Bottom Checkout Bar (mobile) ── */}
      <div
        className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 lg:hidden transition-transform duration-300"
        style={{
          transform: showStickyBar ? 'translateY(0)' : 'translateY(100%)',
          boxShadow: '0 -4px 20px rgba(0,0,0,0.1)',
        }}
      >
        <div className="flex items-center justify-between px-4 py-3">
          <div>
            <p className="text-sm text-gray-600">{cartItemsCount} item{cartItemsCount !== 1 ? 's' : ''}</p>
            <p className="text-lg text-gray-900" style={{ fontWeight: 900 }}>{formatPrice(total)}</p>
          </div>
          <button
            onClick={() => navigate('/checkout')}
            className="pg-btn"
          >
            Checkout <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Newsletter Section Component ──────────────────────────────────────────────
function NewsletterSection() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setSubscribed(true);
      toast.success('Subscribed!', { description: "You'll get alerts on deals and new products." });
    }
  };

  return (
    <section>
      <div className="rounded-[26px] p-6 md:p-14 bg-[#007f30] text-white">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div>
          <h2 className="pg-h2 text-white mb-2">
            Hear about deals first
          </h2>
          <p className="text-lg">Price drops and new arrivals, by email.</p>
          </div>
          <div>

          {subscribed ? (
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5" />
              <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>You're subscribed! Check your inbox.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="flex rounded-2xl bg-white p-1.5">
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                  aria-label="Your email"
                  className="flex-1 min-w-0 px-4 outline-none text-[#0a0a0a] bg-transparent"
                />
                <button
                  type="submit"
                  className="pg-btn shrink-0"
                >
                  Subscribe
                </button>
              </div>

              {/* WhatsApp opt-in */}
              <div className="flex items-center gap-2 mt-4">
                <MessageCircle className="w-4 h-4" />
                <p className="text-sm">
                  Also get notifications via{' '}
                  <button
                    type="button"
                    onClick={() => toast.success('WhatsApp notifications enabled!')}
                    className="font-bold underline underline-offset-4"
                  >
                    WhatsApp
                  </button>
                </p>
              </div>
            </form>
          )}
          </div>
        </div>
      </div>
    </section>
  );
}