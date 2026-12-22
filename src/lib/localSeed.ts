import type { Dispute, DisputeStatus, Product, Seller, SellerApplicationData, SellerApplicationStatus } from '../app/data/mockData';
import type { AdminOrder, AdminRecord, AdminUser } from './db/admin';
import type { Enquiry } from './db/enquiries';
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
    orders: seed?.adminOrders ?? [],
    disputes: (seed?.adminDisputes ?? []).map(d => ({ ...d, ...c.disputes[d.id] })),
    enquiries: seed?.adminEnquiries ?? [],
  };
}
