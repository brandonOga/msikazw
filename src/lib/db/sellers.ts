import { supabase, isSupabaseConfigured } from '../supabase';
import type { Seller } from '../../app/data/mockData';
import type { SellerApplication } from '../../app/context/StoreContext';
import { changeLocalShop, loadLocalShop } from '../localSeed';

export async function fetchSellers(): Promise<Seller[]> {
  if (!isSupabaseConfigured) return [];

  const { data, error } = await supabase
    .from('sellers')
    .select('*')
    .eq('status', 'approved')
    .order('rating', { ascending: false });

  if (error) { console.error('[sellers] fetchSellers:', error); return []; }
  return (data || []).map(dbRowToSeller);
}

export async function fetchSellerById(id: string): Promise<Seller | null> {
  if (!isSupabaseConfigured) return (await loadLocalShop(id)).shop;

  const { data, error } = await supabase
    .from('sellers')
    .select('*')
    .eq('id', id)
    .single();

  if (error) { console.error('[sellers] fetchSellerById:', error); return null; }
  return dbRowToSeller(data);
}

export async function fetchSellerByUserId(userId: string) {
  if (!isSupabaseConfigured) return null;

  const { data, error } = await supabase
    .from('sellers')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error && error.code !== 'PGRST116') { // PGRST116 = not found
    console.error('[sellers] fetchSellerByUserId:', error);
  }
  return data || null;
}

export async function submitSellerApplication(
  userId: string,
  app: Omit<SellerApplication, 'referenceNumber' | 'submittedAt'>
): Promise<{ referenceNumber: string } | null> {
  if (!isSupabaseConfigured) return null;

  const referenceNumber = `MSK-S${Date.now().toString().slice(-6)}`;

  const { error } = await supabase
    .from('sellers')
    .insert({
      user_id: userId,
      business_name: app.businessName,
      category: app.category,
      description: app.description || null,
      whatsapp: app.whatsapp,
      city: app.city,
      reference_no: referenceNumber,
      logo_url: app.logoUrl ?? null,
      banner_url: app.bannerUrl ?? null,
    });

  if (error) { console.error('[sellers] submitApplication:', error); return null; }

  return { referenceNumber };
}

/** Only the owner and admins can read these. Everything in `sellers` is public once a shop is approved. */
export interface SellerPrivate { payoutPhone: string; bankName: string; bankAccount: string; address: string }

/** Null means they couldn't be loaded, which is not the same as empty. */
export async function fetchSellerPrivate(sellerId: string): Promise<SellerPrivate | null> {
  if (!isSupabaseConfigured) return (await loadLocalShop(sellerId)).private;
  const { data, error } = await supabase.from('seller_private').select('ecocash_phone, bank_name, bank_account, address').eq('seller_id', sellerId).maybeSingle();
  if (error) { console.error('[sellers] fetchSellerPrivate:', error); return null; }
  return { payoutPhone: data?.ecocash_phone || '', bankName: data?.bank_name || '', bankAccount: data?.bank_account || '', address: data?.address || '' };
}

export async function saveSellerPrivate(sellerId: string, p: SellerPrivate): Promise<boolean> {
  if (!isSupabaseConfigured) { changeLocalShop(sellerId, { private: p }); return true; }
  const { error } = await supabase.from('seller_private').upsert({
    seller_id: sellerId, ecocash_phone: p.payoutPhone, bank_name: p.bankName, bank_account: p.bankAccount, address: p.address, updated_at: new Date().toISOString(),
  });
  if (error) console.error('[sellers] saveSellerPrivate:', error);
  return !error;
}

export async function updateSeller(sellerId: string, updates: Partial<Seller>) {
  if (!isSupabaseConfigured) {
    if (!(await loadLocalShop(sellerId)).shop) return null;
    changeLocalShop(sellerId, { shop: updates });
    return (await loadLocalShop(sellerId)).shop;
  }

  const { data, error } = await supabase
    .from('sellers')
    .update({
      business_name: updates.name,
      description: updates.description,
      logo_url: updates.logo,
      banner_url: updates.banner,
      whatsapp: updates.whatsapp,
      location: updates.location,
      category: updates.category,
    })
    .eq('id', sellerId)
    .select()
    .single();

  if (error) { console.error('[sellers] updateSeller:', error); return null; }

  // Keep profiles.location in sync so the admin Users tab shows it
  if (updates.location && data?.user_id) {
    await supabase.from('profiles').update({ location: updates.location }).eq('id', data.user_id);
  }

  return dbRowToSeller(data);
}

// ── Helper ────────────────────────────────────────────────────────────────────

function dbRowToSeller(row: Record<string, unknown>): Seller {
  return {
    id: row.id as string,
    name: (row.business_name as string) || '',
    rating: Number(row.rating) || 0,
    reviewCount: Number(row.review_count) || 0,
    logo: (row.logo_url as string) || '',
    banner: (row.banner_url as string) || '',
    verified: Boolean(row.verified),
    location: (row.location as string) || (row.city as string) || '',
    category: (row.category as string) || '',
    description: (row.description as string) || '',
    whatsapp: (row.whatsapp as string) || '',
    followers: Number(row.followers) || 0,
    joined: new Date(row.created_at as string).toLocaleDateString('en-ZW', { month: 'long', year: 'numeric' }),
    responseTime: (row.response_time as string) || '< 1 hour',
    productCount: 0,
  };
}
