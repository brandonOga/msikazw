import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router';
import { Search } from 'lucide-react';
import { useProducts } from '../../lib/hooks/useProducts';
import { ProductGrid } from '../components/BrowseLayout';
import { EmptyState, PageTitle } from '../components/page';

export const SearchPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const [inputValue, setInputValue] = useState(query);

  // Sync input when URL changes (e.g. browser back/forward)
  useEffect(() => { setInputValue(query); }, [query]);

  const { products, loading } = useProducts({ search: query });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputValue.trim()) setSearchParams({ q: inputValue.trim() });
  };

  return (
    <div className="pg min-h-screen">
      <PageTitle
        crumbs={query ? [{ label: 'Search', href: '/search' }, { label: `"${query}"` }] : [{ label: 'Search' }]}
        title={query || 'Search'}
        sub={query && (loading ? 'Searching…' : `${products.length} ${products.length === 1 ? 'product' : 'products'} found`)}
      />
      <div className="pg-wrap pb-24">
        <form onSubmit={handleSubmit} role="search" className="pg-field mb-12 p-1.5">
          <Search aria-hidden="true" />
          <input type="text" value={inputValue} onChange={e => setInputValue(e.target.value)} placeholder="Search products" aria-label="Search products" autoFocus />
          <button type="submit" className="pg-btn pg-btn-green pg-btn-sm" style={{ width: 'auto' }}>Search</button>
        </form>

        {!query && <p className="text-lg text-gray-600">Type something to search for products.</p>}

        {query && !loading && products.length === 0 && (
          <EmptyState title="Nothing found" action={<Link to="/shop" className="pg-btn">Browse the shop</Link>}>
            Try a different word, or browse everything in the shop.
          </EmptyState>
        )}

        {/* Product grid */}
        {products.length > 0 && (
          <ProductGrid products={products} />
        )}
      </div>
    </div>
  );
};
