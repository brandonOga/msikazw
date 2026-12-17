import type { Product, Seller } from '../app/data/mockData';
import { withAutoFlags } from './productBadge';

interface LocalSeed {
  products: Product[];
  sellers: Seller[];
}

// Optional sample data for local development. `local/seed.ts` is git-ignored, so
// on any other machine the glob matches nothing and the shop is simply empty.
// The DEV check removes this from production builds entirely.
const files = import.meta.env.DEV && import.meta.env.MODE !== 'test'
  ? import.meta.glob<LocalSeed>('/local/seed.ts')
  : {};

// Only call this when Supabase is not configured.
export async function loadLocalSeed(): Promise<LocalSeed> {
  const load = files['/local/seed.ts'];
  if (!load) return { products: [], sellers: [] };
  const { products, sellers } = await load();
  return { products: products.map(withAutoFlags), sellers };
}
