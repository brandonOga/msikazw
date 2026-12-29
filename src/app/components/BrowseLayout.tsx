import React, { useId, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import type { Product } from '../data/mockData';
import { FilterDropdown } from './FilterDropdown';
import { MobileFilterDrawer } from './MobileFilterDrawer';
import { ProductCard } from './ProductCard';

type Option = { label: string; value: string };

/** One group of choices. Pass a list of values to let people pick several. */
export function FilterGroup({ title, options, value, onChange }: {
  title: string; options: Option[]; value: string | string[]; onChange: (v: string) => void;
}) {
  const name = useId();
  const multi = Array.isArray(value);
  return (
    <div role="group" aria-label={title}>
      <h3 className="pg-h3">{title}</h3>
      <div className="pg-filter-list">
        {options.map(o => (
          <label key={o.value}>
            <input
              type={multi ? 'checkbox' : 'radio'}
              name={name}
              checked={multi ? value.includes(o.value) : value === o.value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </div>
  );
}

export function FilterChip({ children, onClear }: { children: React.ReactNode; onClear: () => void }) {
  return (
    <button type="button" onClick={onClear} className="pg-chip" aria-label={`Remove filter: ${children}`}>
      {children} <X className="w-4 h-4" aria-hidden="true" />
    </button>
  );
}

/** `row` is for shelves of five: those that don't fit on one row are hidden. */
export function ProductGrid({ products, row }: { products: Product[]; row?: boolean }) {
  return (
    <div className="pg-list">
      <div className={`pg-products${row ? ' pg-products-row' : ''}`}>
        {products.map(p => <ProductCard key={p.id} product={p} />)}
      </div>
    </div>
  );
}

/** Filters beside a list. Below 1024px they move into a drawer. */
export function BrowseLayout({ filters, chips, count, noun, sort, activeCount, onClear, children }: {
  filters: React.ReactNode;
  chips?: React.ReactNode;
  count: number;
  noun: [one: string, many: string];
  sort: { value: string; onChange: (v: string) => void; options: Option[] };
  activeCount: number;
  onClear: () => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const total = `${count} ${count === 1 ? noun[0] : noun[1]}`;
  const clear = activeCount > 0 && (
    <button type="button" onClick={onClear} className="pg-btn pg-btn-line pg-btn-sm w-full">Clear all filters</button>
  );

  return (
    <div className="pg-wrap pg-browse">
      <aside className="pg-filters" aria-label="Filters">
        {filters}
        {clear}
      </aside>

      <div className="min-w-0">
        <div className="pg-toolbar">
          <p className="mr-auto" aria-live="polite">{total}</p>
          {chips}
          <button type="button" onClick={() => setOpen(true)} className="pg-btn pg-btn-line pg-btn-sm lg:hidden">
            <SlidersHorizontal aria-hidden="true" /> Filters{activeCount > 0 && ` (${activeCount})`}
          </button>
          <FilterDropdown label="Sort by" {...sort} />
        </div>
        {children}
      </div>

      <MobileFilterDrawer isOpen={open} onClose={() => setOpen(false)}>
        <div className="pg-filters-mobile">{filters}</div>
        {clear}
        <button type="button" onClick={() => setOpen(false)} className="pg-btn w-full">Show {total}</button>
      </MobileFilterDrawer>
    </div>
  );
}
