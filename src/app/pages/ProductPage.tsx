import React, { useState, useEffect, useRef } from 'react';
import { Link, useParams, useNavigate } from 'react-router';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { getDeliveryEstimate } from '../data/mockData';
import '../../styles/product-card.css';
import { getDiscount, getProductBadge } from '../../lib/productBadge';
import { useProductById } from '../../lib/hooks/useProducts';
import { useStore } from '../context/StoreContext';
import {
  Star, Truck, Plus, Minus, ShoppingBag, Heart, CheckCircle, Clock,
  Shield, Share2, Package, CreditCard, Zap, ChevronRight, ChevronLeft,
  FileText, DollarSign, Loader2, X, Bell,
  PackageX, MessageSquare,
} from 'lucide-react';
import { toast } from 'sonner';
import { StarRating } from '../components/StarRating';
import { ContactBand } from '../components/page';

// ── Variant data by category ──────────────────────────────────────────────────
const CATEGORY_VARIANTS: Record<string, { sizes?: string[]; colors?: { name: string; hex: string }[] }> = {
  'Thrift Clothes': { sizes: ['S', 'M', 'L', 'XL', 'XXL'], colors: [{ name: 'Blue', hex: '#3B82F6' }, { name: 'Black', hex: '#0a0a0a' }, { name: 'Grey', hex: '#6B7280' }] },
  'Traditional Wear': { sizes: ['S', 'M', 'L', 'XL', 'XXL'], colors: [{ name: 'Multi', hex: '#E11D48' }, { name: 'Blue', hex: '#2563EB' }, { name: 'Green', hex: '#16A34A' }] },
  "Men's Fashion": { sizes: ['M', 'L', 'XL', 'XXL'], colors: [{ name: 'Black', hex: '#0a0a0a' }, { name: 'White', hex: '#F9FAFB' }, { name: 'Grey', hex: '#6B7280' }] },
  'Sneakers & Shoes': { sizes: ['7', '8', '9', '10', '11', '12'], colors: [{ name: 'White', hex: '#F9FAFB' }, { name: 'Black', hex: '#0a0a0a' }] },
  'Baby & Kids': { sizes: ['0-3m', '3-6m', '6-12m'], colors: [{ name: 'Yellow', hex: '#FBBF24' }, { name: 'Green', hex: '#34D399' }, { name: 'White', hex: '#F9FAFB' }] },
  'Bags & Accessories': { colors: [{ name: 'Brown', hex: '#92400E' }, { name: 'Black', hex: '#0a0a0a' }, { name: 'Tan', hex: '#D97706' }] },
  'Jewelry & Watches': { colors: [{ name: 'Gold', hex: '#D97706' }, { name: 'Silver', hex: '#9CA3AF' }, { name: 'Multi', hex: '#E11D48' }] },
  'Sports & Outdoors': { sizes: ['S', 'M', 'L', 'XL'] },
};

export const ProductPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addToCart, toggleWishlist, isWishlisted, formatPrice, addToRecentlyViewed, recentlyViewed, openCart, addQuotation, addPreOrder, user, isBackInStockNotified, toggleBackInStock, addReview, getProductReviews, hasUserReviewed } = useStore();
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const galleryDragStart = useRef<number | null>(null);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [showQuotationModal, setShowQuotationModal] = useState(false);
  const [showPreOrderModal, setShowPreOrderModal] = useState(false);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [reviewHoverRating, setReviewHoverRating] = useState(0);

  // Fetch product from Supabase (falls back to mock data automatically)
  const { product, loading: productLoading } = useProductById(id || '');

  // Track recently viewed
  useEffect(() => {
    if (id) addToRecentlyViewed(id);
  }, [id]);

  // Sticky bar on scroll
  useEffect(() => {
    const handleScroll = () => setShowStickyBar(window.scrollY > 500);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (productLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 gap-4">
        <div className="w-10 h-10 border-4 border-brand-green border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-gray-600">Loading product…</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8">
        <PackageX className="w-10 h-10 text-gray-300 mb-3" />
        <h2 className="pg-h2 mb-3">Product not found</h2>
        <button onClick={() => navigate('/shop')} className="pg-btn">
          Browse products
        </button>
      </div>
    );
  }

  const wishlisted = isWishlisted(product.id);
  const discount = getDiscount(product);
  const deliveryEst = getDeliveryEstimate(product.deliveryBadge);
  const badge = getProductBadge(product);

  const handleAddToCart = () => {
    const variants = CATEGORY_VARIANTS[product.category];
    if (variants) {
      if (variants.sizes && !selectedSize) { toast.error('Please select a size'); return; }
      if (variants.colors && !selectedColor) { toast.error('Please select a color'); return; }
    }
    addToCart(product, quantity);
    toast.success('Added to cart', {
      description: `${quantity}x ${product.name}${selectedSize ? ` (${selectedSize})` : ''}${selectedColor ? ` - ${selectedColor}` : ''}`,
    });
  };

  const handleBuyNow = () => {
    const variants = CATEGORY_VARIANTS[product.category];
    if (variants) {
      if (variants.sizes && !selectedSize) { toast.error('Please select a size'); return; }
      if (variants.colors && !selectedColor) { toast.error('Please select a color'); return; }
    }
    addToCart(product, quantity);
    navigate('/checkout');
  };

  const handleShare = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url).catch(() => {});
    toast.success('Link copied!', { description: 'Product link copied to clipboard.' });
  };

  return (
    <div className="pg">
      <div className="pg-wrap pt-7">

        <Breadcrumbs
          className="mb-6"
          crumbs={[
            { label: 'Shop', href: '/shop' },
            { label: product.category, href: `/categories?cat=${encodeURIComponent(product.category)}` },
            { label: product.name },
          ]}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 lg:gap-16 mb-24">
          {/* ─── Images ─── */}
          <div>
            {(() => {
              const allImages = product.images && product.images.length > 0 ? product.images : [product.image];
              const goTo = (idx: number) => setActiveImage((idx + allImages.length) % allImages.length);
              return (
                <>
                  {/* Main image with swipe */}
                  <div
                    className="relative rounded-[26px] overflow-hidden bg-gray-100 mb-3 select-none"
                    style={{ aspectRatio: '1/1' }}
                    onPointerDown={e => { galleryDragStart.current = e.clientX; }}
                    onPointerUp={e => {
                      if (galleryDragStart.current === null) return;
                      const delta = e.clientX - galleryDragStart.current;
                      if (Math.abs(delta) > 40) goTo(activeImage + (delta < 0 ? 1 : -1));
                      galleryDragStart.current = null;
                    }}
                  >
                    {/* Slides strip */}
                    <div
                      className="absolute top-0 left-0 bottom-0 flex transition-transform duration-300 ease-out"
                      style={{ transform: `translateX(-${activeImage * 100 / allImages.length}%)`, width: `${allImages.length * 100}%` }}
                    >
                      {allImages.map((src, i) => (
                        <div key={i} className="relative flex-shrink-0" style={{ width: `${100 / allImages.length}%` }}>
                          <img
                            src={src}
                            alt={`${product.name} ${i + 1}`}
                            className="absolute inset-0 w-full h-full object-cover"
                            loading="lazy"
                            draggable={false}
                          />
                        </div>
                      ))}
                    </div>

                    {/* Badge: same rule and style as the product card */}
                    {badge && <span className={`pc-tag pc-tag-${badge.kind}`}>{badge.label}</span>}

                    {/* Prev / Next arrows — only when multiple images */}
                    {allImages.length > 1 && (
                      <>
                        <button
                          aria-label="Previous photo"
                          onClick={() => goTo(activeImage - 1)}
                          className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-xl bg-white flex items-center justify-center hover:bg-white transition-colors z-10"
                        >
                          <ChevronLeft className="w-5 h-5 text-gray-700" />
                        </button>
                        <button
                          aria-label="Next photo"
                          onClick={() => goTo(activeImage + 1)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-xl bg-white flex items-center justify-center hover:bg-white transition-colors z-10"
                        >
                          <ChevronRight className="w-5 h-5 text-gray-700" />
                        </button>
                        {/* Dots */}
                        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10">
                          {allImages.map((_, i) => (
                            <button
                              key={i}
                              aria-label={`Photo ${i + 1}`}
                              onClick={() => goTo(i)}
                              className="transition-all duration-200"
                              style={{
                                width: i === activeImage ? '20px' : '6px',
                                height: '6px',
                                borderRadius: '9999px',
                                background: i === activeImage ? 'var(--color-brand-yellow)' : '#fff',
                                border: 'none',
                                padding: 0,
                              }}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Thumbnail strip */}
                  {allImages.length > 1 && (
                    <div className="flex gap-2 mb-5 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
                      {allImages.map((img, idx) => (
                        <button
                          key={idx}
                          aria-label={`Show photo ${idx + 1}`}
                          onClick={() => setActiveImage(idx)}
                          className="w-20 h-20 rounded-2xl overflow-hidden shrink-0 bg-gray-100 p-0 transition-all"
                          style={{ border: `2px solid ${activeImage === idx ? 'var(--color-brand-black)' : 'transparent'}`, outline: 'none' }}
                        >
                          <img src={img} alt="" className="w-full h-full object-cover" loading="lazy" />
                        </button>
                      ))}
                    </div>
                  )}
                </>
              );
            })()}
          </div>

          {/* ─── Product Info ─── */}
          <div>
            <Link to={`/store/${product.sellerId}`} className="inline-block mb-4 font-semibold text-brand-green-dark hover:underline underline-offset-4">{product.sellerName}</Link>
            <h1 className="pg-h1 pg-product-name mb-6">{product.name}</h1>

            {/* Rating */}
            <div className="flex items-center gap-2 flex-wrap mb-4">
              {product.reviewCount > 0 ? <>
              <StarRating size={16} />
              <span className="text-sm text-gray-900" style={{ fontWeight: 700 }}>{product.rating}</span>
              <span className="text-sm text-gray-600">{product.reviewCount} reviews</span>
              </> : <span className="text-sm text-gray-600">No reviews yet</span>}
              <span className="w-px h-3 bg-gray-200" />
              <span className="text-sm" style={{ fontWeight: 600, color: product.inStock ? 'var(--color-brand-green)' : '#dc2626' }}>
                {product.inStock ? 'In stock' : 'Out of stock'}
              </span>
            </div>

            {/* Price */}
            <div className="flex items-baseline flex-wrap gap-x-3 mt-8 mb-6">
              <span className="pg-num pg-product-price">{formatPrice(product.price)}</span>
              {product.originalPrice && (
                <>
                  <span className="text-lg text-gray-600 line-through">{formatPrice(product.originalPrice)}</span>
                  <span className="text-sm text-brand-green" style={{ fontWeight: 700 }}>Save {formatPrice(product.originalPrice - product.price)}</span>
                </>
              )}
            </div>


            {/* Description */}
            <p className="text-lg text-gray-700 leading-relaxed mb-6">{product.description}</p>

            {/* Tags */}
            <div className="flex flex-wrap gap-1.5 mb-5">
              {product.tags.map(tag => (
                <span key={tag} className="text-sm text-gray-700 bg-gray-100 px-3 py-1.5 rounded-lg">#{tag}</span>
              ))}
            </div>

            {/* ─── Variant Selectors ─── */}
            {(() => {
              const variants = CATEGORY_VARIANTS[product.category];
              if (!variants) return null;
              return (
                <div className="mb-5 space-y-4">
                  {variants.sizes && (
                    <div>
                      <p className="text-sm text-gray-700 mb-2" style={{ fontWeight: 600 }}>
                        Size {selectedSize && <span className="text-brand-green">— {selectedSize}</span>}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {variants.sizes.map(size => (
                          <button
                            key={size}
                            onClick={() => setSelectedSize(selectedSize === size ? '' : size)}
                            className="min-w-[40px] h-10 px-3 rounded-lg text-sm cursor-pointer transition-all"
                            style={{
                              fontWeight: 600,
                              border: selectedSize === size ? '2px solid var(--color-brand-black)' : '2px solid var(--color-gray-200)',
                              background: selectedSize === size ? 'var(--color-brand-yellow)' : '#fff',
                              color: 'var(--color-brand-black)',
                            }}
                          >
                            {size}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {variants.colors && (
                    <div>
                      <p className="text-sm text-gray-700 mb-2" style={{ fontWeight: 600 }}>
                        Color {selectedColor && <span className="text-brand-green">— {selectedColor}</span>}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {variants.colors.map(color => (
                          <button
                            key={color.name}
                            onClick={() => setSelectedColor(selectedColor === color.name ? '' : color.name)}
                            className="flex items-center gap-2 px-3 h-10 rounded-lg text-sm cursor-pointer transition-all"
                            style={{
                              fontWeight: 600,
                              border: selectedColor === color.name ? '2px solid var(--color-brand-black)' : '2px solid var(--color-gray-200)',
                              background: selectedColor === color.name ? 'var(--color-brand-yellow)' : '#fff',
                              color: 'var(--color-brand-black)',
                            }}
                          >
                            <span
                              className="w-4 h-4 rounded-full shrink-0"
                              style={{ background: color.hex, border: color.hex === '#F9FAFB' ? '1px solid #d1d5db' : 'none' }}
                            />
                            {color.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Quantity */}
            <div className="flex items-center gap-4 mb-5">
              <span className="text-sm text-gray-600" style={{ fontWeight: 600 }}>Quantity</span>
              <div className="flex items-center border-2 border-brand-black rounded-xl overflow-hidden">
                <button onClick={() => setQuantity(q => Math.max(1, q - 1))} aria-label="One less" className="w-11 h-11 flex items-center justify-center bg-white hover:bg-gray-100 transition-colors border-none cursor-pointer">
                  <Minus className="w-4 h-4 text-gray-600" />
                </button>
                <span className="w-10 text-center text-sm" style={{ fontWeight: 700 }}>{quantity}</span>
                <button onClick={() => setQuantity(q => q + 1)} aria-label="One more" className="w-11 h-11 flex items-center justify-center bg-white hover:bg-gray-100 transition-colors border-none cursor-pointer">
                  <Plus className="w-4 h-4 text-gray-600" />
                </button>
              </div>
              <span className="text-sm text-gray-600">Total: <strong className="text-gray-900">{formatPrice(product.price * quantity)}</strong></span>
            </div>

            {/* ─── CTA Row ─── */}
            <div className="flex gap-2.5 mb-3">
              <button
                onClick={handleAddToCart}
                disabled={!product.inStock}
                className="pg-btn flex-1"
              >
                <ShoppingBag className="w-4 h-4" /> Add to Cart
              </button>
              <button
                onClick={handleBuyNow}
                disabled={!product.inStock}
                className="pg-btn pg-btn-green flex-1"
              >
                <Zap className="w-4 h-4" /> Buy Now
              </button>
            </div>

            {/* Back in stock notification for out-of-stock items */}
            {!product.inStock && (
              <button
                onClick={() => {
                  toggleBackInStock(product.id);
                  toast(isBackInStockNotified(product.id) ? 'Notification removed' : 'We\'ll notify you when it\'s back!', {
                    description: isBackInStockNotified(product.id) ? undefined : `You'll get a notification when ${product.name} is back in stock.`,
                  });
                }}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm mb-3 cursor-pointer transition-colors"
                style={{
                  fontWeight: 700,
                  background: isBackInStockNotified(product.id) ? 'color-mix(in srgb, var(--color-brand-green) 8%, transparent)' : 'var(--color-brand-yellow)',
                  color: isBackInStockNotified(product.id) ? 'var(--color-brand-green)' : 'var(--color-brand-black)',
                  border: isBackInStockNotified(product.id) ? '1px solid color-mix(in srgb, var(--color-brand-green) 20%, transparent)' : 'none',
                }}
              >
                <Bell className="w-4 h-4" />
                {isBackInStockNotified(product.id) ? 'Notification Set — We\'ll Alert You' : 'Notify Me When Back in Stock'}
              </button>
            )}

            <div className="flex gap-2.5 mb-5">
              <button
                onClick={() => { toggleWishlist(product.id); toast(wishlisted ? 'Removed from wishlist' : 'Saved!'); }}
                className="pg-btn pg-btn-line flex-1"
              >
                <Heart className="w-4 h-4" fill={wishlisted ? 'var(--color-brand-red)' : 'none'} color={wishlisted ? 'var(--color-brand-red)' : 'currentColor'} /> {wishlisted ? 'Saved' : 'Save for Later'}
              </button>
              <button
                onClick={handleShare}
                className="pg-btn pg-btn-line shrink-0"
                aria-label="Share product"
              >
                <Share2 />
              </button>
            </div>

            {/* ─── Request Quotation & Pre-order Row ─── */}
            <div className="flex flex-wrap gap-2.5 mb-5">
              <button
                onClick={() => setShowQuotationModal(true)}
                className="pg-btn pg-btn-line flex-1"
              >
                <FileText className="w-4 h-4" /> Request Quotation
              </button>
              {product.price >= 50 && (
                <button
                  onClick={() => setShowPreOrderModal(true)}
                  className="pg-btn pg-btn-line flex-1"
                >
                  <DollarSign className="w-4 h-4" /> Pre-order (30% deposit)
                </button>
              )}
            </div>

            {/* ─── Delivery Options ─── */}
            <div className="pg-card p-6 mt-8 mb-4">
              <h2 className="pg-h3 mb-4">Delivery Options</h2>
              <div className="space-y-2.5">
                {[
                  { icon: Truck,   label: 'Same-Day (InDrive)', time: 'Order before 12pm', price: '$5',   highlight: product.deliveryBadge === 'Same-Day Delivery' },
                  { icon: Package, label: 'Home Delivery',       time: '1-3 business days', price: '$2',   highlight: product.deliveryBadge === 'Home Delivery' },
                  { icon: Package, label: 'Free Delivery',       time: 'Tomorrow',           price: 'Free', highlight: product.deliveryBadge === 'Free Delivery' },
                ].map((opt, i) => (
                  <div key={i} className="flex items-center gap-3" style={{ opacity: opt.highlight ? 1 : 0.8 }}>
                    <opt.icon className="w-4 h-4 shrink-0" style={{ color: opt.highlight ? 'var(--color-brand-green)' : 'var(--color-gray-400)' }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>{opt.label}</p>
                      <p className="text-sm text-gray-600">{opt.time}</p>
                    </div>
                    <span className="text-sm shrink-0" style={{ fontWeight: 700, color: opt.price === 'Free' ? 'var(--color-brand-green)' : 'var(--color-gray-700)' }}>{opt.price}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* ─── Payment & Protection ─── */}
            <div className="pg-card p-6">
              <h2 className="pg-h3 mb-4">Payment & Protection</h2>
              <div className="space-y-2.5">
                <div className="flex items-center gap-3">
                  <CreditCard className="w-4 h-4 text-brand-green shrink-0" />
                  <div>
                    <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>{product.paymentMethods.join(' · ')}</p>
                    <p className="text-sm text-gray-600">Secure payments via Msika</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Shield className="w-4 h-4 text-brand-green shrink-0" />
                  <div>
                    <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>Buyer Protection</p>
                    <p className="text-sm text-gray-600">EcoCash escrow — funds released on delivery</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="w-4 h-4 text-brand-green shrink-0" />
                  <div>
                    <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>Estimated Delivery</p>
                    <p className="text-sm text-gray-600">
                      {deliveryEst === 'Today' ? 'Today if ordered before 12pm' : deliveryEst === 'Tomorrow' ? 'Tomorrow — free shipping' : '1-3 business days'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ─── Seller info & Reviews ─── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-24">
            <div className="pg-card p-7 self-start">
              <h2 className="pg-h2 mb-8">Sold by</h2>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center border border-gray-200">
                  <span className="text-h4 font-bold text-gray-600">{product.sellerName?.charAt(0) ?? 'S'}</span>
                </div>
                <div>
                  <p className="text-sm text-gray-900" style={{ fontWeight: 700 }}>{product.sellerName}</p>
                  <p className="text-sm text-gray-600">Independent seller on Msika</p>
                </div>
              </div>
              <button onClick={() => navigate(`/store/${product.sellerId}`)} className="pg-btn pg-btn-line w-full">
                Visit Store
              </button>
            </div>

            {/* Reviews */}
            <div className="pg-card p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
                <h2 className="pg-h2">Reviews</h2>
                {product.reviewCount > 0 && (
                <div className="flex items-center gap-1.5">
                  <StarRating size={14} />
                  <span className="text-sm text-gray-900" style={{ fontWeight: 700 }}>{product.rating}</span>
                  <span className="text-sm text-gray-600">({product.reviewCount})</span>
                </div>
                )}
              </div>

              {/* Rating breakdown */}
              <div className="mb-4 pb-4 border-b border-gray-100">
                {[5, 4, 3, 2, 1].map(star => {
                  const count = product.reviews.filter(r => r.rating === star).length;
                  const pct = product.reviews.length > 0 ? (count / product.reviews.length) * 100 : 0;
                  return (
                    <div key={star} className="flex items-center gap-2 mb-1">
                      <span className="text-sm text-gray-600 shrink-0" style={{ width: '12px', textAlign: 'right' }}>{star}</span>
                      <Star className="w-3 h-3 shrink-0" fill="var(--color-star)" color="var(--color-star)" strokeWidth={0} />
                      <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-star rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-sm text-gray-600 shrink-0" style={{ width: '20px' }}>{count}</span>
                    </div>
                  );
                })}
              </div>

              {product.reviews.length > 0 ? (
                <div className="space-y-4">
                  {product.reviews.map(review => (
                    <div key={review.id} className="pb-3 border-b border-gray-100 last:border-b-0">
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-brand-green flex items-center justify-center text-white text-sm" style={{ fontWeight: 700 }}>
                            {review.user.charAt(0)}
                          </div>
                          <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>{review.user}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <StarRating size={12} />
                          <span className="text-sm text-gray-700" style={{ fontWeight: 600 }}>{review.rating}</span>
                        </div>
                      </div>
                      <p className="text-sm text-gray-600 leading-relaxed">{review.comment}</p>
                      <p className="text-xs text-gray-600 mt-1">{review.date}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6">
                  <MessageSquare className="w-6 h-6 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-600" style={{ fontWeight: 600 }}>No reviews yet</p>
                  <p className="text-sm text-gray-600 mt-1">Be the first to review this product</p>
                </div>
              )}

              {/* ─── User-submitted reviews ─── */}
              {getProductReviews(product.id).length > 0 && (
                <div className="mt-4 pt-4 border-t border-gray-100 space-y-4">
                  {getProductReviews(product.id).map((review, idx) => (
                    <div key={`user-${idx}`} className="pb-3 border-b border-gray-100 last:border-b-0">
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-brand-green flex items-center justify-center text-white text-sm" style={{ fontWeight: 700 }}>
                            {review.user.charAt(0)}
                          </div>
                          <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>{review.user}</p>
                          <span className="text-xs text-brand-green bg-green-50 px-1.5 py-0.5 rounded" style={{ fontWeight: 600 }}>Verified Buyer</span>
                        </div>
                        <div className="flex items-center gap-1">
                          {[1,2,3,4,5].map(s => (
                            <Star key={s} className="w-3 h-3" fill={s <= review.rating ? 'var(--color-star)' : 'none'} color={s <= review.rating ? 'var(--color-star)' : 'var(--color-gray-300)'} strokeWidth={s <= review.rating ? 0 : 1.5} />
                          ))}
                        </div>
                      </div>
                      <p className="text-sm text-gray-600 leading-relaxed">{review.comment}</p>
                      <p className="text-xs text-gray-600 mt-1">{review.date}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* ─── Write Review Form ─── */}
              <div className="mt-4 pt-4 border-t border-gray-100">
                {!user ? (
                  <button
                    onClick={() => navigate('/login')}
                    className="pg-btn pg-btn-line w-full"
                  >
                    Sign in to write a review
                  </button>
                ) : hasUserReviewed(product.id) ? (
                  <div className="flex items-center gap-2 p-3 rounded-lg" style={{ background: 'color-mix(in srgb, var(--color-brand-green) 6%, transparent)' }}>
                    <CheckCircle className="w-4 h-4 text-brand-green" />
                    <p className="text-sm text-brand-green" style={{ fontWeight: 600 }}>You've reviewed this product</p>
                  </div>
                ) : !showReviewForm ? (
                  <button
                    onClick={() => setShowReviewForm(true)}
                    className="pg-btn w-full"
                  >
                    Write a Review
                  </button>
                ) : (
                  <div className="space-y-3">
                    <p className="text-sm text-gray-900" style={{ fontWeight: 700 }}>Your Review</p>
                    {/* Star rating input */}
                    <div>
                      <p className="text-sm text-gray-600 mb-1.5" style={{ fontWeight: 600 }}>Rating</p>
                      <div className="flex gap-1">
                        {[1,2,3,4,5].map(s => (
                          <button
                            key={s}
                            onMouseEnter={() => setReviewHoverRating(s)}
                            onMouseLeave={() => setReviewHoverRating(0)}
                            onClick={() => setReviewRating(s)}
                            className="p-0.5 bg-transparent border-none cursor-pointer"
                          >
                            <Star
                              className="w-6 h-6 transition-colors"
                              fill={s <= (reviewHoverRating || reviewRating) ? 'var(--color-star)' : 'none'}
                              color={s <= (reviewHoverRating || reviewRating) ? 'var(--color-star)' : 'var(--color-gray-300)'}
                              strokeWidth={s <= (reviewHoverRating || reviewRating) ? 0 : 1.5}
                            />
                          </button>
                        ))}
                        {reviewRating > 0 && (
                          <span className="text-sm text-gray-600 ml-2 self-center">
                            {['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent'][reviewRating]}
                          </span>
                        )}
                      </div>
                    </div>
                    {/* Review text */}
                    <div>
                      <p className="text-sm text-gray-600 mb-1.5" style={{ fontWeight: 600 }}>Your experience</p>
                      <textarea
                        value={reviewText}
                        onChange={e => setReviewText(e.target.value)}
                        rows={3}
                        placeholder="Share your experience with this product..."
                        className="w-full border-2 border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 resize-none focus:outline-none focus:border-brand-black transition-colors bg-white"
                      />
                    </div>
                    {/* Submit */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => { setShowReviewForm(false); setReviewRating(0); setReviewText(''); }}
                        className="pg-btn pg-btn-line pg-btn-sm flex-1"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => {
                          if (reviewRating === 0 || !reviewText.trim()) {
                            toast.error('Please add a rating and comment');
                            return;
                          }
                          addReview(product.id, { user: user.name, rating: reviewRating, comment: reviewText });
                          setShowReviewForm(false);
                          setReviewRating(0);
                          setReviewText('');
                          toast.success('Review submitted!', { description: 'Thank you for your feedback.' });
                        }}
                        disabled={reviewRating === 0 || !reviewText.trim()}
                        className="pg-btn pg-btn-sm flex-1"
                      >
                        Submit Review
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
      </div>

      {/* ─── Chat with the Msika Team ─── */}
      <ContactBand>Have a question about this product or need help with your order? We're here, just send us a message.</ContactBand>

      {/* ─── Sticky Bottom Bar ─── */}
      <div
        className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 transition-transform duration-300"
        style={{
          transform: showStickyBar ? 'translateY(0)' : 'translateY(100%)',
          boxShadow: '0 -4px 20px rgba(0,0,0,0.1)',
        }}
      >
        <div className="pg-wrap py-3 flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-3 flex-1 min-w-0">
            <img src={product.image} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" />
            <div className="min-w-0">
              <p className="text-sm text-gray-900 truncate" style={{ fontWeight: 700 }}>{product.name}</p>
              <p style={{ fontSize: 'var(--text-sm)', fontWeight: 800, color: 'var(--color-brand-green)' }}>{formatPrice(product.price)}</p>
            </div>
          </div>
          <p className="sm:hidden flex-1 text-sm truncate" style={{ fontWeight: 800, color: 'var(--color-brand-green)' }}>{formatPrice(product.price)}</p>
          <button
            onClick={handleAddToCart}
            disabled={!product.inStock}
            className="pg-btn flex-1 sm:flex-none sm:px-5"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" /> <span className="hidden sm:inline">Add to Cart</span><span className="sm:hidden">Add</span>
          </button>
          <button
            onClick={handleBuyNow}
            disabled={!product.inStock}
            className="pg-btn pg-btn-green flex-1 sm:flex-none"
          >
            Buy Now
          </button>
        </div>
      </div>

      {/* ─── Quotation Modal ─── */}
      {showQuotationModal && product && (
        <QuotationModal
          product={product}
          seller={null}
          quantity={quantity}
          user={user}
          onSubmit={(msg) => {
            addQuotation({
              productId: product.id,
              productName: product.name,
              productImage: product.image,
              sellerName: product.sellerName,
              buyerName: user?.name || 'Guest',
              buyerPhone: user?.phone || '',
              message: msg,
              quantity,
            });
            setShowQuotationModal(false);
            toast.success('Quotation request sent!', { description: `${product.sellerName} will respond shortly.` });
          }}
          onClose={() => setShowQuotationModal(false)}
        />
      )}

      {/* ─── Pre-order Modal ─── */}
      {showPreOrderModal && product && (
        <PreOrderModal
          product={product}
          quantity={quantity}
          formatPrice={formatPrice}
          onSubmit={() => {
            const depositAmount = Math.ceil(product.price * quantity * 0.3);
            addPreOrder({
              productId: product.id,
              productName: product.name,
              productImage: product.image,
              sellerName: product.sellerName,
              depositAmount,
              totalAmount: product.price * quantity,
              remainingAmount: product.price * quantity - depositAmount,
            });
            setShowPreOrderModal(false);
            toast.success('Pre-order confirmed!', { description: `Deposit of ${formatPrice(depositAmount)} paid. We'll notify you when it's ready.` });
          }}
          onClose={() => setShowPreOrderModal(false)}
        />
      )}
    </div>
  );
};

// ── Quotation Modal Component ─────────────────────────────────────────────────
function QuotationModal({
  product, seller, quantity, user, onSubmit, onClose,
}: {
  product: any;
  seller: any;
  quantity: number;
  user: any;
  onSubmit: (message: string) => void;
  onClose: () => void;
}) {
  const [message, setMessage] = useState(`Hi, I'd like a quote for ${quantity}x ${product.name}. Is the price negotiable?`);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setLoading(true);
    await new Promise(r => setTimeout(r, 1000));
    setLoading(false);
    onSubmit(message);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.48)', backdropFilter: 'blur(2px)' }}>
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-green-50 flex items-center justify-center">
              <FileText className="w-4 h-4 text-brand-green" />
            </div>
            <p className="text-gray-900" style={{ fontWeight: 700 }}>Request Quotation</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-gray-100 transition-colors cursor-pointer border-none bg-transparent">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
        <div className="px-5 py-5">
          <div className="flex items-center gap-3 mb-4 p-3 bg-gray-50 rounded-xl">
            <img src={product.image} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
            <div className="min-w-0">
              <p className="text-sm text-gray-900 truncate" style={{ fontWeight: 700 }}>{product.name}</p>
              <p className="text-sm text-gray-600">{product.sellerName} · Qty: {quantity}</p>
            </div>
          </div>
          <label className="block text-sm text-gray-600 mb-1" style={{ fontWeight: 600 }}>Your message to seller</label>
          <textarea
            value={message}
            onChange={e => setMessage(e.target.value)}
            rows={3}
            className="w-full border-2 border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 resize-none focus:outline-none focus:border-brand-black transition-colors bg-white"
          />
          <button
            onClick={handleSubmit}
            disabled={loading || !message.trim()}
            className="pg-btn w-full mt-3"
          >
            {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Sending…</> : 'Send Quotation Request'}
          </button>
          <p className="text-xs text-gray-600 text-center mt-2">
            The seller will respond with a custom price via Msika notifications.
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Pre-order Modal Component ─────────────────────────────────────────────────
function PreOrderModal({
  product, quantity, formatPrice, onSubmit, onClose,
}: {
  product: any;
  quantity: number;
  formatPrice: (n: number) => string;
  onSubmit: () => void;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const total = product.price * quantity;
  const deposit = Math.ceil(total * 0.3);
  const remaining = total - deposit;

  const handleSubmit = async () => {
    setLoading(true);
    await new Promise(r => setTimeout(r, 1500));
    setLoading(false);
    onSubmit();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.48)', backdropFilter: 'blur(2px)' }}>
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
        <div className="px-6 py-5 text-center" style={{ background: 'var(--color-brand-yellow)' }}>
          <DollarSign className="w-8 h-8 mx-auto mb-2" style={{ color: '#856404' }} />
          <p style={{ fontWeight: 800, fontSize: 'var(--text-base)', color: '#856404' }}>Pre-order with Deposit</p>
          <p style={{ fontSize: 'var(--text-xs)', color: '#856404' }}>Reserve this product with 30% down</p>
        </div>
        <div className="px-5 py-5">
          <div className="flex items-center gap-3 mb-4 p-3 bg-gray-50 rounded-xl">
            <img src={product.image} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
            <div className="min-w-0">
              <p className="text-sm text-gray-900 truncate" style={{ fontWeight: 700 }}>{product.name}</p>
              <p className="text-sm text-gray-600">{product.sellerName} · Qty: {quantity}</p>
            </div>
          </div>

          <div className="bg-gray-50 rounded-xl p-4 space-y-2.5 mb-4">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Full price</span>
              <span className="text-gray-900" style={{ fontWeight: 600 }}>{formatPrice(total)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Deposit (30%)</span>
              <span style={{ fontWeight: 800, color: 'var(--color-brand-green)', fontSize: 'var(--text-sm)' }}>{formatPrice(deposit)}</span>
            </div>
            <div className="border-t border-gray-200 pt-2 flex justify-between text-sm">
              <span className="text-gray-600">Remaining on delivery</span>
              <span className="text-gray-900" style={{ fontWeight: 600 }}>{formatPrice(remaining)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 p-3 rounded-lg mb-4" style={{ background: 'color-mix(in srgb, var(--color-brand-green) 6%, transparent)', border: '1px solid color-mix(in srgb, var(--color-brand-green) 15%, transparent)' }}>
            <Shield className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--color-brand-green)' }} />
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-brand-green-dark)', fontWeight: 600 }}>
              Your deposit is held in EcoCash escrow. Refundable if seller can't fulfill.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="pg-btn pg-btn-line flex-1"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="pg-btn flex-1"
            >
              {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Processing…</> : `Pay ${formatPrice(deposit)} Deposit`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}