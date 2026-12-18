import { useState, useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { type Product } from '../data/mockData';
import { useCategories } from '../../lib/categories';
import { useProducts, useSellers } from '../../lib/hooks/useProducts';
import { BrowseLayout, FilterChip, FilterGroup, ProductGrid } from '../components/BrowseLayout';
import { EmptyState, PageTitle, SearchField, Shelf, ShopCard } from '../components/page';

const SORT_OPTIONS = [
  { label: 'Featured',        value: 'default'    },
  { label: 'Price: Low - High', value: 'price-asc'  },
  { label: 'Price: High - Low', value: 'price-desc' },
  { label: 'Top Rated',       value: 'rating'     },
  { label: 'Newest',          value: 'new'        },
  { label: 'Most Popular',    value: 'popular'    },
  { label: 'Biggest Discount', value: 'discount'  },
];

// Links such as /shop?filter=deals open the shop with a matching sort order.
const LINK_SORTS: Record<string, string> = {
  'top-rated': 'rating', rating: 'rating', new: 'new', deals: 'discount', popular: 'popular', trending: 'popular',
};

const discountOf = (p: Product) =>
  p.originalPrice && p.originalPrice > p.price ? 1 - p.price / p.originalPrice : 0;

const PRICE_OPTIONS = [
  { label: 'Any Price',   value: 'all'      },
  { label: 'Under $15',  value: 'under-15' },
  { label: '$15 - $50',  value: '15-50'    },
  { label: '$50 - $100', value: '50-100'   },
  { label: 'Over $100',  value: 'over-100' },
];

const RATING_OPTIONS = [
  { label: 'All Ratings',        value: 'all' },
  { label: '4 stars and above',  value: '4'   },
  { label: '3 stars and above',  value: '3'   },
];

const ITEMS_PER_PAGE = 20;

export const ShopPage = () => {
  const categories = useCategories();
  const [search,             setSearch]             = useState('');
  const [activeCategories,   setActiveCategories]   = useState<string[]>([]);
  const [sortBy,             setSortBy]             = useState('default');
  const [priceRange,         setPriceRange]         = useState('all');
  const [ratingFilter,       setRatingFilter]       = useState('all');
  const [page,               setPage]               = useState(1);

  const [searchParams] = useSearchParams();
  const linkSort = LINK_SORTS[searchParams.get('filter') ?? searchParams.get('sort') ?? ''] ?? 'default';
  useEffect(() => { setSortBy(linkSort); setPage(1); }, [linkSort]);

  const { products: allProducts } = useProducts({ limit: 500 });
  const { sellers } = useSellers();

  // ── Derived shelves for the default browse view ───────────────────────────
  const topRated    = useMemo(() => [...allProducts].sort((a, b) => b.rating - a.rating).slice(0, 5), [allProducts]);
  const bestSellers = useMemo(() => [...allProducts].sort((a, b) => b.reviewCount - a.reviewCount).slice(0, 5), [allProducts]);
  const newArrivals = useMemo(() => allProducts.filter(p => p.isNew).slice(0, 5), [allProducts]);
  const onSale      = useMemo(() => allProducts.filter(p => p.isDeal).slice(0, 5), [allProducts]);
  const trendingNow = useMemo(() => [...allProducts].sort((a, b) => (b.reviewCount * b.rating) - (a.reviewCount * a.rating)).slice(5, 10), [allProducts]);
  const budgetPicks = useMemo(() => allProducts.filter(p => p.price < 20).slice(0, 5), [allProducts]);

  const toggleCategory = useCallback((name: string) => {
    setActiveCategories(prev => prev.includes(name) ? prev.filter(c => c !== name) : [...prev, name]);
  }, []);

  const hasActiveFilters = activeCategories.length > 0 || sortBy !== 'default' || priceRange !== 'all' || ratingFilter !== 'all' || search.trim() !== '';
  const activeFilterCount = activeCategories.length + [priceRange !== 'all', ratingFilter !== 'all'].filter(Boolean).length;

  const filteredProducts = useMemo(() => {
    let filtered = [...allProducts];
    if (search.trim()) {
      const q = search.toLowerCase();
      filtered = filtered.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.sellerName.toLowerCase().includes(q)
      );
    }
    if (activeCategories.length > 0) filtered = filtered.filter(p => activeCategories.includes(p.category));
    if (priceRange !== 'all') {
      filtered = filtered.filter(p => {
        if (priceRange === 'under-15')  return p.price < 15;
        if (priceRange === '15-50')     return p.price >= 15 && p.price <= 50;
        if (priceRange === '50-100')    return p.price > 50 && p.price <= 100;
        if (priceRange === 'over-100')  return p.price > 100;
        return true;
      });
    }
    if (ratingFilter !== 'all') {
      const min = parseInt(ratingFilter);
      filtered = filtered.filter(p => p.rating >= min);
    }
    switch (sortBy) {
      case 'price-asc':  return filtered.sort((a, b) => a.price - b.price);
      case 'price-desc': return filtered.sort((a, b) => b.price - a.price);
      case 'rating':     return filtered.sort((a, b) => b.rating - a.rating);
      case 'new':        return filtered.sort((a, b) => Number(b.isNew ?? false) - Number(a.isNew ?? false));
      case 'popular':    return filtered.sort((a, b) => b.reviewCount - a.reviewCount);
      case 'discount':   return filtered.sort((a, b) => discountOf(b) - discountOf(a));
      default:           return filtered;
    }
  }, [allProducts, search, activeCategories, priceRange, ratingFilter, sortBy]);

  const clearFilters = useCallback(() => {
    setActiveCategories([]);
    setSortBy('default');
    setPriceRange('all');
    setRatingFilter('all');
    setSearch('');
    setPage(1);
  }, []);

  const totalPages    = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE);
  const pagedProducts = filteredProducts.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const shelves = [
    { title: 'Top rated',     items: topRated,    sort: 'rating' },
    { title: 'Best sellers',  items: bestSellers, sort: 'popular' },
    { title: 'Just landed',   items: newArrivals, sort: 'new' },
    { title: 'Good deals',    items: onSale,      sort: 'discount' },
    { title: 'Trending',      items: trendingNow, sort: 'popular' },
    { title: 'Under $20',     items: budgetPicks, sort: 'price-asc' },
  ].filter(shelf => shelf.items.length > 0);

  const changePage = (next: number) => { setPage(next); window.scrollTo(0, 0); };
  const changeSort = (value: string) => { setSortBy(value); setPage(1); };

  return (
    <div className="pg">
      <PageTitle tone="green" crumbs={[{ label: 'Shop' }]} title="Shop everything" sub={`${allProducts.length} products from sellers across Zimbabwe.`} />

      <BrowseLayout
        count={filteredProducts.length}
        noun={['product', 'products']}
        activeCount={activeFilterCount + (search.trim() ? 1 : 0)}
        onClear={clearFilters}
        sort={{ value: sortBy, onChange: changeSort, options: SORT_OPTIONS }}
        chips={<>
          {activeCategories.map(c => <FilterChip key={c} onClear={() => toggleCategory(c)}>{c}</FilterChip>)}
          {priceRange !== 'all' && <FilterChip onClear={() => setPriceRange('all')}>{PRICE_OPTIONS.find(o => o.value === priceRange)!.label}</FilterChip>}
          {ratingFilter !== 'all' && <FilterChip onClear={() => setRatingFilter('all')}>{RATING_OPTIONS.find(o => o.value === ratingFilter)!.label}</FilterChip>}
        </>}
        filters={<>
          <SearchField value={search} onChange={v => { setSearch(v); setPage(1); }} placeholder="Search products" />
          <FilterGroup title="Category" options={categories.map(c => ({ label: c.name, value: c.name }))} value={activeCategories} onChange={c => { toggleCategory(c); setPage(1); }} />
          <FilterGroup title="Price" options={PRICE_OPTIONS} value={priceRange} onChange={v => { setPriceRange(v); setPage(1); }} />
          <FilterGroup title="Rating" options={RATING_OPTIONS} value={ratingFilter} onChange={v => { setRatingFilter(v); setPage(1); }} />
        </>}
      >
        {!hasActiveFilters ? (
          <div className="pg-shelves">
            {shelves.map(shelf => (
              <Shelf key={shelf.title} title={shelf.title} onMore={() => { setSortBy(shelf.sort); changePage(1); }}>
                <ProductGrid products={shelf.items} row />
              </Shelf>
            ))}
            {sellers.length > 0 && (
              <Shelf title="Shop by seller" to="/shops" more="All shops">
                <div className="pg-shops">{sellers.slice(0, 3).map(s => <ShopCard key={s.id} seller={s} />)}</div>
              </Shelf>
            )}
          </div>
        ) : filteredProducts.length === 0 ? (
          <EmptyState title="Nothing found" action={<button onClick={clearFilters} className="pg-btn">Clear all filters</button>}>
            Try another search, or remove some filters.
          </EmptyState>
        ) : (
          <>
            <ProductGrid products={pagedProducts} />
            {totalPages > 1 && (
              <nav className="flex items-center justify-center gap-4 mt-12" aria-label="Pages">
                <button onClick={() => changePage(page - 1)} disabled={page === 1} className="pg-btn pg-btn-line">Previous</button>
                <span className="font-semibold">{page} of {totalPages}</span>
                <button onClick={() => changePage(page + 1)} disabled={page === totalPages} className="pg-btn pg-btn-line">Next</button>
              </nav>
            )}
          </>
        )}
      </BrowseLayout>
    </div>
  );
};
