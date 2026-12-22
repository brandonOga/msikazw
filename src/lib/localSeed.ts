import type { Product, Seller } from '../app/data/mockData';
import { withAutoFlags } from './productBadge';

interface LocalSeed {
  products: Product[];
  sellers: Seller[];
}

// Optional sample data for local development. `local/seed.ts` is git-ignored, so
// on any other machine the glob matches nothing and the shop is simply empty.
// Shows only while Supabase is not connected, e.g. under `npm run dev:seed`.
// The DEV check removes this from production builds entirely.
const files = import.meta.env.DEV && import.meta.env.MODE !== 'test'
  ? import.meta.glob<LocalSeed>('/local/seed.ts')
  : {};

// Changes an admin makes to products while Supabase is not set up, kept in this
// browser so the shop and the dashboard agree.
export interface LocalProductChanges {
  removed: string[];
  stock: Record<string, boolean>;
  category: Record<string, string>;
}

const CHANGES_KEY = 'msika_admin_products';

export function readLocalProductChanges(): LocalProductChanges {
  try {
    const saved = JSON.parse(localStorage.getItem(CHANGES_KEY) || '{}');
    return { removed: saved.removed ?? [], stock: saved.stock ?? {}, category: saved.category ?? {} };
  } catch { return { removed: [], stock: {}, category: {} }; }
}

export function writeLocalProductChanges(changes: LocalProductChanges) {
  localStorage.setItem(CHANGES_KEY, JSON.stringify(changes));
}

// Only call this when Supabase is not configured.
export async function loadLocalSeed(): Promise<LocalSeed> {
  const load = files['/local/seed.ts'];
  if (!load) return { products: [], sellers: [] };
  const { products, sellers } = await load();
  const changes = typeof localStorage !== 'undefined' ? readLocalProductChanges() : null;
  const changed = changes
    ? products
        .filter(p => !changes.removed.includes(p.id))
        .map(p => ({ ...p, inStock: changes.stock[p.id] ?? p.inStock, category: changes.category[p.id] ?? p.category }))
    : products;
  return { products: changed.map(withAutoFlags), sellers };
}
