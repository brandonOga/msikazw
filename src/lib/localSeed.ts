import type { Dispute, DisputeStatus, Product, Seller, SellerApplicationData, SellerApplicationStatus } from '../app/data/mockData';
import type { AdminOrder, AdminRecord, AdminUser } from './db/admin';
import type { Enquiry } from './db/enquiries';
import type { SellerOrderItem } from './db/orders';
import type { SellerPrivate } from './db/sellers';
import type { CartItem, Notification, OnboardingStatus, PlacedOrder, PreOrder, QuotationRequest, SellerApplication, UserRole } from '../app/context/StoreContext';
import { withAutoFlags } from './productBadge';

interface LocalSeed {
  products: Product[];
  sellers: Seller[];
  adminApplications?: SellerApplicationData[];
  adminUsers?: AdminUser[];
  adminAdmins?: AdminRecord[];
  adminOrders?: AdminOrder[];
  adminDisputes?: Dispute[];
  adminEnquiries?: Enquiry[];
  accounts?: LocalAccount[];
  sellerPrivate?: Record<string, SellerPrivate>;
  sellerQuotations?: (QuotationRequest & { shopId: string })[];
  notifications?: Partial<Record<UserRole, Notification[]>>;
}

/** A sample person you can sign in as offline, by email (any 6-digit code works), with everything they see. */
export interface LocalAccount {
  id: string; email: string; name: string; role: UserRole; phone: string; location: string;
  address?: string;
  preferredPayment?: string;
  // Buyers
  orders?: PlacedOrder[];
  quotations?: QuotationRequest[];
  preOrders?: PreOrder[];
  wishlist?: string[];
  recentlyViewed?: string[];
  cart?: CartItem[];
  reviews?: Record<string, { user: string; rating: number; comment: string; date: string }[]>;
  // Shop owners and people applying to sell
  shopId?: string;
  onboardingStatus?: OnboardingStatus;
  application?: SellerApplication;
  notifications?: Notification[];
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

// ── Admin dashboard ─────────────────────────────────────────────────────────

export interface LocalAdmin {
  applications: SellerApplicationData[];
  users: AdminUser[];
  admins: AdminRecord[];
  orders: AdminOrder[];
  disputes: Dispute[];
  enquiries: Enquiry[];
}

// What an admin changed in the sample data, kept in this browser so it survives
// a reload, like product changes above
interface LocalAdminChanges {
  applications: Record<string, { status: SellerApplicationStatus; reviewNotes?: string }>;
  disputes: Record<string, { status: DisputeStatus; resolution?: string; resolvedAt?: string }>;
  /** Orders whose money moved when a dispute was settled */
  orders?: Record<string, { status?: string; escrowStatus?: string }>;
  users: Record<string, AdminUser['status']>;
}

const ADMIN_CHANGES_KEY = 'msika_admin_seed_changes';

function readAdminChanges(): LocalAdminChanges {
  try {
    const saved = JSON.parse(localStorage.getItem(ADMIN_CHANGES_KEY) || '{}');
    return { applications: saved.applications ?? {}, disputes: saved.disputes ?? {}, users: saved.users ?? {} };
  } catch { return { applications: {}, disputes: {}, users: {} }; }
}

export function changeLocalAdmin(change: (c: LocalAdminChanges) => void) {
  const c = readAdminChanges();
  change(c);
  localStorage.setItem(ADMIN_CHANGES_KEY, JSON.stringify(c));
}

// Only call this when Supabase is not configured.
export async function loadLocalAdmin(): Promise<LocalAdmin> {
  const load = files['/local/seed.ts'];
  const seed = load ? await load() : null;
  const c = typeof localStorage !== 'undefined' ? readAdminChanges() : { applications: {}, disputes: {}, users: {} };
  return {
    applications: (seed?.adminApplications ?? []).map(a => ({ ...a, ...c.applications[a.id] })),
    users: (seed?.adminUsers ?? []).map(u => ({ ...u, status: c.users[u.id] ?? u.status })),
    admins: seed?.adminAdmins ?? [],
    orders: (seed?.adminOrders ?? []).map(o => ({ ...o, ...c.orders?.[o.id] })),
    disputes: (seed?.adminDisputes ?? []).map(d => ({ ...d, ...c.disputes[d.id] })),
    enquiries: seed?.adminEnquiries ?? [],
  };
}

// ── Signing in as a sample person, and the seller dashboard ────────────────
// Only call these when Supabase is not configured.

async function rawSeed(): Promise<LocalSeed | null> {
  const load = files['/local/seed.ts'];
  return load ? await load() : null;
}

export async function findLocalAccount(email: string): Promise<LocalAccount | null> {
  const e = email.trim().toLowerCase();
  return (await rawSeed())?.accounts?.find(a => a.email.toLowerCase() === e) ?? null;
}

export async function loadLocalNotifications(role: UserRole): Promise<Notification[]> {
  return (await rawSeed())?.notifications?.[role] ?? [];
}

// A shop owner's edits to their own shop, kept in this browser
const SHOP_CHANGES_KEY = 'msika_seller_seed_changes';
type ShopChanges = Record<string, { shop?: Partial<Seller>; private?: SellerPrivate }>;
const readShopChanges = (): ShopChanges => {
  try { return JSON.parse(localStorage.getItem(SHOP_CHANGES_KEY) || '{}'); } catch { return {}; }
};
export function changeLocalShop(id: string, change: { shop?: Partial<Seller>; private?: SellerPrivate }) {
  const all = readShopChanges();
  all[id] = { ...all[id], ...change, shop: { ...all[id]?.shop, ...change.shop } };
  localStorage.setItem(SHOP_CHANGES_KEY, JSON.stringify(all));
}

export async function loadLocalShop(id: string): Promise<{ shop: Seller | null; private: SellerPrivate | null }> {
  const seed = await rawSeed();
  const shop = seed?.sellers.find(s => s.id === id) ?? null;
  const c = readShopChanges()[id];
  return {
    shop: shop && { ...shop, ...c?.shop },
    private: c?.private ?? seed?.sellerPrivate?.[id] ?? null,
  };
}

export async function loadLocalSellerOrders(shopId: string): Promise<SellerOrderItem[]> {
  type SeedOrder = AdminOrder & Partial<Pick<SellerOrderItem, 'productId' | 'productImage' | 'quantity' | 'price' | 'buyerPhone' | 'deliveryMethod' | 'address'>> & { sellerId?: string };
  const orders = ((await rawSeed())?.adminOrders ?? []) as SeedOrder[];
  return orders.filter(o => o.sellerId === shopId).map(o => ({
    id: o.id, orderId: o.id, productId: o.productId ?? '', productName: (o as { product?: string }).product ?? '',
    productImage: o.productImage ?? '', buyerName: o.buyer, buyerPhone: o.buyerPhone ?? '',
    quantity: o.quantity ?? 1, price: o.price ?? o.amount, deliveryMethod: o.deliveryMethod ?? 'Msika Delivery',
    escrowStatus: o.escrowStatus as SellerOrderItem['escrowStatus'], date: o.createdAt, address: o.address,
  }));
}

export async function loadLocalQuotations(shopId: string): Promise<QuotationRequest[]> {
  return ((await rawSeed())?.sellerQuotations ?? []).filter(q => q.shopId === shopId);
}
