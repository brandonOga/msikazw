import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router';
import { ArrowDown } from 'lucide-react';
import { products as mockProducts, Product } from '../data/mockData';
import { useCategories } from '../../lib/categories';
import { useProducts } from '../../lib/hooks/useProducts';
import { BrowseLayout, FilterChip, FilterGroup, ProductGrid } from '../components/BrowseLayout';
import { EmptyState, PageTitle, SearchField, Shelf } from '../components/page';

const ITEMS_PER_PAGE = 12;

const SORT_OPTIONS = [
  { label: 'Featured',      value: 'default'    },
  { label: 'Most Popular',  value: 'popular'    },
  { label: 'Lowest Price',  value: 'price-asc'  },
  { label: 'Highest Price', value: 'price-desc' },
  { label: 'Top Rated',     value: 'rating'     },
];

const PRICE_OPTIONS = [
  { label: 'Any Price',   value: 'all' },
  { label: 'Under $15',   value: 'under-15' },
  { label: '$15 - $50',    value: '15-50' },
  { label: '$50 - $100',   value: '50-100' },
  { label: 'Over $100',   value: 'over-100' },
];

const RATING_OPTIONS = [
  { label: 'All Ratings', value: 'all' },
  { label: '4 stars and above',  value: '4' },
  { label: '3 stars and above',  value: '3' },
];

export function Categories() {
  const categories = useCategories();
  const [searchParams] = useSearchParams();

  const [searchQuery,    setSearchQuery]    = useState(searchParams.get('search') || '');
  const [activeCategory, setActiveCategory] = useState(searchParams.get('cat') || 'All');
  const [sortBy,         setSortBy]         = useState('default');
  const [priceRange,     setPriceRange]     = useState('all');
  const [ratingFilter,   setRatingFilter]   = useState('all');
  const [visibleCount,   setVisibleCount]   = useState(ITEMS_PER_PAGE);

  const { products: dbProducts } = useProducts({ limit: 500 });

  // Merge DB products with mock products; DB products take precedence (dedup by id)
  const products = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of mockProducts) map.set(p.id, p);
    for (const p of dbProducts)   map.set(p.id, p);
    return Array.from(map.values());
  }, [dbProducts]);


  useEffect(() => {
    const cat    = searchParams.get('cat');
    const search = searchParams.get('search');
    if (cat)    setActiveCategory(cat);
    if (search) setSearchQuery(search);
    setVisibleCount(ITEMS_PER_PAGE);
  }, [searchParams]);

  // Reset pagination on filter change
  useEffect(() => { setVisibleCount(ITEMS_PER_PAGE); }, [activeCategory, searchQuery, sortBy, priceRange, ratingFilter]);


  // Filtering logic
  const filteredProducts = useMemo(() => {
    let filtered = [...products];

    if (activeCategory !== 'All') {
      filtered = filtered.filter(p => p.category === activeCategory);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.sellerName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.tags.some(t => t.toLowerCase().includes(q))
      );
    }
    const filterParam = searchParams.get('filter');
    if (filterParam === 'deals') filtered = filtered.filter(p => p.isDeal);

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
      case 'popular':    return filtered.sort((a, b) => b.reviewCount - a.reviewCount);
      default:           return filtered;
    }
  }, [products, activeCategory, searchQuery, sortBy, priceRange, ratingFilter, searchParams]);

  const categorySections = useMemo(() => {
    if (activeCategory === 'All') return null;
    const categoryProducts = products.filter(p => p.category === activeCategory);
    if (categoryProducts.length === 0) return null;
    return {
      topRated:    [...categoryProducts].sort((a, b) => b.rating - a.rating).slice(0, 5),
      bestSellers: [...categoryProducts].sort((a, b) => b.reviewCount - a.reviewCount).slice(0, 5),
      newArrivals: categoryProducts.filter(p => p.isNew).slice(0, 5),
      onSale:      categoryProducts.filter(p => p.isDeal).slice(0, 5),
      trendingNow: [...categoryProducts].sort((a, b) => (b.reviewCount * b.rating) - (a.reviewCount * a.rating)).slice(0, 5),
      budgetPicks: [...categoryProducts].filter(p => p.price < 20).slice(0, 5),
    };
  }, [products, activeCategory]);

  const allCategoryRows = useMemo(() => {
    if (activeCategory !== 'All') return [];
    return categories
      .map(cat => {
        const catProducts = products.filter(p => p.category === cat.name);
        if (catProducts.length === 0) return null;
        const sorted = [...catProducts].sort(
          (a, b) => b.reviewCount * b.rating - a.reviewCount * a.rating
        );
        return { category: cat, items: sorted.slice(0, 5), total: catProducts.length };
      })
      .filter(Boolean) as { category: typeof categories[0]; items: typeof products; total: number }[];
  }, [products, activeCategory, categories]);

  const isAll = activeCategory === 'All';
  const isFiltered = searchQuery.trim() !== '' || sortBy !== 'default' || priceRange !== 'all' || ratingFilter !== 'all' || searchParams.has('filter');
  const activeFilterCount = [searchQuery.trim() !== '', priceRange !== 'all', ratingFilter !== 'all'].filter(Boolean).length;

  const clearAll = useCallback(() => {
    setSearchQuery('');
    setSortBy('default');
    setPriceRange('all');
    setRatingFilter('all');
  }, []);

  const openCategory = (name: string) => { setActiveCategory(name); window.scrollTo(0, 0); };

  const shelves: { title: string; items: Product[]; sort?: string }[] = categorySections ? [
    { title: 'Top rated',    items: categorySections.topRated,    sort: 'rating' },
    { title: 'Best sellers', items: categorySections.bestSellers, sort: 'popular' },
    { title: 'Just landed',  items: categorySections.newArrivals },
    { title: 'Good deals',   items: categorySections.onSale },
    { title: 'Trending',     items: categorySections.trendingNow, sort: 'popular' },
    { title: 'Under $20',    items: categorySections.budgetPicks, sort: 'price-asc' },
  ].filter(shelf => shelf.items.length > 0) : [];

  return (
    <div className="pg">
      <PageTitle
        tone="green"
        crumbs={isAll ? [{ label: 'Categories' }] : [{ label: 'Categories', href: '/all-categories' }, { label: activeCategory }]}
        title={isAll ? 'All products' : activeCategory}
      />

      <BrowseLayout
        count={filteredProducts.length}
        noun={['product', 'products']}
        activeCount={activeFilterCount}
        onClear={clearAll}
        sort={{ value: sortBy, onChange: setSortBy, options: SORT_OPTIONS }}
        chips={<>
          {priceRange !== 'all' && <FilterChip onClear={() => setPriceRange('all')}>{PRICE_OPTIONS.find(o => o.value === priceRange)!.label}</FilterChip>}
          {ratingFilter !== 'all' && <FilterChip onClear={() => setRatingFilter('all')}>{RATING_OPTIONS.find(o => o.value === ratingFilter)!.label}</FilterChip>}
        </>}
        filters={<>
          <SearchField value={searchQuery} onChange={setSearchQuery} placeholder="Search products" />
          <FilterGroup title="Price" options={PRICE_OPTIONS} value={priceRange} onChange={setPriceRange} />
          <FilterGroup title="Rating" options={RATING_OPTIONS} value={ratingFilter} onChange={setRatingFilter} />
        </>}
      >
        {filteredProducts.length === 0 ? (
          <EmptyState
            title={isFiltered ? 'Nothing found' : 'Nothing here yet'}
            action={isFiltered
              ? <button onClick={clearAll} className="pg-btn">Clear all filters</button>
              : !isAll && <button onClick={() => openCategory('All')} className="pg-btn">See all products</button>}
          >
            {isFiltered ? 'Try another search, or remove some filters.' : 'No one is selling in this category yet.'}
          </EmptyState>
        ) : isFiltered ? (
          <>
            <ProductGrid products={filteredProducts.slice(0, visibleCount)} />
            {visibleCount < filteredProducts.length && (
              <div className="text-center mt-12">
                <button onClick={() => setVisibleCount(n => n + ITEMS_PER_PAGE)} className="pg-btn pg-btn-line">
                  Show more <ArrowDown aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="pg-shelves">
            {isAll
              ? allCategoryRows.map(row => (
                <Shelf key={row.category.id} title={row.category.name} more={`All ${row.total}`} onMore={() => openCategory(row.category.name)}>
                  <ProductGrid products={row.items} row />
                </Shelf>
              ))
              : shelves.map(shelf => (
                <Shelf key={shelf.title} title={shelf.title} onMore={shelf.sort ? () => { setSortBy(shelf.sort!); window.scrollTo(0, 0); } : undefined}>
                  <ProductGrid products={shelf.items} row />
                </Shelf>
              ))}
          </div>
        )}
      </BrowseLayout>
    </div>
  );
}
