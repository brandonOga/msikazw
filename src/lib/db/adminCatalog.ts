import { supabase, isSupabaseConfigured } from '../supabase';
import { loadLocalSeed, readLocalProductChanges, writeLocalProductChanges } from '../localSeed';
import { dbRowToProduct } from '../hooks/useProducts';
import type { Product } from '../../app/data/mockData';

// Admin actions on any seller's products. Without Supabase they are kept in this
// browser (see localSeed.ts) so the shop reflects them too.

/** Every product, sold out ones included, newest first. */
export async function fetchAllProducts(): Promise<Product[]> {
  if (!isSupabaseConfigured) return (await loadLocalSeed()).products;
  const { data, error } = await supabase
    .from('products')
    .select('*, sellers(business_name)')
    .order('created_at', { ascending: false })
    .limit(2000);
  if (error) { console.error('[admin] fetchAllProducts:', error.message); return []; }
  return (data || []).map(dbRowToProduct);
}

export async function setProductInStock(id: string, inStock: boolean): Promise<string | null> {
  if (!isSupabaseConfigured) {
    const c = readLocalProductChanges();
    writeLocalProductChanges({ ...c, stock: { ...c.stock, [id]: inStock } });
    return null;
  }
  const { error } = await supabase.from('products').update({ in_stock: inStock }).eq('id', id);
  return error ? error.message : null;
}

export async function removeProduct(id: string): Promise<string | null> {
  if (!isSupabaseConfigured) {
    const c = readLocalProductChanges();
    writeLocalProductChanges({ ...c, removed: [...c.removed, id] });
    return null;
  }
  const { error } = await supabase.from('products').delete().eq('id', id);
  return error ? error.message : null;
}

/** Moves every product in one category to another, e.g. when a category is renamed or removed. */
export async function moveCategoryProducts(from: string, to: string): Promise<string | null> {
  if (from === to) return null;
  if (!isSupabaseConfigured) {
    const c = readLocalProductChanges();
    const ids = (await loadLocalSeed()).products.filter(p => p.category === from).map(p => p.id);
    const category = { ...c.category };
    ids.forEach(id => { category[id] = to; });
    writeLocalProductChanges({ ...c, category });
    return null;
  }
  const { error } = await supabase.from('products').update({ category: to }).eq('category', from);
  return error ? error.message : null;
}
