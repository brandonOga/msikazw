import React, { useRef, useState } from 'react';
import { Bell, BellRing, ChevronLeft, ChevronRight, Heart, Minus, Plus, ShoppingBasket, Star } from 'lucide-react';
import { Link } from 'react-router';
import type { Product } from '../data/mockData';
import { useStore } from '../context/StoreContext';
import { getDiscount, getProductBadge } from '../../lib/productBadge';
import '../../styles/product-card.css';

export function ProductCard({ product }: { product: Product }) {
  const {
    cart, addToCart, updateQuantity, toggleWishlist, isWishlisted, formatPrice,
    toggleBackInStock, isBackInStockNotified,
  } = useStore();
  const { id, name, price, originalPrice, sellerName, rating, reviewCount, inStock } = product;
  const url = `/product/${id}`;
  const badge = getProductBadge(product);
  const quantity = cart.find(item => item.product.id === id)?.quantity ?? 0;
  const wishlisted = isWishlisted(id);
  const notified = isBackInStockNotified(id);
  const photos = (product.images?.length ? product.images : [product.image]).filter(Boolean);

  const [photo, setPhoto] = useState(0);
  const photosRef = useRef<HTMLDivElement>(null);
  const buyRef = useRef<HTMLDivElement>(null);

  const showPhoto = (index: number) => {
    const el = photosRef.current;
    el?.scrollTo({ left: ((index + photos.length) % photos.length) * el.clientWidth, behavior: 'smooth' });
  };

  // Add and the quantity buttons replace each other, so keep keyboard focus in the same corner.
  const setQuantity = (next: number) => {
    if (quantity === 0) addToCart(product, 1, { openCart: false });
    else updateQuantity(id, next);
    if (quantity === 0 || next === 0) {
      requestAnimationFrame(() => buyRef.current?.querySelector<HTMLButtonElement>('[data-focus]')?.focus({ preventScroll: true }));
    }
  };

  return (
    <article className={`pc${inStock ? '' : ' pc-out'}`}>
      <div className="pc-photo">
        <div
          ref={photosRef}
          className="pc-photos"
          onScroll={e => setPhoto(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        >
          {/* The product name is the link for keyboards and screen readers */}
          {photos.map((src, i) => (
            <Link key={src} to={url} tabIndex={-1} aria-hidden="true" draggable={false}>
              <img src={src} alt="" loading={i === 0 ? 'lazy' : undefined} draggable={false} />
            </Link>
          ))}
        </div>

        {badge && <span className={`pc-tag pc-tag-${badge.kind}`}>{badge.label}</span>}

        <button
          type="button"
          className="pc-save"
          onClick={() => toggleWishlist(id)}
          aria-pressed={wishlisted}
          aria-label={`Save ${name}`}
        >
          <Heart fill={wishlisted ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>

        {photos.length > 1 && (
          <>
            <button type="button" className="pc-arrow pc-prev" onClick={() => showPhoto(photo - 1)} aria-label={`Previous photo of ${name}`}>
              <ChevronLeft aria-hidden="true" />
            </button>
            <button type="button" className="pc-arrow pc-next" onClick={() => showPhoto(photo + 1)} aria-label={`Next photo of ${name}`}>
              <ChevronRight aria-hidden="true" />
            </button>
            <div className="pc-dots" aria-hidden="true">
              {photos.map((src, i) => <span key={src} className={i === photo ? 'pc-dot-on' : undefined} />)}
            </div>
          </>
        )}

        <div className="pc-buy" ref={buyRef}>
          {!inStock ? (
            <button
              type="button"
              className="pc-add pc-notify"
              onClick={() => toggleBackInStock(id)}
              aria-pressed={notified}
              aria-label={`Tell me when ${name} is back`}
            >
              {notified ? <BellRing aria-hidden="true" /> : <Bell aria-hidden="true" />}
              <span>{notified ? 'Alert set' : 'Notify me'}</span>
            </button>
          ) : quantity > 0 ? (
            <div className="pc-step" role="group" aria-label={`${name} in cart`}>
              <button type="button" onClick={() => setQuantity(quantity - 1)} aria-label={quantity === 1 ? 'Remove from cart' : 'Remove one'}>
                <Minus aria-hidden="true" />
              </button>
              <output>{quantity}</output>
              <button type="button" onClick={() => setQuantity(quantity + 1)} aria-label="Add one more" data-focus>
                <Plus aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button type="button" className="pc-add" onClick={() => setQuantity(1)} aria-label={`Add ${name} to cart`} data-focus>
              <ShoppingBasket aria-hidden="true" />
              <span>Add</span>
            </button>
          )}
        </div>
      </div>

      <div className="pc-info">
        <p className="pc-price">
          {formatPrice(price)}
          {getDiscount(product) > 0 && <s>{formatPrice(originalPrice!)}</s>}
        </p>
        <h3 className="pc-name"><Link to={url}>{name}</Link></h3>
        <p className="pc-meta">
          <span className="pc-seller">{sellerName}</span>
          {reviewCount > 0 && (
            <span className="pc-rating" aria-label={`Rated ${rating} out of 5 from ${reviewCount} reviews`}>
              <Star aria-hidden="true" /> {rating} <small>({reviewCount.toLocaleString()})</small>
            </span>
          )}
        </p>
      </div>
    </article>
  );
}
