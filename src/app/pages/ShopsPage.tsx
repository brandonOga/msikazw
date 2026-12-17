import { useState, useMemo } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { useSellers } from '../../lib/hooks/useProducts';
import { categories } from '../data/mockData';
import { useStore } from '../context/StoreContext';
import { BrowseLayout, FilterChip, FilterGroup } from '../components/BrowseLayout';
import { Awning, ContactBand, EmptyState, PageTitle, SearchField, Shelf, ShopCard } from '../components/page';

const SHOP_SORT_OPTIONS = [
  { label: 'Featured',        value: 'default'  },
  { label: 'Highest Rated',   value: 'rating'   },
  { label: 'Most Products',   value: 'products' },
  { label: 'Newest First',    value: 'newest'   },
  { label: 'A – Z',           value: 'az'       },
];

export function ShopsPage() {
  const { user } = useStore();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [sortBy, setSortBy] = useState('default');
  const { sellers } = useSellers();

  const ALL_CATEGORIES = ['All', ...categories.map(c => c.name)].map(c => ({ label: c, value: c }));
  const sortedByDate     = [...sellers].sort((a, b) => new Date(b.joined).getTime() - new Date(a.joined).getTime());
  const newestSellers    = sortedByDate.slice(0, 3);
  const risingStars      = sortedByDate.slice(3, 6);
  const topRatedSellers  = [...sellers].sort((a, b) => b.rating - a.rating).slice(0, 3);

  const hasActiveFilters = activeCategory !== 'All' || search.trim() !== '' || sortBy !== 'default';
  const activeFilterCount = [activeCategory !== 'All', search.trim() !== '', sortBy !== 'default'].filter(Boolean).length;
  const clearFilters = () => { setSearch(''); setActiveCategory('All'); setSortBy('default'); };

  const filteredSellers = useMemo(() => {
    let list = [...sellers];
    if (activeCategory !== 'All') list = list.filter(s => s.category === activeCategory);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(s =>
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q)
      );
    }
    switch (sortBy) {
      case 'rating':   return list.sort((a, b) => b.rating - a.rating);
      case 'products': return list.sort((a, b) => b.productCount - a.productCount);
      case 'newest':   return list.sort((a, b) => new Date(b.joined).getTime() - new Date(a.joined).getTime());
      case 'az':       return list.sort((a, b) => a.name.localeCompare(b.name));
      default:         return list;
    }
  }, [sellers, activeCategory, search, sortBy]);

  const shelves = [
    { title: 'New to Msika',    badge: 'Just joined', sellers: newestSellers },
    { title: 'Shops to watch',  badge: 'On the rise', sellers: risingStars },
    { title: 'Top rated shops', badge: undefined,     sellers: topRatedSellers },
  ].filter(shelf => shelf.sellers.length > 0);

  return (
    <div className="pg">
      <PageTitle
        tone="yellow"
        crumbs={[{ label: 'Shops' }]}
        title="Meet the sellers"
        sub="Buy straight from people and small businesses across Zimbabwe."
        action={
          <Link to={user ? '/seller-onboarding' : '/signup?role=seller'} className="pg-btn">
            Open your stall <ArrowRight aria-hidden="true" />
          </Link>
        }
      />
      <Awning />

      <BrowseLayout
        count={filteredSellers.length}
        noun={['shop', 'shops']}
        activeCount={activeFilterCount}
        onClear={clearFilters}
        sort={{ value: sortBy, onChange: setSortBy, options: SHOP_SORT_OPTIONS }}
        chips={activeCategory !== 'All' && <FilterChip onClear={() => setActiveCategory('All')}>{activeCategory}</FilterChip>}
        filters={<>
          <SearchField value={search} onChange={setSearch} placeholder="Search shops" />
          <FilterGroup title="Category" options={ALL_CATEGORIES} value={activeCategory} onChange={setActiveCategory} />
        </>}
      >
        {!hasActiveFilters ? (
          <div className="pg-shelves">
            {shelves.map(shelf => (
              <Shelf key={shelf.title} title={shelf.title}>
                <div className="pg-shops">
                  {shelf.sellers.map(s => <ShopCard key={s.id} seller={s} badge={shelf.badge} />)}
                </div>
              </Shelf>
            ))}
          </div>
        ) : filteredSellers.length === 0 ? (
          <EmptyState title="No shops found" action={<button onClick={clearFilters} className="pg-btn">Clear all filters</button>}>
            Try another category or search.
          </EmptyState>
        ) : (
          <div className="pg-shops">{filteredSellers.map(s => <ShopCard key={s.id} seller={s} />)}</div>
        )}
      </BrowseLayout>

      <ContactBand>Looking for a shop you can't find, or know a seller who should be here? Let us know.</ContactBand>
    </div>
  );
}
