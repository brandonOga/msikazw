import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router';
import { useProducts, useSellers } from '../../lib/hooks/useProducts';
import { Breadcrumbs } from '../components/Breadcrumbs';
import {
  Star, CheckCircle, MapPin, Clock,
  Send, ThumbsUp, BadgeCheck, MessageCircle,
  Store as StoreIcon,
} from 'lucide-react';
import { SellerLogo } from '../components/SellerLogo';
import { SellerBanner } from '../components/SellerBanner';
import { BrowseLayout, FilterChip, FilterGroup, ProductGrid } from '../components/BrowseLayout';
import { ContactBand, EmptyState, SearchField, Shelf, ShopCard } from '../components/page';

// ── Types ─────────────────────────────────────────────────────────────────────
interface ShopReview {
  id: string;
  user: string;
  avatar: string;
  rating: number;
  comment: string;
  date: string;
  helpful: number;
  verified: boolean;
}

// ── Mock shop reviews per seller ──────────────────────────────────────────────
const MOCK_SHOP_REVIEWS: Record<string, ShopReview[]> = {
  s1: [
    { id: 'sr1', user: 'Tatenda M.', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80', rating: 5, comment: 'Absolutely fast delivery! Got my earbuds the same afternoon I ordered. Will definitely buy again from TechHaven.', date: '3 days ago', helpful: 14, verified: true },
    { id: 'sr2', user: 'Rudo C.',    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80', rating: 4, comment: 'Good products, packaging was solid. One item was slightly delayed but they kept me updated on WhatsApp.', date: '1 week ago', helpful: 8, verified: true },
    { id: 'sr3', user: 'Blessing N.', avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=80', rating: 5, comment: 'Best tech shop on Msika. Prices are fair and the seller is very responsive — replied within 2 minutes!', date: '2 weeks ago', helpful: 21, verified: false },
  ],
  s2: [
    { id: 'sr4', user: 'Farai D.',  avatar: 'https://images.unsplash.com/photo-1599566150163-29194dcaad36?w=80', rating: 5, comment: 'Grade-A bale is no joke — top quality. Found a Ralph Lauren jacket for $5. This shop is the real deal.', date: '5 days ago', helpful: 33, verified: true },
    { id: 'sr5', user: 'Tsitsi Z.', avatar: 'https://images.unsplash.com/photo-1527980965255-d3b416303d12?w=80', rating: 4, comment: 'Loved the selection! Only thing is the website photos don\'t always match exactly but the quality is great.', date: '2 weeks ago', helpful: 12, verified: true },
  ],
  s3: [
    { id: 'sr6', user: 'Chido K.',  avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=80', rating: 5, comment: 'My skin has never looked better since I started using Naturals ZW shea butter. 100% natural, no harsh chemicals.', date: '4 days ago', helpful: 19, verified: true },
    { id: 'sr7', user: 'Paidamoyo L.', avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=80', rating: 5, comment: 'Ordered the marula oil and it arrived in beautiful packaging. Smells divine and works wonders.', date: '1 week ago', helpful: 9, verified: false },
    { id: 'sr8', user: 'Nyarai W.', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80', rating: 4, comment: 'Great Zimbabwean skincare. Delivery was prompt and the seller included a handwritten thank-you note 💚', date: '3 weeks ago', helpful: 27, verified: true },
  ],
  s4: [
    { id: 'sr9', user: 'Kudzi B.', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80', rating: 4, comment: 'Picked up a pair of Air Force 1s and they\'re authentic. Came with box and receipt. Solid seller.', date: '6 days ago', helpful: 16, verified: true },
  ],
  s5: [
    { id: 'sr10', user: 'Mai Shumba',  avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=80', rating: 5, comment: 'Nhamo yenyu! The maputi brought back memories of being a kid at gogo\'s house. Authentic taste, fast delivery!', date: '2 days ago', helpful: 44, verified: true },
    { id: 'sr11', user: 'Taurai F.',   avatar: 'https://images.unsplash.com/photo-1599566150163-29194dcaad36?w=80', rating: 5, comment: 'Mbuya\'s Kitchen is the only place I trust for proper Zimbabwean snacks. Never disappoints.', date: '1 week ago', helpful: 31, verified: true },
    { id: 'sr12', user: 'Amara S.',    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80', rating: 5, comment: 'Ordered biltong and dried mopane as a gift for family abroad. They were thrilled! Top quality.', date: '3 weeks ago', helpful: 18, verified: false },
  ],
  s6: [
    { id: 'sr13', user: 'Simba M.', avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=80', rating: 5, comment: 'Got a stone sculpture as a wedding gift — absolutely stunning. ZimCrafts Studio is a gem on Msika.', date: '1 week ago', helpful: 22, verified: true },
    { id: 'sr14', user: 'Nyasha T.', avatar: 'https://images.unsplash.com/photo-1527980965255-d3b416303d12?w=80', rating: 4, comment: 'Beautiful woven baskets. Very detailed craftsmanship. Packaging could be a bit sturdier for shipping.', date: '2 weeks ago', helpful: 7, verified: true },
  ],
};

// ── Star input for review form ─────────────────────────────────────────────────
function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hovered, setHovered] = useState(0);
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          onMouseEnter={() => setHovered(n)}
          onMouseLeave={() => setHovered(0)}
          className="p-0.5 bg-transparent border-none cursor-pointer transition-transform hover:scale-110"
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
        >
          <Star
            className="w-7 h-7 transition-colors"
            style={{
              color: n <= (hovered || value) ? '#FFD100' : '#e5e7eb',
              fill: n <= (hovered || value) ? '#FFD100' : 'none',
            }}
          />
        </button>
      ))}
      <span className="ml-2 text-gray-500" style={{ fontSize: '0.8rem' }}>
        {(hovered || value) > 0 && ['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent!'][(hovered || value)]}
      </span>
    </div>
  );
}

// ── Filter/sort constants ─────────────────────────────────────────────────────
const SORT_OPTIONS = [
  { label: 'Featured',          value: 'default'    },
  { label: 'Price: Low → High', value: 'price-asc'  },
  { label: 'Price: High → Low', value: 'price-desc' },
  { label: 'Top Rated',         value: 'rating'     },
  { label: 'Newest',            value: 'new'        },
];

const PRICE_OPTIONS = [
  { label: 'Any Price',   value: 'all'      },
  { label: 'Under $15',  value: 'under-15' },
  { label: '$15 – $50',  value: '15-50'    },
  { label: '$50 – $100', value: '50-100'   },
  { label: 'Over $100',  value: 'over-100' },
];

// ── Main Component ────────────────────────────────────────────────────────────
export function SellerStore() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { sellers, loading: sellersLoading } = useSellers();
  const { products: allProducts } = useProducts({ sellerId: id });
  const seller = sellers.find(s => s.id === id);
  const allSellerProducts = allProducts;

  // Filter state
  const [activeCategory, setActiveCategory] = useState('All');
  const [sortBy,         setSortBy]         = useState('default');
  const [priceRange,     setPriceRange]     = useState('all');
  const [search,         setSearch]         = useState('');

  // Review state
  const [reviews, setReviews] = useState<ShopReview[]>(
    MOCK_SHOP_REVIEWS[id || ''] || []
  );
  const [helpfulClicked, setHelpfulClicked] = useState<Set<string>>(new Set());
  const [newReview, setNewReview] = useState({ name: '', rating: 0, comment: '' });
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const { products: marketProducts } = useProducts({ limit: 100 });
  const [reviewError, setReviewError] = useState('');

  const ALL_CATS = ['All', ...new Set(allSellerProducts.map(p => p.category))];

  // Filtered products
  const sellerProducts = useMemo(() => {
    let filtered = [...allSellerProducts];
    if (activeCategory !== 'All') filtered = filtered.filter(p => p.category === activeCategory);
    if (search.trim()) {
      const q = search.toLowerCase();
      filtered = filtered.filter(p => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
    }
    if (priceRange !== 'all') {
      filtered = filtered.filter(p => {
        if (priceRange === 'under-15')  return p.price < 15;
        if (priceRange === '15-50')     return p.price >= 15 && p.price <= 50;
        if (priceRange === '50-100')    return p.price > 50 && p.price <= 100;
        if (priceRange === 'over-100')  return p.price > 100;
        return true;
      });
    }
    switch (sortBy) {
      case 'price-asc':  return filtered.sort((a, b) => a.price - b.price);
      case 'price-desc': return filtered.sort((a, b) => b.price - a.price);
      case 'rating':     return filtered.sort((a, b) => b.rating - a.rating);
      case 'new':        return filtered.sort((a, b) => (a.isNew ? -1 : 1));
      default:           return filtered;
    }
  }, [allSellerProducts, activeCategory, search, priceRange, sortBy]);

  // Other shops (exclude current)
  const otherShops = useMemo(() => (
    sellers.filter(s => s.id !== id).slice(0, 3)
  ), [id, sellers]);

  // Top rated (global)
  const topRated = useMemo(() => (
    marketProducts.filter(p => p.sellerId !== id).sort((a, b) => b.rating - a.rating).slice(0, 4)
  ), [marketProducts, id]);

  const hasActiveFilters = activeCategory !== 'All' || sortBy !== 'default' || priceRange !== 'all' || search.trim() !== '';
  const clearFilters = () => { setActiveCategory('All'); setSortBy('default'); setPriceRange('all'); setSearch(''); };

  // Rating breakdown
  const ratingBreakdown = useMemo(() => {
    const counts = [0, 0, 0, 0, 0];
    reviews.forEach(r => { if (r.rating >= 1 && r.rating <= 5) counts[r.rating - 1]++; });
    return counts.reverse(); // 5→1
  }, [reviews]);
  const avgRating = reviews.length
    ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
    : String(seller?.rating ?? '0');

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReview.name.trim()) { setReviewError('Please enter your name.'); return; }
    if (newReview.rating === 0) { setReviewError('Please select a star rating.'); return; }
    if (newReview.comment.trim().length < 10) { setReviewError('Comment must be at least 10 characters.'); return; }
    setReviewError('');
    const added: ShopReview = {
      id: `sr-${Date.now()}`,
      user: newReview.name.trim(),
      avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(newReview.name.trim())}&background=009739&color=fff&size=80`,
      rating: newReview.rating,
      comment: newReview.comment.trim(),
      date: 'Just now',
      helpful: 0,
      verified: false,
    };
    setReviews(prev => [added, ...prev]);
    setNewReview({ name: '', rating: 0, comment: '' });
    setReviewSubmitted(true);
    setTimeout(() => setReviewSubmitted(false), 4000);
  };

  if (sellersLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 gap-4">
        <div className="w-10 h-10 border-4 border-[#009739] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-gray-500">Loading shop…</p>
      </div>
    );
  }

  if (!seller) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center">
        <StoreIcon className="w-9 h-9 text-gray-300 mx-auto mb-3" />
        <h2 className="pg-h2 mb-3">Shop not found</h2>
        <button onClick={() => navigate('/')} className="pg-btn pg-btn-sm">
          Back to home
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen">

      <section className="pg-store">
        <div className="pg-store-text">
          <Breadcrumbs crumbs={[{ label: 'Shops', href: '/shops' }, { label: seller.name }]} />
          <div className="mt-auto pt-12">
            <SellerLogo name={seller.name} src={seller.logo} className="w-20 h-20 rounded-2xl object-cover mb-6" />
            <h1 className="pg-h1">{seller.name}</h1>
            {seller.description && <p className="mt-5 max-w-lg text-lg leading-relaxed">{seller.description}</p>}
            <ul className="flex flex-wrap gap-x-6 gap-y-2 mt-6 font-semibold">
              <li className="flex items-center gap-2"><Star className="w-5 h-5 text-[#FFD100]" fill="#FFD100" aria-hidden="true" /> {seller.rating} ({seller.reviewCount} reviews)</li>
              {seller.verified && <li className="flex items-center gap-2"><CheckCircle className="w-5 h-5 text-[#FFD100]" aria-hidden="true" /> Verified</li>}
              {seller.location && <li className="flex items-center gap-2"><MapPin className="w-5 h-5 text-[#FFD100]" aria-hidden="true" /> {seller.location}</li>}
              {seller.responseTime && <li className="flex items-center gap-2"><Clock className="w-5 h-5 text-[#FFD100]" aria-hidden="true" /> {seller.responseTime}</li>}
            </ul>
          </div>
        </div>
        <div className="pg-store-photo"><SellerBanner name={seller.name} src={seller.banner} /></div>
      </section>

      <BrowseLayout
        count={sellerProducts.length}
        noun={['product', 'products']}
        activeCount={[activeCategory !== 'All', sortBy !== 'default', priceRange !== 'all', search.trim() !== ''].filter(Boolean).length}
        onClear={clearFilters}
        sort={{ value: sortBy, onChange: setSortBy, options: SORT_OPTIONS }}
        chips={<>
          {activeCategory !== 'All' && <FilterChip onClear={() => setActiveCategory('All')}>{activeCategory}</FilterChip>}
          {priceRange !== 'all' && <FilterChip onClear={() => setPriceRange('all')}>{PRICE_OPTIONS.find(o => o.value === priceRange)!.label}</FilterChip>}
        </>}
        filters={<>
          <SearchField value={search} onChange={setSearch} placeholder="Search this shop" />
          {ALL_CATS.length > 2 && <FilterGroup title="Category" options={ALL_CATS.map(c => ({ label: c, value: c }))} value={activeCategory} onChange={setActiveCategory} />}
          <FilterGroup title="Price" options={PRICE_OPTIONS} value={priceRange} onChange={setPriceRange} />
        </>}
      >
        {sellerProducts.length === 0 ? (
          <EmptyState
            title={hasActiveFilters ? 'Nothing found' : 'Nothing here yet'}
            action={hasActiveFilters && <button onClick={clearFilters} className="pg-btn">Clear all filters</button>}
          >
            {hasActiveFilters ? 'Try another search, or remove some filters.' : 'This shop has not listed any products yet.'}
          </EmptyState>
        ) : <ProductGrid products={sellerProducts} />}
      </BrowseLayout>

      {/* ════════════════════════════════════════════════════════════════
          4. CUSTOMER REVIEWS
      ════════════════════════════════════════════════════════════════ */}
      <section className="pb-24" aria-label="Customer reviews">
        <div className="pg-wrap">

          <h2 className="pg-h2 mb-10">What buyers say</h2>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">

            {/* Left — rating summary + write review */}
            <div className="lg:col-span-1 space-y-6">

              {/* Score card */}
              <div className="pg-card p-6 text-center">
                <div className="text-gray-900 mb-1" style={{ fontSize: '3.5rem', fontWeight: 900, lineHeight: 1 }}>{avgRating}</div>
                <div className="flex items-center justify-center gap-1 mb-2">
                  {[1,2,3,4,5].map(n => (
                    <Star key={n} className="w-4 h-4" style={{ color: n <= Math.round(parseFloat(avgRating)) ? '#FFD100' : '#e5e7eb', fill: n <= Math.round(parseFloat(avgRating)) ? '#FFD100' : 'none' }} />
                  ))}
                </div>
                <p className="text-gray-400" style={{ fontSize: '0.78rem' }}>{reviews.length} review{reviews.length !== 1 ? 's' : ''}</p>

                {/* Bar breakdown */}
                <div className="mt-5 space-y-2">
                  {[5,4,3,2,1].map((star, i) => {
                    const count = ratingBreakdown[i];
                    const pct = reviews.length ? Math.round((count / reviews.length) * 100) : 0;
                    return (
                      <div key={star} className="flex items-center gap-2">
                        <span className="text-gray-500 shrink-0" style={{ fontSize: '0.72rem', fontWeight: 600, width: '20px', textAlign: 'right' }}>{star}★</span>
                        <div className="flex-1 rounded-full overflow-hidden" style={{ height: '6px', background: '#f3f4f6' }}>
                          <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: pct > 0 ? '#FFD100' : '#e5e7eb' }} />
                        </div>
                        <span className="text-gray-400 shrink-0" style={{ fontSize: '0.68rem', width: '28px' }}>{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Write a review form */}
              <div className="pg-card p-6">
                <h3 className="pg-h3 mb-4">Share Your Experience</h3>
                {reviewSubmitted ? (
                  <div className="text-center py-6">
                    <div className="w-12 h-12 mx-auto mb-3 rounded-full flex items-center justify-center" style={{ background: 'rgba(0,151,57,0.1)' }}>
                      <CheckCircle className="w-6 h-6 text-[#009739]" />
                    </div>
                    <p className="text-gray-900" style={{ fontWeight: 700 }}>Review submitted!</p>
                    <p className="text-gray-500 mt-1" style={{ fontSize: '0.82rem' }}>Thank you for your feedback.</p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitReview} className="space-y-4">
                    <div>
                      <label className="block text-gray-500 mb-1.5" style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Your Rating</label>
                      <StarInput value={newReview.rating} onChange={v => setNewReview(p => ({ ...p, rating: v }))} />
                    </div>
                    <div>
                      <label className="block text-gray-500 mb-1.5" style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Your Name</label>
                      <input
                        type="text"
                        placeholder="e.g. Tatenda M."
                        value={newReview.name}
                        onChange={e => setNewReview(p => ({ ...p, name: e.target.value }))}
                        className="w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 focus:outline-none focus:border-[#0a0a0a] transition-colors"
                        style={{ fontSize: '0.875rem' }}
                      />
                    </div>
                    <div>
                      <label className="block text-gray-500 mb-1.5" style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Your Review</label>
                      <textarea
                        placeholder="How was your experience buying from this shop?"
                        value={newReview.comment}
                        onChange={e => setNewReview(p => ({ ...p, comment: e.target.value }))}
                        rows={4}
                        className="w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 focus:outline-none focus:border-[#0a0a0a] transition-colors resize-none"
                        style={{ fontSize: '0.875rem' }}
                      />
                    </div>
                    {reviewError && <p className="text-[#CE1126]" style={{ fontSize: '0.78rem' }}>{reviewError}</p>}
                    <button
                      type="submit"
                      className="pg-btn w-full"
                    >
                      <Send className="w-4 h-4" /> Submit Review
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Right — review list */}
            <div className="lg:col-span-2 space-y-4">
              {reviews.length === 0 ? (
                <div className="pg-card p-12 text-center">
                  <MessageCircle className="w-6 h-6 text-gray-300 mx-auto mb-2" />
                  <p className="text-gray-900" style={{ fontWeight: 700 }}>No reviews yet</p>
                  <p className="text-gray-500 mt-1" style={{ fontSize: '0.85rem' }}>Be the first to share your experience.</p>
                </div>
              ) : (
                reviews.map(review => (
                  <div key={review.id} className="pg-card p-5">
                    <div className="flex items-start gap-3">
                      <img src={review.avatar} alt={review.user} className="w-10 h-10 rounded-full object-cover shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="text-gray-900" style={{ fontWeight: 700, fontSize: '0.9rem' }}>{review.user}</span>
                          {review.verified && (
                            <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full" style={{ fontSize: '0.62rem', fontWeight: 700, background: 'rgba(0,151,57,0.08)', color: '#009739', border: '1px solid rgba(0,151,57,0.15)' }}>
                              <BadgeCheck className="w-3 h-3" /> Verified buyer
                            </span>
                          )}
                          <span className="text-gray-400 ml-auto shrink-0" style={{ fontSize: '0.72rem' }}>{review.date}</span>
                        </div>
                        <div className="flex items-center gap-0.5 mb-2">
                          {[1,2,3,4,5].map(n => (
                            <Star key={n} className="w-3.5 h-3.5" style={{ color: n <= review.rating ? '#FFD100' : '#e5e7eb', fill: n <= review.rating ? '#FFD100' : 'none' }} />
                          ))}
                        </div>
                        <p className="text-gray-600 leading-relaxed" style={{ fontSize: '0.875rem' }}>{review.comment}</p>
                        <div className="flex items-center gap-2 mt-3">
                          <button
                            onClick={() => {
                              if (!helpfulClicked.has(review.id)) {
                                setHelpfulClicked(prev => new Set([...prev, review.id]));
                                setReviews(prev => prev.map(r => r.id === review.id ? { ...r, helpful: r.helpful + 1 } : r));
                              }
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all cursor-pointer bg-transparent"
                            style={{
                              fontSize: '0.72rem', fontWeight: 600,
                              borderColor: helpfulClicked.has(review.id) ? '#009739' : '#e5e7eb',
                              color: helpfulClicked.has(review.id) ? '#009739' : '#6b7280',
                              background: helpfulClicked.has(review.id) ? 'rgba(0,151,57,0.06)' : 'transparent',
                            }}
                          >
                            <ThumbsUp className="w-3 h-3" />
                            Helpful ({review.helpful})
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="pg-wrap pg-shelves pb-24">
        {otherShops.length > 0 && (
          <Shelf title="More shops" to="/shops" more="All shops">
            <div className="pg-shops">{otherShops.map(s => <ShopCard key={s.id} seller={s} />)}</div>
          </Shelf>
        )}
        {topRated.length > 0 && (
          <Shelf title="Top rated" to="/shop?filter=top-rated"><ProductGrid products={topRated} row /></Shelf>
        )}
      </div>

      <ContactBand>Can't find what you're looking for? We'll help you track down the right seller or product.</ContactBand>
    </div>
  );
}
