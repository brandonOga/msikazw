import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { CATEGORY_GROUPS, useCategories, type CategoryView } from '../../lib/categories';
import { useProducts } from '../../lib/hooks/useProducts';
import { ProductGrid } from '../components/BrowseLayout';
import { ContactBand, EmptyState, PageTitle, SearchField, Shelf } from '../components/page';
import '../../styles/landing-hero.css';
import '../../styles/landing-page.css';

function CategoryTiles({ items }: { items: CategoryView[] }) {
  return (
    <div className="pg-tiles">
      {items.map(c => (
        <Link key={c.id} to={`/categories?cat=${encodeURIComponent(c.name)}`} className="hp-tile" aria-label={c.name}>
          <img src={c.image} alt="" loading="lazy" />
          <span className="lh-label">{c.short || c.name} <ArrowRight strokeWidth={2.4} aria-hidden="true" /></span>
        </Link>
      ))}
    </div>
  );
}

export function AllCategoriesPage() {
  const [search, setSearch] = useState('');
  const categories = useCategories();
  const { products } = useProducts({ limit: 500 });

  const query = search.trim().toLowerCase();
  const results = categories.filter(c => c.name.toLowerCase().includes(query));

  const shelves = [
    { title: 'Top rated',   link: 'top-rated', items: [...products].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount) },
    { title: 'Just landed', link: 'new',       items: products.filter(p => p.isNew) },
    { title: 'Good deals',  link: 'deals',     items: products.filter(p => p.isDeal) },
  ].filter(shelf => shelf.items.length > 0);

  return (
    <div className="pg">
      <PageTitle
        tone="green"
        crumbs={[{ label: 'Categories' }]}
        title="Find your thing"
        sub={`${categories.length} categories, from fashion and food to crafts and property.`}
        action={<div className="w-full md:w-80"><SearchField value={search} onChange={setSearch} placeholder="Search categories" /></div>}
      />

      <div className="pg-wrap pg-shelves pt-12 pb-24 max-[620px]:pt-8">
        {query ? (
          results.length > 0
            ? <Shelf title={`${results.length} found`}><CategoryTiles items={results} /></Shelf>
            : <EmptyState title="Nothing found" action={<button onClick={() => setSearch('')} className="pg-btn">Clear search</button>}>Try another word.</EmptyState>
        ) : (
          <>
            {CATEGORY_GROUPS.map(group => {
              const items = categories.filter(c => c.group === group.id);
              return items.length > 0 && (
                <Shelf key={group.id} title={group.title}>
                  <CategoryTiles items={items} />
                </Shelf>
              );
            })}
            {shelves.map(shelf => (
              <Shelf key={shelf.title} title={shelf.title} to={`/shop?filter=${shelf.link}`}>
                <ProductGrid products={shelf.items.slice(0, 5)} row />
              </Shelf>
            ))}
          </>
        )}
      </div>

      <ContactBand>Can't find what you're looking for? Tell us what you need and we'll help you find it.</ContactBand>
    </div>
  );
}
