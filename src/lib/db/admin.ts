import { supabase, isSupabaseConfigured } from '../supabase';
import { notify } from '../api';
import type { SellerApplicationData, SellerApplicationStatus, Dispute, DisputeStatus } from '../../app/data/mockData';
import { changeLocalAdmin, loadLocalAdmin, loadLocalSeed } from '../localSeed';

// Without Supabase, everything here comes from the sample data in local/seed.ts
// (see localSeed.ts). On any other machine that file is missing and lists are empty.

// ── Seller Applications ───────────────────────────────────────────────────────

export async function fetchSellerApplications(): Promise<SellerApplicationData[]> {
  if (!isSupabaseConfigured) return (await loadLocalAdmin()).applications;

  const { data, error } = await supabase
    .from('sellers')
    .select('id, user_id, business_name, business_type, category, description, whatsapp, city, location, status, reference_no, review_notes, logo_url, created_at, profiles(name, email, phone, created_at)')
    // Exclude the system/seed user used to populate demo products
    .neq('user_id', '00000000-0000-0000-0000-000000000000')
    .order('created_at', { ascending: false });

  if (error) { console.error('[admin] fetchSellerApplications:', error); return []; }

  // On its own, so the list still loads if this doesn't
  const { data: extra, error: extraError } = await supabase.from('seller_private').select('seller_id, address, ecocash_phone, bank_name, bank_account');
  if (extraError) console.error('[admin] seller_private:', extraError);
  const privateOf = new Map((extra || []).map(p => [p.seller_id as string, p]));

  type Owner = { name: string; email: string; phone: string | null; created_at: string } | null;
  return (data || []).map(row => {
    const owner = row.profiles as unknown as Owner;
    const priv = privateOf.get(row.id);
    return {
    id:           row.id as string,
    sellerName:   owner?.name || (row.business_name as string),
    businessName: row.business_name as string,
    email:        owner?.email || '',
    phone:        owner?.phone || (row.whatsapp as string) || '',
    whatsapp:     (row.whatsapp as string) || '',
    city:         (row.location as string) || (row.city as string) || '',
    address:      privateOf.get(row.id)?.address || '',
    category:     (row.category as string) || '',
    description:  (row.description as string) || '',
    status:       (row.status as SellerApplicationStatus) || 'pending',
    submittedAt:  new Date(row.created_at as string).toLocaleDateString('en-ZW', { day: 'numeric', month: 'short', year: 'numeric' }),
    submittedIso: row.created_at as string,
    documents:    [],
    reviewNotes:  (row.review_notes as string) || undefined,
    logo:         (row.logo_url as string) || '',
    referenceNo:  (row.reference_no as string) || undefined,
    businessType: (row.business_type as string) || undefined,
    userId:       row.user_id as string,
    ownerPhone:   owner?.phone || undefined,
    ownerJoinedIso: owner?.created_at,
    payoutPhone:  (priv?.ecocash_phone as string) || undefined,
    bankName:     (priv?.bank_name as string) || undefined,
    bankAccountEnd: priv?.bank_account ? String(priv.bank_account).slice(-4) : undefined,
    };
  });
}

export async function updateSellerApplicationStatus(
  id: string,
  status: SellerApplicationStatus,
  reviewNotes?: string,
) {
  if (!isSupabaseConfigured) {
    changeLocalAdmin(c => { c.applications[id] = { status, ...(reviewNotes && { reviewNotes }) }; });
    return;
  }

  // The actual status change (and, on approval, the role bump) happens
  // directly against Supabase under RLS - this must not depend on the
  // /api/admin/* serverless endpoints being reachable (they aren't under
  // plain `vite` dev without `vercel dev`, and shouldn't gate the core
  // action even when they are reachable).
  const update: Record<string, unknown> = { status };
  if (reviewNotes) update.review_notes = reviewNotes;
  if (status === 'approved') update.approved_at = new Date().toISOString();
  const { data: seller, error } = await supabase.from('sellers').update(update).eq('id', id).select('user_id').single();
  if (error) { console.error('[admin] updateSellerApplicationStatus:', error); return; }

  if (status === 'approved' && seller?.user_id) {
    const { error: roleError } = await supabase.from('profiles').update({ role: 'seller' }).eq('id', seller.user_id).eq('role', 'buyer');
    if (roleError) console.error('[admin] failed to grant seller role:', roleError);
  }

  // Notify the seller by email - needs the service role to resolve their
  // auth email, so this goes through the serverless endpoint. Best-effort:
  // the status change above has already succeeded regardless of this.
  if (status === 'approved' || status === 'rejected') {
    const endpoint = status === 'approved' ? '/api/admin/approve-seller' : '/api/admin/reject-seller';
    const body = status === 'approved' ? { sellerId: id, reviewNotes } : { sellerId: id, reason: reviewNotes };
    notify(endpoint, body);
  }
}

// ── Platform-wide stats ───────────────────────────────────────────────────────

export interface PlatformStats {
  totalOrders: number;
  totalRevenue: number;
  activeListings: number;
  approvedSellers: number;
}

export async function fetchPlatformStats(): Promise<PlatformStats> {
  if (!isSupabaseConfigured) {
    const [{ orders, applications }, { products }] = await Promise.all([loadLocalAdmin(), loadLocalSeed()]);
    return {
      totalOrders: orders.length,
      totalRevenue: orders.reduce((sum, o) => sum + o.amount, 0),
      activeListings: products.filter(p => p.inStock).length,
      approvedSellers: applications.filter(a => a.status === 'approved').length,
    };
  }

  const [ordersRes, productsRes, sellersRes] = await Promise.all([
    supabase.from('orders').select('total', { count: 'exact' }),
    supabase.from('products').select('id', { count: 'exact' }).eq('in_stock', true),
    supabase.from('sellers').select('id', { count: 'exact' }).eq('status', 'approved'),
  ]);

  const totalRevenue = ((ordersRes.data || []) as { total: number }[])
    .reduce((sum, r) => sum + Number(r.total), 0);

  return {
    totalOrders: ordersRes.count ?? 0,
    totalRevenue,
    activeListings: productsRes.count ?? 0,
    approvedSellers: sellersRes.count ?? 0,
  };
}

// ── Disputes ─────────────────────────────────────────────────────────────────

export async function fetchDisputes(): Promise<Dispute[]> {
  if (!isSupabaseConfigured) return (await loadLocalAdmin()).disputes;

  const { data, error } = await supabase
    .from('disputes')
    .select('*, profiles(name), orders(total, order_items(seller_name))')
    .order('created_at', { ascending: false });

  if (error) { console.error('[admin] fetchDisputes:', error); return []; }

  const day = (iso: string) => new Date(iso).toLocaleDateString('en-ZW', { day: 'numeric', month: 'short', year: 'numeric' });
  return (data || []).map(row => {
    const order = row.orders as { total: number; order_items?: { seller_name: string | null }[] } | null;
    // Disputes settled before the buyer/seller split were saved as plain "resolved"
    const status = row.status === 'resolved' ? 'closed' : (row.status as DisputeStatus) || 'open';
    return {
      id:          row.id as string,
      orderId:     row.order_id as string,
      buyerName:   (row.profiles as { name: string } | null)?.name || 'Unknown',
      sellerName:  order?.order_items?.find(i => i.seller_name)?.seller_name || 'Unknown',
      reason:      row.reason as Dispute['reason'],
      description: (row.description as string) || '',
      status,
      resolution:  (row.resolution as string) || undefined,
      resolvedAt:  row.resolved_at ? day(row.resolved_at as string) : undefined,
      createdAt:   day(row.created_at as string),
      createdIso:  row.created_at as string,
      amount:      Number(order?.total) || 0,
    };
  });
}

/** What settling a dispute does to its order: the seller is paid, or the order is cancelled for a refund. */
export function orderAfterDispute(status: DisputeStatus): { status?: string; escrowStatus?: string } | null {
  if (status === 'resolved_seller') return { escrowStatus: 'released' };
  if (status === 'resolved_buyer') return { status: 'cancelled' };
  return null;
}

/** Saves a dispute's status and decision, and moves its order's money. Returns an error message, or null. */
export async function updateDisputeStatus(
  id: string,
  status: DisputeStatus,
  resolution?: string,
  orderId?: string,
): Promise<string | null> {
  const done = ['resolved_buyer', 'resolved_seller', 'closed'].includes(status);
  const order = orderAfterDispute(status);

  if (!isSupabaseConfigured) {
    changeLocalAdmin(c => {
      c.disputes[id] = {
        status, ...(resolution && { resolution }),
        ...(done && { resolvedAt: new Date().toLocaleDateString('en-ZW', { day: 'numeric', month: 'short', year: 'numeric' }) }),
      };
      if (order && orderId) c.orders = { ...c.orders, [orderId]: { ...c.orders?.[orderId], ...order } };
    });
    return null;
  }

  const update: Record<string, unknown> = { status, resolved_at: done ? new Date().toISOString() : null };
  if (resolution) update.resolution = resolution;

  // .select() so a change the database quietly refused (no permission) shows up as an error
  const { data, error } = await supabase.from('disputes').update(update).eq('id', id).select('id');
  if (error) {
    console.error('[admin] updateDisputeStatus:', error);
    return error.code === '23514'
      ? 'The database doesn\'t accept this status yet. Run the "settling disputes" migration in supabase/schema.sql.'
      : error.message;
  }
  if (!data?.length) return 'You don\'t have permission to change this dispute.';

  if (order && orderId) {
    const { error: orderError } = await supabase.from('orders')
      .update({ ...(order.status && { status: order.status }), ...(order.escrowStatus && { escrow_status: order.escrowStatus }) })
      .eq('id', orderId);
    if (orderError) {
      console.error('[admin] updateDisputeStatus order:', orderError);
      return `The dispute is settled, but the order wasn't updated: ${orderError.message}`;
    }
  }
  return null;
}

// ── Users ─────────────────────────────────────────────────────────────────────

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'buyer' | 'seller' | 'admin';
  city: string;
  createdAt: string;
  createdIso: string;
  status: 'active' | 'suspended';
}

export async function fetchUsers(): Promise<AdminUser[]> {
  if (!isSupabaseConfigured) return (await loadLocalAdmin()).users;

  const { data, error } = await supabase
    .from('profiles')
    .select('id, name, role, email, location, created_at')
    .neq('id', '00000000-0000-0000-0000-000000000000')
    .order('created_at', { ascending: false });

  if (error) { console.error('[admin] fetchUsers:', error); return []; }

  return (data || []).map(row => ({
    id:        row.id as string,
    name:      (row.name as string) || 'Unknown',
    email:     (row.email as string) || '',
    role:      (row.role as AdminUser['role']) || 'buyer',
    city:      (row.location as string) || '',
    createdAt: new Date(row.created_at as string).toLocaleDateString('en-ZW', { day: 'numeric', month: 'short', year: 'numeric' }),
    createdIso: row.created_at as string,
    status:    'active',
  }));
}

export async function updateUserStatus(id: string, status: 'active' | 'suspended') {
  if (!isSupabaseConfigured) { changeLocalAdmin(c => { c.users[id] = status; }); return; }
  const { error } = await supabase.from('profiles').update({ status }).eq('id', id);
  if (error) console.error('[admin] updateUserStatus:', error);
}

// ── Admins ────────────────────────────────────────────────────────────────────

export interface AdminRecord {
  id: string;
  name: string;
  email: string;
  role: string;
}

export async function fetchAdmins(): Promise<AdminRecord[]> {
  if (!isSupabaseConfigured) return (await loadLocalAdmin()).admins;

  const { data, error } = await supabase
    .from('profiles')
    .select('id, name, email, created_at')
    .eq('role', 'admin')
    .order('created_at', { ascending: true });

  if (error) { console.error('[admin] fetchAdmins:', error); return []; }

  return (data || []).map(row => ({
    id:    row.id as string,
    name:  (row.name as string) || 'Admin',
    email: (row.email as string) || '',
    role:  'Super Admin',
  }));
}

export async function addAdmin(email: string, name: string, password: string, adminRole: string): Promise<string | null> {
  if (!isSupabaseConfigured) return 'Supabase not configured';

  const { data: { session } } = await supabase.auth.getSession();
  const res = await supabase.functions.invoke('add-admin', {
    body: { email: email.toLowerCase(), name, password, adminRole },
    headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
  });

  if (res.error) return res.error.message ?? 'Failed to create admin account.';
  if (res.data?.error) return res.data.error;
  return null;
}

export async function removeAdmin(id: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase.from('profiles').update({ role: 'buyer' }).eq('id', id);
}

// ── Orders ────────────────────────────────────────────────────────────────────

export interface AdminOrder {
  id: string;
  buyer: string;
  seller: string;
  amount: number;
  status: string;
  escrowStatus: string;
  createdAt: string;
  /** When the order was placed */
  createdIso: string;
  // What was bought, and where it goes (shown in the order's details)
  sellerId?: string;
  product?: string;
  productId?: string;
  productImage?: string;
  quantity?: number;
  price?: number;
  /** More than one product in the order */
  itemCount?: number;
  buyerPhone?: string;
  deliveryMethod?: string;
  paymentMethod?: string;
  address?: string;
}

export async function fetchOrders(): Promise<AdminOrder[]> {
  if (!isSupabaseConfigured) return (await loadLocalAdmin()).orders;

  const { data, error } = await supabase
    .from('orders')
    .select('id, total, status, escrow_status, date, updated_at, delivery_method, payment_method, phone, address, profiles(name), order_items(product_id, product_name, product_image, seller_name, price, quantity)')
    .order('updated_at', { ascending: false })
    .limit(100);

  if (error) { console.error('[admin] fetchOrders:', error); return []; }

  type Item = { product_id: string | null; product_name: string; product_image: string | null; seller_name: string | null; price: number; quantity: number };
  return (data || []).map(row => {
    const items = (row.order_items as unknown as Item[] | null) ?? [];
    const first = items[0];
    return {
    id:           String(row.id),
    buyer:        (row.profiles as unknown as { name: string } | null)?.name || 'Unknown',
    seller:       first?.seller_name || 'Unknown',
    product:      first?.product_name,
    productId:    first?.product_id ?? undefined,
    productImage: first?.product_image ?? undefined,
    quantity:     first?.quantity,
    price:        first ? Number(first.price) : undefined,
    itemCount:    items.length,
    buyerPhone:   (row.phone as string) || undefined,
    deliveryMethod: (row.delivery_method as string) || undefined,
    paymentMethod:  (row.payment_method as string) || undefined,
    address:      (row.address as string) || undefined,
    amount:       Number(row.total) || 0,
    status:       (row.status as string) || 'pending',
    escrowStatus: (row.escrow_status as string) || 'funds_held',
    createdAt:    new Date(row.updated_at as string).toLocaleDateString('en-ZW', { day: 'numeric', month: 'short', year: 'numeric' }),
    createdIso:   (row.date as string) || (row.updated_at as string),
    };
  });
}

// ── GMV chart (last 7 days) ───────────────────────────────────────────────────

export interface DayRevenue { label: string; value: number }

export async function fetchWeeklyGMV(): Promise<DayRevenue[]> {
  if (!isSupabaseConfigured) {
    const { orders } = await loadLocalAdmin();
    return Array.from({ length: 7 }, (_, k) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - k));
      const dateStr = d.toISOString().slice(0, 10);
      const value = orders.filter(o => o.createdIso.slice(0, 10) === dateStr).reduce((s, o) => s + o.amount, 0);
      return { label: d.toLocaleDateString('en', { weekday: 'short' }), value };
    });
  }

  const now = new Date();
  const since = new Date(now);
  since.setDate(since.getDate() - 6);
  since.setHours(0, 0, 0, 0);

  const { data, error } = await supabase
    .from('orders')
    .select('total, updated_at')
    .gte('updated_at', since.toISOString());

  if (error) { console.error('[admin] fetchWeeklyGMV:', error); return []; }

  const days: DayRevenue[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    const value = ((data || []) as { total: number; updated_at: string }[])
      .filter(r => r.updated_at.slice(0, 10) === dateStr)
      .reduce((s, r) => s + Number(r.total), 0);
    days.push({ label: d.toLocaleDateString('en', { weekday: 'short' }), value });
  }
  return days;
}
