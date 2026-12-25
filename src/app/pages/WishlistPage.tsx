import React from 'react';
import { useNavigate } from 'react-router';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductGrid } from '../components/BrowseLayout';
import { useProducts } from '../../lib/hooks/useProducts';
import { EmptyState, PageTitle } from '../components/page';

export const WishlistPage = () => {
  const { wishlist, toggleWishlist, addToCart, formatPrice } = useStore();
  const navigate = useNavigate();
  const { products, loading } = useProducts({ ids: wishlist, limit: wishlist.length, skip: wishlist.length === 0 });

  const wishlistProducts = wishlist
    .map(id => products.find(p => p.id === id))
    .filter(Boolean) as typeof products;
  const available = wishlistProducts.filter(p => p.inStock);

  if (loading && wishlist.length > 0 && products.length === 0) return <div className="min-h-[60vh]" aria-busy="true" />;

  if (wishlistProducts.length === 0) {
    return (
      <div className="pg">
        <EmptyState
          title="Nothing saved yet"
          action={<button onClick={() => navigate('/shop')} className="pg-btn"><ShoppingBag aria-hidden="true" /> Browse products</button>}
        >
          Tap the heart on any product to keep it here.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="pg min-h-screen">
      <PageTitle
        crumbs={[{ label: 'Wishlist' }]}
        title="Your wishlist"
        sub={`${wishlistProducts.length} ${wishlistProducts.length === 1 ? 'product' : 'products'} saved`}
        action={<button onClick={() => navigate('/shop')} className="pg-btn pg-btn-line pg-btn-arrow">Keep shopping <ArrowRight aria-hidden="true" /></button>}
      />
      <div className="pg-wrap pb-24">
        <div className="mb-16"><ProductGrid products={wishlistProducts} /></div>

        {/* Quick add all to cart */}
        {available.length > 0 && <div className="pg-card p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="pg-h3">Want it all?</h2>
            <p className="text-gray-600 mt-1">
              Total: {formatPrice(available.reduce((s, p) => s + p.price, 0))} · {available.length} item{available.length !== 1 ? 's' : ''}
            </p>
          </div>
          <button
            onClick={() => {
              available.forEach(p => addToCart(p, 1));
            }}
            className="pg-btn"
          >
            <ShoppingBag className="w-4 h-4" /> Add All to Cart
          </button>
        </div>}
      </div>
    </div>
  );
};