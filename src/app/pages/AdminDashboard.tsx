import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router';
import {
  LayoutDashboard, Store, Users, ShoppingBag, AlertTriangle,
  CreditCard, Settings, Shield, Loader2,
  CheckCircle, XCircle, Eye, ArrowLeft, X,
  Mail, Phone, MapPin, MessageCircle, FileText,
  Package, TrendingUp, UserPlus, Bell, Trash2, ChevronRight,
  LayoutGrid, Inbox, Info, ExternalLink, Plus, CheckCircle2,
} from 'lucide-react';
import { Link } from 'react-router';
import { SearchField } from '../components/page';
import { useStore } from '../context/StoreContext';
import { ADMIN_HEADER_H } from '../AdminLayout';
import {
  SellerApplicationData, SellerApplicationStatus,
  Dispute, DisputeStatus,
} from '../data/mockData';
import * as adminDb from '../../lib/db/admin';
import type { PlatformStats, AdminUser, AdminRecord, AdminOrder, DayRevenue } from '../../lib/db/admin';
import { isSupabaseConfigured } from '../../lib/supabase';
import { fetchEnquiries, type Enquiry } from '../../lib/db/enquiries';
import { AdminProducts } from './admin/AdminProducts';
import { AdminCategories } from './admin/AdminCategories';
import { AdminEnquiries } from './admin/AdminEnquiries';
import { SectionHead } from './admin/ui';
import { saveSiteSettings, useSiteSettings } from '../../lib/siteSettings';
import * as authDb from '../../lib/db/auth';
import { toast } from 'sonner';
import '../../styles/admin.css';

type AdminView = 'overview' | 'stores' | 'products' | 'categories' | 'users' | 'enquiries' | 'orders' | 'disputes' | 'payouts' | 'settings' | 'notifications';
type StoreFilter = 'all' | 'pending' | 'approved' | 'suspended';
type UserFilter = 'all' | 'buyer' | 'seller' | 'admin';
type OrderFilter = 'all' | 'held' | 'released' | 'disputed';

const REASON_LABELS: Record<string, string> = {
  not_received: 'Item Not Received',
  wrong_item: 'Wrong Item Sent',
  damaged: 'Item Damaged',
  not_as_described: 'Not as Described',
  other: 'Other',
};

type NavItem = { id: AdminView; Icon: React.ElementType; label: string };

// The menu, grouped by what the admin is looking after
const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  { title: '', items: [
    { id: 'overview',      Icon: LayoutDashboard, label: 'Overview' },
  ] },
  { title: 'Marketplace', items: [
    { id: 'stores',        Icon: Store,           label: 'Sellers' },
    { id: 'products',      Icon: Package,         label: 'Products' },
    { id: 'categories',    Icon: LayoutGrid,      label: 'Categories' },
  ] },
  { title: 'Sales', items: [
    { id: 'orders',        Icon: ShoppingBag,     label: 'Orders' },
    { id: 'disputes',      Icon: AlertTriangle,   label: 'Disputes' },
    { id: 'payouts',       Icon: CreditCard,      label: 'Payouts' },
  ] },
  { title: 'People', items: [
    { id: 'enquiries',     Icon: Inbox,           label: 'Enquiries' },
    { id: 'users',         Icon: Users,           label: 'Users' },
  ] },
  { title: 'You', items: [
    { id: 'notifications', Icon: Bell,            label: 'Notifications' },
    { id: 'settings',      Icon: Settings,        label: 'Settings' },
  ] },
];
const NAV: NavItem[] = NAV_GROUPS.flatMap(g => g.items);

function appStatusCls(s: SellerApplicationStatus) {
  switch (s) {
    case 'pending':   return 'text-brand-yellow bg-brand-yellow/15';
    case 'approved':  return 'text-brand-green bg-brand-green/10';
    case 'rejected':  return 'text-brand-red bg-brand-red/10';
    case 'suspended': return 'text-gray-600 bg-gray-100';
  }
}

function disputeCls(s: DisputeStatus) {
  switch (s) {
    case 'open':            return 'text-brand-red bg-brand-red/10';
    case 'under_review':    return 'text-brand-yellow bg-brand-yellow/15';
    case 'resolved_buyer':
    case 'resolved_seller': return 'text-brand-green bg-brand-green/10';
    case 'closed':          return 'text-gray-600 bg-gray-100';
  }
}

function orderStatusCls(s: string) {
  if (s === 'delivered') return 'text-brand-green bg-brand-green/10';
  if (s === 'cancelled') return 'text-brand-red bg-brand-red/10';
  if (s === 'confirmed') return 'text-brand-yellow bg-brand-yellow/15';
  return 'text-gray-600 bg-gray-100';
}

function userRoleCls(r: string) {
  if (r === 'seller') return 'text-brand-yellow bg-brand-yellow/15';
  if (r === 'admin')  return 'text-brand-green bg-brand-green/10';
  return 'text-gray-600 bg-gray-100';
}

const EmptyState = ({ icon: Icon, title, sub }: { icon: React.ElementType; title: string; sub: string }) => (
  <div className="py-16 flex flex-col items-center text-center">
    <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center mb-4">
      <Icon className="w-6 h-6 text-gray-500" />
    </div>
    <p className="text-gray-700 text-sm mb-1" style={{ fontWeight: 700 }}>{title}</p>
    <p className="text-gray-600 text-xs max-w-xs">{sub}</p>
  </div>
);

const Toggle = ({ val, set }: { val: boolean; set: (v: boolean) => void }) => (
  <button
    onClick={() => set(!val)}
    className="relative inline-flex items-center w-10 h-5 rounded-full transition-colors border-none cursor-pointer flex-shrink-0"
    style={{ background: val ? 'var(--color-brand-green)' : 'var(--color-gray-300)' }}
  >
    <span
      className="inline-block w-4 h-4 bg-white rounded-full shadow transition-transform"
      style={{ transform: val ? 'translateX(22px)' : 'translateX(2px)' }}
    />
  </button>
);

export const AdminDashboard = () => {
  const { user, authLoading, notifications, unreadCount, markAllRead, markNotificationRead, addNotification } = useStore();
  const [searchParams] = useSearchParams();

  const [applications, setApplications] = useState<SellerApplicationData[]>([]);
  const [disputes,     setDisputes]     = useState<Dispute[]>([]);
  const [platformStats, setPlatformStats] = useState<PlatformStats | null>(null);
  const [users,        setUsers]        = useState<AdminUser[]>([]);
  const [admins,       setAdmins]       = useState<AdminRecord[]>([]);
  const [orders,       setOrders]       = useState<AdminOrder[]>([]);
  const [chartData,    setChartData]    = useState<DayRevenue[]>([]);
  const [enquiries,    setEnquiries]    = useState<Enquiry[]>([]);
  const [loading,      setLoading]      = useState(true);

  const initialView: AdminView = NAV.some(n => n.id === searchParams.get('tab'))
    ? (searchParams.get('tab') as AdminView)
    : 'overview';
  const initialStoreFilter: StoreFilter = (['all', 'pending', 'approved', 'suspended'] as string[]).includes(searchParams.get('filter') || '')
    ? (searchParams.get('filter') as StoreFilter)
    : 'all';

  const [view,        setView]        = useState<AdminView>(initialView);
  const [notifFilter, setNotifFilter] = useState<'all' | 'order' | 'system' | 'promo' | 'unread'>('all');
  const [storeFilter, setStoreFilter] = useState<StoreFilter>(initialStoreFilter);
  const [storeSearch, setStoreSearch] = useState('');
  const [selectedApp, setSelectedApp] = useState<SellerApplicationData | null>(null);

  // React to ?tab=/&filter= changes even when this page is already mounted
  // (e.g. clicking a notification in the header bell while already on the
  // dashboard doesn't remount the route, so a state initializer alone misses it).
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && NAV.some(n => n.id === tabParam)) setView(tabParam as AdminView);
    const filterParam = searchParams.get('filter');
    if (filterParam && (['all', 'pending', 'approved', 'suspended'] as string[]).includes(filterParam)) {
      setStoreFilter(filterParam as StoreFilter);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()]);
  const [userFilter,  setUserFilter]  = useState<UserFilter>('all');
  const [userSearch,  setUserSearch]  = useState('');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const [selectedDispute,   setSelectedDispute]   = useState<Dispute | null>(null);
  const [disputeResolution, setDisputeResolution] = useState('');

  // Settings: a draft of the saved values, so nothing changes until Save
  const savedSettings = useSiteSettings();
  const [maintenance,     setMaintenance]     = useState(savedSettings.maintenance);
  const [autoApprove,     setAutoApprove]     = useState(savedSettings.autoApproveSellers);
  const [autoReleaseDays, setAutoReleaseDays] = useState(String(savedSettings.autoReleaseDays));
  const [commissionPct,   setCommissionPct]   = useState(String(savedSettings.platformFeePct));
  const [settingsError,   setSettingsError]   = useState('');
  const [settingsBusy,    setSettingsBusy]    = useState(false);
  useEffect(() => {
    setMaintenance(savedSettings.maintenance);
    setAutoApprove(savedSettings.autoApproveSellers);
    setAutoReleaseDays(String(savedSettings.autoReleaseDays));
    setCommissionPct(String(savedSettings.platformFeePct));
  }, [savedSettings]);
  useEffect(() => { setSettingsError(''); }, [maintenance, autoApprove, autoReleaseDays, commissionPct]);
  const settingsChanged = maintenance !== savedSettings.maintenance
    || autoApprove !== savedSettings.autoApproveSellers
    || autoReleaseDays !== String(savedSettings.autoReleaseDays)
    || commissionPct !== String(savedSettings.platformFeePct);
  const [pwBusy,          setPwBusy]          = useState(false);
  const [pwCurrent,       setPwCurrent]       = useState('');
  const [pwNew,           setPwNew]           = useState('');
  const [pwConfirm,       setPwConfirm]       = useState('');
  const [pwError,         setPwError]         = useState('');
  const [pwSuccess,       setPwSuccess]       = useState(false);

  // Add Admin modal
  const [addAdminOpen,     setAddAdminOpen]     = useState(false);
  const [addAdminName,     setAddAdminName]      = useState('');
  const [addAdminEmail,    setAddAdminEmail]     = useState('');
  const [addAdminRole,     setAddAdminRole]      = useState('Super Admin');
  const [addAdminPassword, setAddAdminPassword]  = useState('');
  const [addAdminError,    setAddAdminError]     = useState('');
  const [addAdminBusy,     setAddAdminBusy]      = useState(false);

  const loadAll = useCallback(async () => {
    setEnquiries(await fetchEnquiries());
    if (!isSupabaseConfigured) { setLoading(false); return; }
    setLoading(true);
    const results = await Promise.allSettled([
      adminDb.fetchSellerApplications(),
      adminDb.fetchDisputes(),
      adminDb.fetchPlatformStats(),
      adminDb.fetchUsers(),
      adminDb.fetchAdmins(),
      adminDb.fetchOrders(),
      adminDb.fetchWeeklyGMV(),
    ]);
    function val<T>(r: PromiseSettledResult<T>, fallback: T): T {
      if (r.status === 'fulfilled') return r.value;
      console.error('[admin] loadAll:', r.reason);
      return fallback;
    }
    setApplications(val(results[0], []));
    setDisputes(val(results[1], []));
    setPlatformStats(val(results[2], null));
    setUsers(val(results[3], []));
    setAdmins(val(results[4], []));
    setOrders(val(results[5], []));
    setChartData(val(results[6], []));
    setLoading(false);
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const updateApplicationStatus = async (id: string, status: SellerApplicationStatus, notes?: string) => {
    setApplications(prev => prev.map(a => a.id === id ? { ...a, status, reviewNotes: notes || a.reviewNotes } : a));
    setSelectedApp(null);
    await adminDb.updateSellerApplicationStatus(id, status, notes);
  };

  const updateDisputeStatus = async (id: string, status: DisputeStatus, resolution?: string) => {
    setDisputes(prev => prev.map(d => d.id === id ? {
      ...d, status, resolution: resolution || d.resolution,
      resolvedAt: ['resolved_buyer', 'resolved_seller', 'closed'].includes(status)
        ? new Date().toLocaleDateString('en-ZW', { day: 'numeric', month: 'short', year: 'numeric' }) : d.resolvedAt,
    } : d));
    setSelectedDispute(null);
    setDisputeResolution('');
    await adminDb.updateDisputeStatus(id, status, resolution);
  };

  const handleAddAdmin = async () => {
    if (!addAdminName.trim()) { setAddAdminError('Enter a full name.'); return; }
    if (!addAdminEmail.trim()) { setAddAdminError('Enter an email address.'); return; }
    if (addAdminPassword.length < 8) { setAddAdminError('Password must be at least 8 characters.'); return; }
    setAddAdminBusy(true);
    setAddAdminError('');
    const err = await adminDb.addAdmin(addAdminEmail.trim(), addAdminName.trim(), addAdminPassword, addAdminRole);
    setAddAdminBusy(false);
    if (err) { setAddAdminError(err); return; }
    setAddAdminOpen(false);
    setAddAdminName(''); setAddAdminEmail(''); setAddAdminPassword(''); setAddAdminRole('Super Admin');
    const fresh = await adminDb.fetchAdmins();
    setAdmins(fresh);
  };

  const handleRemoveAdmin = async (id: string) => {
    if (id === user?.id) return; // can't remove yourself
    await adminDb.removeAdmin(id);
    setAdmins(prev => prev.filter(a => a.id !== id));
  };

  const handleSavePassword = async () => {
    setPwSuccess(false);
    if (!pwCurrent) { setPwError('Enter your current password.'); return; }
    if (pwNew.length < 8) { setPwError('New password must be at least 8 characters.'); return; }
    if (pwNew !== pwConfirm) { setPwError('Passwords do not match.'); return; }
    setPwError('');
    setPwBusy(true);
    const err = await authDb.changePassword(pwCurrent, pwNew);
    setPwBusy(false);
    if (err) { setPwError(err); return; }
    setPwCurrent(''); setPwNew(''); setPwConfirm('');
    setPwSuccess(true);
  };

  const handleSaveSettings = async () => {
    const days = Number(autoReleaseDays);
    const fee = Number(commissionPct);
    if (!Number.isInteger(days) || days < 1 || days > 60) { setSettingsError('Auto-release must be a whole number of days, from 1 to 60.'); return; }
    if (!Number.isFinite(fee) || fee < 0 || fee > 20) { setSettingsError('The platform fee must be between 0 and 20%.'); return; }
    setSettingsError('');
    setSettingsBusy(true);
    const err = await saveSiteSettings({ maintenance, autoApproveSellers: autoApprove, autoReleaseDays: days, platformFeePct: fee });
    setSettingsBusy(false);
    if (err) { setSettingsError(`Not saved: ${err}`); return; }
    toast.success('Settings saved', { description: maintenance ? 'Maintenance mode is on: shoppers see a "back soon" page.' : undefined });
  };

  const pendingCount     = applications.filter(a => a.status === 'pending').length;
  const approvedCount    = applications.filter(a => a.status === 'approved').length;
  const suspendedCount   = applications.filter(a => a.status === 'suspended').length;
  const openDisputeCount = disputes.filter(d => d.status === 'open' || d.status === 'under_review').length;
  const newEnquiryCount  = enquiries.filter(e => e.status === 'new').length;
  const waiting: Partial<Record<AdminView, number>> = {
    stores: pendingCount, disputes: openDisputeCount, enquiries: newEnquiryCount, notifications: unreadCount,
  };

  const filteredStores = applications.filter(a => {
    const matchFilter = storeFilter === 'all' || a.status === storeFilter;
    const matchSearch = !storeSearch ||
      a.sellerName.toLowerCase().includes(storeSearch.toLowerCase()) ||
      a.businessName.toLowerCase().includes(storeSearch.toLowerCase());
    return matchFilter && matchSearch;
  });

  const filteredUsers = users.filter(u => {
    const matchFilter = userFilter === 'all' || u.role === userFilter;
    const matchSearch = !userSearch ||
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase());
    return matchFilter && matchSearch;
  });

  const filteredOrders = orders.filter(o => {
    if (orderFilter === 'held')     return o.escrowStatus === 'funds_held' || o.escrowStatus === 'payment_confirmed';
    if (orderFilter === 'released') return o.escrowStatus === 'released';
    if (orderFilter === 'disputed') return o.escrowStatus === 'disputed';
    return true;
  });

  const gmvTotal = platformStats?.totalRevenue ?? 0;
  const chartMax = Math.max(...chartData.map(d => d.value), 1);

  // ── Auth guards ──
  if (authLoading || loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader2 className="w-8 h-8 animate-spin text-brand-green" />
    </div>
  );
  if (!user || user.role !== 'admin') return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center mb-4">
        <Shield className="w-8 h-8 text-red-400" />
      </div>
      <h2 className="pg-h2 mb-2">Access Denied</h2>
      <p className="text-sm text-gray-600 max-w-xs">You need an admin account to view this page.</p>
    </div>
  );

  const navTo = (id: AdminView) => { setView(id); setSelectedApp(null); setSelectedDispute(null); };

  const filterTabCls = (active: boolean) =>
    `px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
      active ? 'bg-brand-black text-white' : 'text-gray-600 hover:text-brand-black'
    }`;

  const TH = ({ label }: { label: string }) => (
    <p className="text-xs text-gray-600" style={{ fontWeight: 700 }}>{label}</p>
  );

  return (
    <div className="min-h-screen bg-white">

      {/* ── Phone menu ── */}
      <div className="md:hidden ad-mnav">
        <select className="pg-input" value={view} onChange={e => navTo(e.target.value as AdminView)} aria-label="Dashboard section">
          {NAV_GROUPS.map(g => (
            <optgroup key={g.title || 'start'} label={g.title || 'Start'}>
              {g.items.map(n => <option key={n.id} value={n.id}>{n.label}{waiting[n.id] ? ` (${waiting[n.id]})` : ''}</option>)}
            </optgroup>
          ))}
        </select>
      </div>

      {/* ── Desktop menu ── */}
      <aside className="hidden md:flex fixed left-0 w-64 bg-white border-r border-gray-200 z-40 flex-col"
        style={{ top: ADMIN_HEADER_H, height: `calc(100vh - ${ADMIN_HEADER_H}px)` }}>
        <nav className="p-4 overflow-y-auto flex-1" aria-label="Dashboard">
          {NAV_GROUPS.map(g => (
            <div key={g.title || 'start'} className="ad-nav-group">
              {g.title && <p>{g.title}</p>}
              {g.items.map(n => (
                <button key={n.id} onClick={() => navTo(n.id)} className="ad-nav-item" aria-current={view === n.id ? 'page' : undefined}>
                  <n.Icon aria-hidden="true" />
                  <span>{n.label}</span>
                  {!!waiting[n.id] && <span className="ad-count" aria-label={`${waiting[n.id]} waiting`}>{waiting[n.id]}</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="p-4 border-t border-gray-200">
          <Link to="/" target="_blank" className="ad-nav-item"><ExternalLink aria-hidden="true" /><span>View the site</span></Link>
        </div>
      </aside>

      {/* ── Main ── */}
      <main className="md:ml-64 p-4 md:p-8 pt-6">

        {/* ── OVERVIEW ── */}
        {view === 'overview' && (
          <div>
            <SectionHead title={`Hello${user.name ? `, ${user.name.split(' ')[0]}` : ''}`}
              sub="Here's what needs you today. Everything else on Msika is in the menu." />

            {!isSupabaseConfigured && (
              <p className="ad-banner"><Info aria-hidden="true" /> This is a local preview without a database. Categories, products and enquiries work and are saved in this browser only. Sellers, users, orders and disputes appear once Supabase is connected.</p>
            )}

            <div className="ad-todo">
              {([
                { id: 'stores' as AdminView,        n: pendingCount,     Icon: Store,         one: 'seller waiting for review',  many: 'sellers waiting for review',  none: 'No sellers waiting',   act: () => { setStoreFilter('pending'); } },
                { id: 'enquiries' as AdminView,     n: newEnquiryCount,  Icon: Inbox,         one: 'new enquiry',                many: 'new enquiries',               none: 'No new enquiries' },
                { id: 'disputes' as AdminView,      n: openDisputeCount, Icon: AlertTriangle, one: 'open dispute',               many: 'open disputes',               none: 'No open disputes' },
                { id: 'notifications' as AdminView, n: unreadCount,      Icon: Bell,          one: 'unread notification',        many: 'unread notifications',        none: 'No unread notifications' },
              ]).map(t => (
                <button key={t.id} className={`ad-todo-item${t.n ? '' : ' is-clear'}`} onClick={() => { navTo(t.id); t.act?.(); }}>
                  <span className="ad-todo-icon">{t.n ? <t.Icon /> : <CheckCircle2 />}</span>
                  <span>
                    <b>{t.n}</b>
                    <small>{t.n ? (t.n === 1 ? t.one : t.many) : t.none}</small>
                  </span>
                  <ChevronRight aria-hidden="true" />
                </button>
              ))}
            </div>

            <div className="ad-quick">
              <button className="pg-btn pg-btn-sm" onClick={() => navTo('categories')}><Plus /> Add a category</button>
              <button className="pg-btn pg-btn-line pg-btn-sm" onClick={() => navTo('products')}><Package /> Review products</button>
              <Link to="/" target="_blank" className="pg-btn pg-btn-line pg-btn-sm"><ExternalLink /> View the site</Link>
            </div>

            <h3 className="pg-h3 mb-4">How Msika is doing</h3>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              {[
                { label: 'Gross Merchandise Value', value: gmvTotal > 0 ? `$${gmvTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` : '$0', Icon: TrendingUp, color: 'var(--color-brand-green)' },
                { label: 'Total Orders', value: String(platformStats?.totalOrders ?? 0), Icon: ShoppingBag, color: 'var(--color-brand-yellow)' },
                { label: 'Active Sellers', value: String(platformStats?.approvedSellers ?? approvedCount), Icon: Store, color: 'var(--color-brand-green)' },
                { label: 'Open Disputes', value: String(openDisputeCount), Icon: AlertTriangle, color: openDisputeCount > 0 ? 'var(--color-brand-red)' : 'var(--color-brand-green)' },
              ].map(s => (
                <div key={s.label} className="pg-card p-5">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs text-gray-600" style={{ fontWeight: 600 }}>{s.label}</p>
                  </div>
                  <p className="pg-num">{s.value}</p>
                </div>
              ))}
            </div>

            <div className="grid md:grid-cols-2 gap-4 mb-4">
              {/* GMV Chart */}
              <div className="pg-card p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="pg-h3">GMV — last 7 days</h3>
                  <p className="text-xs text-gray-600">USD</p>
                </div>
                {chartData.length === 0 ? (
                  <div className="flex items-center justify-center" style={{ height: 120 }}>
                    <p className="text-xs text-gray-600">No sales data yet</p>
                  </div>
                ) : (
                  <div className="flex items-end gap-2" style={{ height: 120 }}>
                    {chartData.map((d, i) => (
                      <div key={d.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <div className="w-full rounded-t" style={{ height: chartMax > 0 ? `${(d.value / chartMax) * 96}px` : '2px', background: i === chartData.length - 1 ? 'var(--color-brand-green)' : 'color-mix(in srgb, var(--color-brand-green) 20%, transparent)', minHeight: 2 }} />
                        <span className="text-gray-600" style={{ fontSize: 'var(--text-xs)' }}>{d.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Stores */}
              <div className="pg-card p-5">
                <h3 className="pg-h3 mb-4">Recent Store Applications</h3>
                {applications.length === 0 ? (
                  <EmptyState icon={Store} title="No applications yet" sub="New seller applications will appear here." />
                ) : (
                  <div className="flex flex-col gap-3">
                    {applications.slice(0, 5).map(a => (
                      <div key={a.id} className="flex items-center gap-3">
                        {a.logo ? <img src={a.logo} alt={a.businessName} className="w-8 h-8 rounded-full object-cover flex-shrink-0" /> : <div className="w-8 h-8 rounded-full bg-brand-green flex items-center justify-center text-white flex-shrink-0" style={{ fontWeight: 700, fontSize: 'var(--text-xs)' }}>{a.businessName.charAt(0)}</div>}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-gray-900 truncate" style={{ fontWeight: 600 }}>{a.businessName}</p>
                          <p className="text-xs text-gray-600">{a.sellerName} · {a.city}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-xs capitalize ${appStatusCls(a.status)}`} style={{ fontWeight: 700 }}>{a.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Orders summary */}
              <div className="pg-card p-5">
                <h3 className="pg-h3 mb-4">Order Status Split</h3>
                {orders.length === 0 ? (
                  <EmptyState icon={ShoppingBag} title="No orders yet" sub="Order stats will display here." />
                ) : (() => {
                  const delivered  = orders.filter(o => o.status === 'delivered').length;
                  const confirmed  = orders.filter(o => o.status === 'confirmed').length;
                  const pending    = orders.filter(o => o.status === 'pending').length;
                  const cancelled  = orders.filter(o => o.status === 'cancelled').length;
                  const total      = orders.length;
                  const pct = (n: number) => total > 0 ? Math.round((n / total) * 100) : 0;
                  const deliveredPct = pct(delivered);
                  const confirmedPct = pct(confirmed);
                  const pendingPct = pct(pending);
                  const cancelledPct = pct(cancelled);
                  return (
                    <div className="flex items-center gap-4">
                      <div className="w-24 h-24 rounded-full flex-shrink-0 flex items-center justify-center"
                        style={{ background: `conic-gradient(var(--color-brand-green) 0% ${deliveredPct}%, var(--color-brand-yellow) ${deliveredPct}% ${deliveredPct + confirmedPct}%, var(--color-brand-red) ${deliveredPct + confirmedPct}% ${deliveredPct + confirmedPct + cancelledPct}%, var(--color-gray-300) ${deliveredPct + confirmedPct + cancelledPct}% 100%)` }}>
                        <div className="w-[68px] h-[68px] bg-white rounded-full flex flex-col items-center justify-center">
                          <span className="text-gray-900 leading-none" style={{ fontSize: 'var(--text-xs)', fontWeight: 800 }}>{total}</span>
                          <span className="text-gray-600" style={{ fontSize: 'var(--text-xs)' }}>orders</span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-2 flex-1">
                        {[
                          { label: 'Delivered', pct: deliveredPct, color: 'var(--color-brand-green)' },
                          { label: 'Confirmed', pct: confirmedPct, color: 'var(--color-brand-yellow)' },
                          { label: 'Pending',   pct: pendingPct,   color: 'var(--color-gray-300)' },
                          { label: 'Cancelled', pct: cancelledPct, color: 'var(--color-brand-red)' },
                        ].map(l => (
                          <div key={l.label} className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-1.5">
                              <div className="w-2 h-2 rounded-full" style={{ background: l.color }} />
                              <span className="text-gray-600">{l.label}</span>
                            </div>
                            <span className="text-gray-900" style={{ fontWeight: 700 }}>{l.pct}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Top stores */}
              <div className="pg-card p-5">
                <h3 className="pg-h3 mb-4">Top Performing Stores</h3>
                {applications.filter(a => a.status === 'approved').length === 0 ? (
                  <EmptyState icon={TrendingUp} title="No approved stores" sub="Approved stores will be ranked here." />
                ) : (
                  <div className="flex flex-col gap-3">
                    {applications.filter(a => a.status === 'approved').slice(0, 5).map((a, i, arr) => (
                      <div key={a.id}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-gray-900 truncate mr-2" style={{ fontWeight: 600 }}>{a.businessName}</span>
                        </div>
                        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full bg-brand-green" style={{ width: `${((arr.length - i) / arr.length) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Users summary */}
              <div className="pg-card p-5">
                <h3 className="pg-h3 mb-4">Users by Role</h3>
                {users.length === 0 ? (
                  <EmptyState icon={Users} title="No users yet" sub="Registered users will appear here." />
                ) : (() => {
                  const buyers  = users.filter(u => u.role === 'buyer').length;
                  const sellers = users.filter(u => u.role === 'seller').length;
                  const adms    = users.filter(u => u.role === 'admin').length;
                  const total   = users.length;
                  return (
                    <div className="flex flex-col gap-3">
                      {[
                        { label: 'Buyers',  count: buyers,  color: 'var(--color-brand-green)' },
                        { label: 'Sellers', count: sellers, color: 'var(--color-brand-yellow)' },
                        { label: 'Admins',  count: adms,    color: 'var(--color-gray-500)' },
                      ].map(r => (
                        <div key={r.label}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-gray-600">{r.label}</span>
                            <span className="text-gray-900" style={{ fontWeight: 700 }}>{r.count}</span>
                          </div>
                          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: total > 0 ? `${(r.count / total) * 100}%` : '0%', background: r.color }} />
                          </div>
                        </div>
                      ))}
                      <p className="text-xs text-gray-600 mt-1">Total: {total} users</p>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {/* ── STORES ── */}
        {view === 'stores' && !selectedApp && (
          <div>
            <SectionHead title="Sellers" sub="Shops that applied to sell on Msika. Review new applications, and suspend a shop if it breaks the rules." />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-5 gap-3">
              <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1 overflow-x-auto">
                {(['all', 'pending', 'approved', 'suspended'] as StoreFilter[]).map(f => (
                  <button key={f} onClick={() => setStoreFilter(f)} className={`${filterTabCls(storeFilter === f)} capitalize whitespace-nowrap`} style={{ fontWeight: storeFilter === f ? 700 : 500 }}>
                    {f} ({f === 'all' ? applications.length : f === 'pending' ? pendingCount : f === 'approved' ? approvedCount : suspendedCount})
                  </button>
                ))}
              </div>
              <div className="w-full sm:w-64"><SearchField small value={storeSearch} onChange={setStoreSearch} placeholder="Search stores" /></div>
            </div>
            <div className="pg-card overflow-hidden">
              <div className="overflow-x-auto">
                <div className="min-w-[600px]">
                  <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 grid grid-cols-6 gap-4">
                    {['Store', 'Owner', 'Location', 'Category', 'Status', 'Actions'].map(h => <TH key={h} label={h} />)}
                  </div>
                  {filteredStores.length === 0 ? (
                    <EmptyState icon={Store} title="No stores found" sub="Try adjusting your search or filter." />
                  ) : filteredStores.map(app => (
                    <div key={app.id} className="px-5 py-4 grid grid-cols-6 gap-4 items-center border-b border-gray-200 last:border-0 hover:bg-gray-50/50 transition-colors">
                      <div className="flex items-center gap-2">
                        {app.logo ? <img src={app.logo} alt={app.businessName} className="w-8 h-8 rounded-full object-cover shrink-0" /> : <div className="w-8 h-8 rounded-full bg-brand-green flex items-center justify-center text-white shrink-0" style={{ fontWeight: 700, fontSize: 'var(--text-xs)' }}>{app.businessName.charAt(0)}</div>}
                        <p className="text-sm text-gray-900 truncate" style={{ fontWeight: 600 }}>{app.businessName}</p>
                      </div>
                      <p className="text-sm text-gray-700 truncate">{app.sellerName}</p>
                      <p className="text-sm text-gray-600">{app.city || '—'}</p>
                      <p className="text-xs text-gray-600 truncate">{app.category || '—'}</p>
                      <span className={`px-2.5 py-1 rounded-full text-xs capitalize w-fit ${appStatusCls(app.status)}`} style={{ fontWeight: 700 }}>{app.status}</span>
                      <button onClick={() => setSelectedApp(app)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-brand-green hover:bg-brand-green/5 transition-colors border-none bg-transparent cursor-pointer" style={{ fontWeight: 600 }}>
                        <Eye className="w-3.5 h-3.5" /> Review
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Store detail */}
        {view === 'stores' && selectedApp && (
          <div>
            <button onClick={() => setSelectedApp(null)} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 mb-6 bg-transparent border-none cursor-pointer p-0" style={{ fontWeight: 500 }}>
              <ArrowLeft className="w-4 h-4" /> Back to sellers
            </button>
            <div className="max-w-2xl">
              <div className="flex items-center gap-4 mb-6">
                {selectedApp.logo ? <img src={selectedApp.logo} alt={selectedApp.businessName} className="w-14 h-14 rounded-2xl object-cover" /> : <div className="w-14 h-14 rounded-2xl bg-brand-green flex items-center justify-center text-white" style={{ fontWeight: 800, fontSize: 'var(--text-h4)' }}>{selectedApp.sellerName.charAt(0)}</div>}
                <div>
                  <h2 className="pg-h2">{selectedApp.businessName}</h2>
                  <p className="text-sm text-gray-600">by {selectedApp.sellerName} · Applied {selectedApp.submittedAt}</p>
                </div>
                <span className={`ml-auto px-3 py-1 rounded-full text-xs capitalize ${appStatusCls(selectedApp.status)}`} style={{ fontWeight: 700 }}>{selectedApp.status}</span>
              </div>
              <div className="pg-card p-6 mb-6">
                <div className="grid grid-cols-2 gap-4 mb-4">
                  {[
                    { Icon: Phone, label: 'Phone', value: selectedApp.phone || '—' },
                    { Icon: MessageCircle, label: 'WhatsApp', value: selectedApp.whatsapp || '—' },
                    { Icon: Mail, label: 'Email', value: selectedApp.email || '—' },
                    { Icon: MapPin, label: 'Location', value: [selectedApp.address, selectedApp.city].filter(Boolean).join(', ') || '—' },
                  ].map(f => (
                    <div key={f.label} className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center shrink-0"><f.Icon className="w-3.5 h-3.5 text-gray-500" /></div>
                      <div>
                        <p className="text-xs text-gray-600">{f.label}</p>
                        <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>{f.value}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="pt-4 border-t border-gray-100">
                  <p className="text-xs text-gray-600 mb-1">Category</p>
                  <p className="text-sm text-gray-900 mb-3" style={{ fontWeight: 600 }}>{selectedApp.category || '—'}</p>
                  <p className="text-xs text-gray-600 mb-1">Description</p>
                  <p className="text-sm text-gray-600 leading-relaxed">{selectedApp.description || 'No description provided.'}</p>
                </div>
                {selectedApp.documents.length > 0 && (
                  <div className="pt-4 mt-4 border-t border-gray-100">
                    <p className="text-xs text-gray-600 mb-2">Documents ({selectedApp.documents.length})</p>
                    <div className="flex gap-2 flex-wrap">
                      {selectedApp.documents.map(d => (
                        <span key={d} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-200 text-xs text-gray-700" style={{ fontWeight: 600 }}>
                          <FileText className="w-3 h-3 text-gray-500" /> {d}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              {selectedApp.status === 'pending' && (
                <div className="flex gap-3">
                  <button onClick={() => updateApplicationStatus(selectedApp.id, 'approved')} className="pg-btn flex-1">
                    <CheckCircle className="w-4 h-4" /> Approve Store
                  </button>
                  <button onClick={() => updateApplicationStatus(selectedApp.id, 'rejected', 'Application did not meet verification requirements.')} className="flex-1 flex items-center justify-center gap-2 py-3 bg-brand-red text-white rounded-xl text-sm cursor-pointer border-none hover:bg-red-700 transition-colors" style={{ fontWeight: 700 }}>
                    <XCircle className="w-4 h-4" /> Reject
                  </button>
                </div>
              )}
              {selectedApp.status === 'approved' && (
                <button onClick={() => updateApplicationStatus(selectedApp.id, 'suspended')} className="w-full py-3 border border-gray-200 text-brand-red rounded-xl text-sm cursor-pointer bg-white hover:bg-red-50 transition-colors" style={{ fontWeight: 700 }}>Suspend Store</button>
              )}
              {selectedApp.status === 'suspended' && (
                <button onClick={() => updateApplicationStatus(selectedApp.id, 'approved')} className="pg-btn w-full">Reinstate Store</button>
              )}
            </div>
          </div>
        )}

        {view === 'products' && <AdminProducts />}
        {view === 'categories' && <AdminCategories />}
        {view === 'enquiries' && <AdminEnquiries enquiries={enquiries} setEnquiries={fn => setEnquiries(fn)} />}

        {/* ── USERS ── */}
        {view === 'users' && (
          <div>
            <SectionHead title="Users" sub="Everyone with an account: buyers, sellers and admins. To add an admin, go to Settings." />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-5 gap-3">
              <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1 overflow-x-auto">
                {([
                  { id: 'all' as UserFilter, label: `All (${users.length})` },
                  { id: 'buyer' as UserFilter, label: `Buyers (${users.filter(u => u.role === 'buyer').length})` },
                  { id: 'seller' as UserFilter, label: `Sellers (${users.filter(u => u.role === 'seller').length})` },
                  { id: 'admin' as UserFilter, label: `Admins (${users.filter(u => u.role === 'admin').length})` },
                ]).map(f => (
                  <button key={f.id} onClick={() => setUserFilter(f.id)} className={`${filterTabCls(userFilter === f.id)} whitespace-nowrap`} style={{ fontWeight: userFilter === f.id ? 700 : 500 }}>{f.label}</button>
                ))}
              </div>
              <div className="w-full sm:w-64"><SearchField small value={userSearch} onChange={setUserSearch} placeholder="Search users" /></div>
            </div>
            <div className="pg-card overflow-hidden">
              <div className="overflow-x-auto">
                <div className="min-w-[560px]">
                  <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 grid grid-cols-5 gap-4">
                    {['Name', 'Email', 'Location', 'Role', 'Joined'].map(h => <TH key={h} label={h} />)}
                  </div>
                  {filteredUsers.length === 0 ? (
                    <EmptyState icon={Users} title="No users found" sub={userSearch ? 'No users match your search.' : 'Registered users will appear here.'} />
                  ) : filteredUsers.map(u => (
                    <div key={u.id} className="px-5 py-4 grid grid-cols-5 gap-4 items-center border-b border-gray-200 last:border-0 hover:bg-gray-50/50 transition-colors">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-brand-green flex items-center justify-center text-white shrink-0" style={{ fontWeight: 700, fontSize: 'var(--text-xs)' }}>{u.name.charAt(0)}</div>
                        <p className="text-sm text-gray-900 truncate" style={{ fontWeight: 600 }}>{u.name}</p>
                      </div>
                      <p className="text-sm text-gray-600 truncate">{u.email || '—'}</p>
                      <p className="text-sm text-gray-600">{u.city || '—'}</p>
                      <span className={`px-2.5 py-1 rounded-full text-xs capitalize w-fit ${userRoleCls(u.role)}`} style={{ fontWeight: 700 }}>{u.role}</span>
                      <p className="text-xs text-gray-600">{u.createdAt}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── ORDERS ── */}
        {view === 'orders' && (
          <div>
            <SectionHead title="Orders" sub="Every order and where its money is. Payment is held until the buyer gets their order, then released to the seller." />
            <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1 mb-5 overflow-x-auto">
              {([
                { id: 'all' as OrderFilter, label: `All (${orders.length})` },
                { id: 'held' as OrderFilter, label: 'Escrow Held' },
                { id: 'released' as OrderFilter, label: 'Released' },
                { id: 'disputed' as OrderFilter, label: 'Disputed' },
              ]).map(f => (
                <button key={f.id} onClick={() => setOrderFilter(f.id)} className={`${filterTabCls(orderFilter === f.id)} whitespace-nowrap`} style={{ fontWeight: orderFilter === f.id ? 700 : 500 }}>{f.label}</button>
              ))}
            </div>
            <div className="pg-card overflow-hidden">
              <div className="overflow-x-auto">
                <div className="min-w-[600px]">
                  <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 grid gap-4" style={{ gridTemplateColumns: '1fr 1.2fr 1.2fr 1fr 1fr 1fr' }}>
                    {['Order ID', 'Buyer', 'Seller', 'Amount', 'Status', 'Escrow'].map(h => <TH key={h} label={h} />)}
                  </div>
                  {filteredOrders.length === 0 ? (
                    <EmptyState icon={ShoppingBag} title="No orders found" sub={orderFilter !== 'all' ? 'No orders match this filter.' : 'Orders from your marketplace will appear here.'} />
                  ) : filteredOrders.map(o => (
                    <div key={o.id} className="px-5 py-4 grid gap-4 items-center border-b border-gray-200 last:border-0 hover:bg-gray-50/50 transition-colors" style={{ gridTemplateColumns: '1fr 1.2fr 1.2fr 1fr 1fr 1fr' }}>
                      <p className="text-sm text-gray-900 font-mono truncate" style={{ fontWeight: 700 }}>{o.id.slice(0, 8)}…</p>
                      <p className="text-sm text-gray-700 truncate">{o.buyer}</p>
                      <p className="text-sm text-gray-700 truncate">{o.seller}</p>
                      <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>${o.amount.toFixed(2)}</p>
                      <span className={`px-2.5 py-1 rounded-full text-xs capitalize w-fit ${orderStatusCls(o.status)}`} style={{ fontWeight: 700 }}>{o.status}</span>
                      <span className="px-2.5 py-1 rounded-full text-xs capitalize w-fit text-gray-600 bg-gray-100" style={{ fontWeight: 700 }}>{o.escrowStatus.replace(/_/g, ' ')}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── DISPUTES ── */}
        {view === 'disputes' && !selectedDispute && (
          <div>
            <SectionHead title="Disputes" sub="Problems buyers reported with an order. Open one to read it, then refund the buyer or release the money to the seller." />
            <div className="pg-card overflow-hidden">
              <div className="overflow-x-auto">
                <div className="min-w-[600px]">
              <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 grid grid-cols-6 gap-4">
                {['Order', 'Buyer', 'Seller', 'Reason', 'Status', 'Actions'].map(h => <TH key={h} label={h} />)}
              </div>
              {disputes.length === 0 ? (
                <EmptyState icon={AlertTriangle} title="No disputes" sub="Disputes raised by buyers will appear here." />
              ) : disputes.map(d => (
                <div key={d.id} className="px-5 py-4 grid grid-cols-6 gap-4 items-center border-b border-gray-200 last:border-0 hover:bg-gray-50/50 transition-colors">
                  <p className="text-sm text-gray-900 font-mono" style={{ fontWeight: 700 }}>{d.orderId}</p>
                  <p className="text-sm text-gray-700">{d.buyerName}</p>
                  <p className="text-sm text-gray-700">{d.sellerName}</p>
                  <p className="text-xs text-gray-600">{REASON_LABELS[d.reason] || d.reason}</p>
                  <span className={`px-2.5 py-1 rounded-full text-xs w-fit ${disputeCls(d.status)}`} style={{ fontWeight: 700 }}>{d.status.replace(/_/g, ' ')}</span>
                  <button onClick={() => setSelectedDispute(d)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-brand-green hover:bg-brand-green/5 transition-colors border-none bg-transparent cursor-pointer" style={{ fontWeight: 600 }}>
                    <Eye className="w-3.5 h-3.5" /> View
                  </button>
                </div>
              ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Dispute detail */}
        {view === 'disputes' && selectedDispute && (
          <div className="max-w-2xl">
            <button onClick={() => { setSelectedDispute(null); setDisputeResolution(''); }} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 mb-6 bg-transparent border-none cursor-pointer p-0" style={{ fontWeight: 500 }}>
              <ArrowLeft className="w-4 h-4" /> Back to disputes
            </button>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="pg-h2">Dispute: {selectedDispute.orderId}</h2>
                <p className="text-sm text-gray-600">Filed {selectedDispute.createdAt} · ${selectedDispute.amount} at stake</p>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs ${disputeCls(selectedDispute.status)}`} style={{ fontWeight: 700 }}>{selectedDispute.status.replace(/_/g, ' ')}</span>
            </div>
            <div className="pg-card p-6 mb-6">
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div><p className="text-xs text-gray-600 mb-0.5">Buyer</p><p className="text-sm text-gray-900" style={{ fontWeight: 700 }}>{selectedDispute.buyerName}</p></div>
                <div><p className="text-xs text-gray-600 mb-0.5">Seller</p><p className="text-sm text-gray-900" style={{ fontWeight: 700 }}>{selectedDispute.sellerName}</p></div>
              </div>
              <div className="mb-4">
                <p className="text-xs text-gray-600 mb-0.5">Reason</p>
                <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>{REASON_LABELS[selectedDispute.reason] || selectedDispute.reason}</p>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl">
                <p className="text-xs text-gray-600 mb-1">Buyer's Description</p>
                <p className="text-sm text-gray-700 leading-relaxed">{selectedDispute.description}</p>
              </div>
              {selectedDispute.resolution && (
                <div className="mt-4 p-3 rounded-xl" style={{ background: 'color-mix(in srgb, var(--color-brand-green) 6%, transparent)', border: '1px solid color-mix(in srgb, var(--color-brand-green) 15%, transparent)' }}>
                  <p className="text-xs text-brand-green mb-1" style={{ fontWeight: 700 }}>Resolution</p>
                  <p className="text-sm text-gray-700">{selectedDispute.resolution}</p>
                </div>
              )}
            </div>
            {(selectedDispute.status === 'open' || selectedDispute.status === 'under_review') && (
              <div className="pg-card p-6">
                <h3 className="pg-h3 mb-3">Resolve Dispute</h3>
                <textarea value={disputeResolution} onChange={e => setDisputeResolution(e.target.value)} placeholder="Enter resolution notes…" rows={3} className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl text-sm text-gray-900 resize-none focus:outline-none focus:border-brand-black bg-white mb-4" />
                <div className="flex gap-3">
                  <button onClick={() => updateDisputeStatus(selectedDispute.id, 'resolved_buyer', disputeResolution || 'Resolved in favour of buyer. Full refund issued.')} className="pg-btn flex-1">
                    Refund Buyer (${selectedDispute.amount})
                  </button>
                  <button onClick={() => updateDisputeStatus(selectedDispute.id, 'resolved_seller', disputeResolution || 'Resolved in favour of seller. Funds released.')} className="pg-btn pg-btn-line flex-1">
                    Release to Seller
                  </button>
                  {selectedDispute.status === 'open' && (
                    <button onClick={() => updateDisputeStatus(selectedDispute.id, 'under_review')} className="px-4 py-2.5 border-2 border-brand-yellow text-brand-yellow rounded-xl text-sm cursor-pointer bg-brand-yellow/10 hover:bg-brand-yellow/20 transition-colors" style={{ fontWeight: 700 }}>
                      Under Review
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── PAYOUTS ── */}
        {view === 'payouts' && (
          <div>
            <SectionHead title="Payouts" sub="Money owed to sellers, and the exchange rate used for ZiG prices." />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              {[
                { label: 'Pending Payouts', value: '$0.00' },
                { label: 'Paid this Month', value: '$0.00' },
                { label: 'USD → ZiG Rate', value: '1 : 360', editable: true },
              ].map(s => (
                <div key={s.label} className="pg-card p-5">
                  <p className="text-xs text-gray-600 mb-2" style={{ fontWeight: 600 }}>{s.label}</p>
                  <div className="flex items-center gap-2">
                    <p className="pg-num">{s.value}</p>
                    {s.editable && <button className="text-xs text-brand-green border-none bg-transparent cursor-pointer p-0" style={{ fontWeight: 600 }}>edit</button>}
                  </div>
                </div>
              ))}
            </div>
            <div className="pg-card overflow-hidden">
              <div className="overflow-x-auto">
                <div className="min-w-[500px]">
                  <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 grid gap-4" style={{ gridTemplateColumns: '1.6fr 1.3fr 1fr 1.1fr 130px' }}>
                    {['Seller', 'Requested', 'Currency', 'Status', ''].map((h, i) => <TH key={i} label={h} />)}
                  </div>
                  <EmptyState icon={CreditCard} title="No pending payouts" sub="Payout requests from sellers will appear here." />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── SETTINGS ── */}
        {view === 'settings' && (
          <div>
            <SectionHead title="Settings" sub="How the marketplace runs, your password, and who else can use this dashboard." />
            <div className="grid md:grid-cols-2 gap-5">

              {/* Platform Settings */}
              <div className="pg-card p-6">
                <h3 className="pg-h3 mb-5">Marketplace</h3>
                <div className="flex flex-col gap-5">
                  {[
                    { label: 'Maintenance mode', sub: 'Shoppers see a "back soon" page instead of the shop. Admins still see everything.', val: maintenance, set: setMaintenance },
                    { label: 'Auto-approve new sellers', sub: 'New shops open as soon as the seller applies, with no review. You can still suspend a shop later.', val: autoApprove, set: setAutoApprove },
                  ].map(s => (
                    <div key={s.label} className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>{s.label}</p>
                        <p className="text-xs text-gray-600 mt-0.5">{s.sub}</p>
                      </div>
                      <Toggle val={s.val} set={s.set} />
                    </div>
                  ))}
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>Pay sellers automatically after</p>
                      <p className="text-xs text-gray-600 mt-0.5">Days after the seller dispatches an order. Payment is released then if the buyer hasn't confirmed delivery or opened a dispute.</p>
                    </div>
                    <div className="flex items-center gap-1">
                    <input inputMode="numeric" aria-label="Days before automatic payment" value={autoReleaseDays} onChange={e => setAutoReleaseDays(e.target.value)} className="w-14 text-center px-2 py-1.5 border-2 border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:border-brand-black" style={{ fontWeight: 600 }} />
                      <span className="text-sm text-gray-600">days</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>Platform fee</p>
                      <p className="text-xs text-gray-600 mt-0.5">Added to every order at checkout. Shown in the cart, at checkout, on sellers' payouts, in the Terms and on the Trust page.</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <input inputMode="decimal" aria-label="Platform fee percentage" value={commissionPct} onChange={e => setCommissionPct(e.target.value)} className="w-14 text-center px-2 py-1.5 border-2 border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:border-brand-black" style={{ fontWeight: 600 }} />
                      <span className="text-sm text-gray-600">%</span>
                    </div>
                  </div>
                  {settingsError && <p className="text-xs text-brand-red" role="alert" style={{ fontWeight: 600 }}>{settingsError}</p>}
                  <div className="pt-2 flex items-center gap-4 flex-wrap">
                    <button className="pg-btn" onClick={handleSaveSettings} disabled={!settingsChanged || settingsBusy}>
                      {settingsBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                      {settingsBusy ? 'Saving…' : 'Save settings'}
                    </button>
                    {settingsChanged && !settingsBusy && <span className="text-xs text-gray-600">You have unsaved changes.</span>}
                  </div>
                </div>
              </div>

              {/* My Account */}
              <div className="pg-card p-6">
                <h3 className="pg-h3 mb-5">Your password</h3>
                <div className="flex flex-col gap-4">
                  {[
                    { label: 'Current password', val: pwCurrent, set: setPwCurrent },
                    { label: 'New password',      val: pwNew,     set: setPwNew },
                    { label: 'Confirm new password', val: pwConfirm, set: setPwConfirm },
                  ].map(f => (
                    <div key={f.label}>
                      <label htmlFor={`pw-${f.label}`} className="block text-xs text-gray-600 mb-1.5" style={{ fontWeight: 600 }}>{f.label}</label>
                      <input id={`pw-${f.label}`} type="password" value={f.val} onChange={e => { f.set(e.target.value); setPwError(''); setPwSuccess(false); }} placeholder="••••••••"
                        autoComplete={f.label === 'Current password' ? 'current-password' : 'new-password'}
                        className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:border-brand-black transition-colors" />
                    </div>
                  ))}
                  {pwError   && <p className="text-xs text-brand-red" style={{ fontWeight: 600 }}>{pwError}</p>}
                  {pwSuccess && <p className="text-xs text-brand-green" style={{ fontWeight: 600 }}>Password changed. Use the new one next time you sign in.</p>}
                  <button onClick={handleSavePassword} className="pg-btn self-start mt-1" disabled={pwBusy}>
                    {pwBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                    {pwBusy ? 'Changing…' : 'Change password'}
                  </button>
                </div>
              </div>

              {/* Admin Roles */}
              <div className="pg-card p-6 md:col-span-2">
                <div className="flex items-center justify-between mb-5">
                  <h3 className="pg-h3">Admin Roles</h3>
                  <button
                    onClick={() => { setAddAdminOpen(true); setAddAdminEmail(''); setAddAdminError(''); }}
                    className="flex items-center gap-1.5 text-xs text-brand-green border border-brand-green/30 bg-brand-green/5 hover:bg-brand-green/10 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                    style={{ fontWeight: 600 }}
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Add Admin
                  </button>
                </div>
                {admins.length === 0 ? (
                  <EmptyState icon={Shield} title="No admins found" sub="Add an admin to give a user access to this dashboard." />
                ) : (
                  <div className="flex flex-col">
                    {admins.map(r => (
                      <div key={r.id} className="flex items-center justify-between py-3 border-t border-gray-100 gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-brand-green flex items-center justify-center text-white flex-shrink-0" style={{ fontWeight: 700, fontSize: 'var(--text-xs)' }}>{r.name.charAt(0)}</div>
                          <div className="min-w-0">
                            <p className="text-sm text-gray-900 truncate" style={{ fontWeight: 600 }}>{r.name}</p>
                            <p className="text-xs text-gray-600 truncate">{r.email}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          <span className="px-2.5 py-1 rounded-full text-xs text-brand-green bg-brand-green/10" style={{ fontWeight: 700 }}>{r.role}</span>
                          {r.id !== user?.id && (
                            <button onClick={() => handleRemoveAdmin(r.id)} className="text-xs text-brand-red hover:text-red-700 border-none bg-transparent cursor-pointer p-0" style={{ fontWeight: 600 }}>Remove</button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          </div>
        )}

        {/* ── NOTIFICATIONS ── */}
        {view === 'notifications' && (() => {
          const filtered = notifications.filter(n => {
            if (notifFilter === 'unread') return !n.read;
            if (notifFilter === 'all') return true;
            return n.type === notifFilter;
          });

          const typeBadge = (type: string) => {
            switch (type) {
              case 'order':  return { bg: 'color-mix(in srgb, var(--color-brand-green) 10%, transparent)',  color: 'var(--color-brand-green)', label: 'Order' };
              case 'system': return { bg: 'rgba(59,130,246,0.1)', color: '#2563eb', label: 'System' };
              case 'promo':  return { bg: 'rgba(245,158,11,0.1)', color: '#d97706', label: 'Promo' };
              default:       return { bg: 'var(--color-gray-100)', color: 'var(--color-gray-500)', label: type };
            }
          };

          return (
            <div>
              <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
                <SectionHead title="Notifications" sub="Alerts about new sellers, orders and the system." />
                <div className="flex items-center gap-2">
                  <button
                    onClick={markAllRead}
                    className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 cursor-pointer bg-white transition-colors"
                    style={{ fontWeight: 600 }}
                  >
                    Mark all read
                  </button>
                </div>
              </div>

              {/* Filters */}
              <div className="flex gap-2 mb-6 flex-wrap">
                {([
                  { id: 'all',    label: 'All' },
                  { id: 'unread', label: `Unread${unreadCount > 0 ? ` (${unreadCount})` : ''}` },
                  { id: 'order',  label: 'Orders' },
                  { id: 'system', label: 'System' },
                  { id: 'promo',  label: 'Promos' },
                ] as const).map(f => (
                  <button
                    key={f.id}
                    onClick={() => setNotifFilter(f.id)}
                    className="px-3 py-1.5 rounded-full text-xs transition-colors cursor-pointer border-none"
                    style={{
                      background: notifFilter === f.id ? 'var(--color-brand-green)' : 'var(--color-gray-100)',
                      color: notifFilter === f.id ? '#fff' : 'var(--color-gray-500)',
                      fontWeight: notifFilter === f.id ? 700 : 500,
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filtered.length === 0 ? (
                <EmptyState icon={Bell} title="No notifications" sub={notifFilter === 'unread' ? "You're all caught up." : "Nothing here yet."} />
              ) : (
                <div className="pg-card overflow-hidden">
                  {filtered.map((n, idx) => {
                    const badge = typeBadge(n.type);
                    const goesToStores = n.title === 'New Seller Application';
                    const goesToEnquiries = n.title === 'New Enquiry';
                    return (
                      <button
                        key={n.id}
                        onClick={() => {
                          markNotificationRead(n.id);
                          if (goesToStores) { setView('stores'); setStoreFilter('pending'); setSelectedApp(null); }
                          if (goesToEnquiries) setView('enquiries');
                        }}
                        className="w-full flex items-start gap-4 px-5 py-4 text-left cursor-pointer bg-transparent border-0 hover:bg-gray-50 transition-colors"
                        style={{
                          background: n.read ? '#fff' : 'color-mix(in srgb, var(--color-brand-green) 3%, transparent)',
                          borderBottom: idx < filtered.length - 1 ? '1px solid var(--color-gray-100)' : 'none',
                        }}
                      >
                        <div className="mt-0.5 w-2 h-2 rounded-full shrink-0" style={{ background: n.read ? 'var(--color-gray-300)' : 'var(--color-brand-green)', marginTop: 6 }} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                            <p className="text-sm text-gray-900 truncate" style={{ fontWeight: n.read ? 500 : 700 }}>{n.title}</p>
                            <span className="px-2 py-0.5 rounded-full shrink-0" style={{ fontSize: 'var(--text-xs)', fontWeight: 700, background: badge.bg, color: badge.color }}>
                              {badge.label}
                            </span>
                          </div>
                          <p className="text-sm text-gray-600 leading-relaxed">{n.body}</p>
                          <p className="text-xs text-gray-600 mt-1">{n.time}</p>
                        </div>
                        {(goesToStores || goesToEnquiries) && <ChevronRight className="w-4 h-4 text-gray-300 shrink-0 mt-1" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

      </main>

      {/* ── Add Admin Modal ── */}
      {addAdminOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.4)' }} onClick={() => setAddAdminOpen(false)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="pg-h3">Add Admin</h3>
              <button onClick={() => setAddAdminOpen(false)} className="p-1 rounded-lg hover:bg-gray-100 border-none bg-transparent cursor-pointer transition-colors">
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>
            <div className="flex flex-col gap-4">
              <div>
                <label className="block text-xs text-gray-600 mb-1.5" style={{ fontWeight: 600 }}>Full name</label>
                <input type="text" value={addAdminName} onChange={e => { setAddAdminName(e.target.value); setAddAdminError(''); }}
                  placeholder="e.g. Rudo Chirairo"
                  className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:border-brand-black transition-colors"
                  autoFocus />
              </div>
              <div>
                <label className="block text-xs text-gray-600 mb-1.5" style={{ fontWeight: 600 }}>Email</label>
                <input type="email" value={addAdminEmail} onChange={e => { setAddAdminEmail(e.target.value); setAddAdminError(''); }}
                  placeholder="name@msika.co.zw"
                  className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:border-brand-black transition-colors" />
              </div>
              <div>
                <label className="block text-xs text-gray-600 mb-1.5" style={{ fontWeight: 600 }}>Role</label>
                <div className="flex flex-wrap gap-2">
                  {['Super Admin', 'Finance', 'Moderator', 'Support'].map(r => (
                    <button key={r} type="button" onClick={() => setAddAdminRole(r)}
                      className="px-4 py-1.5 rounded-full text-sm border cursor-pointer transition-all"
                      style={{ fontWeight: 600, background: addAdminRole === r ? 'var(--color-brand-green)' : 'var(--color-gray-50)', color: addAdminRole === r ? '#fff' : 'var(--color-gray-700)', borderColor: addAdminRole === r ? 'var(--color-brand-green)' : 'var(--color-gray-200)' }}>
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-600 mb-1.5" style={{ fontWeight: 600 }}>Temporary password</label>
                <input type="password" value={addAdminPassword} onChange={e => { setAddAdminPassword(e.target.value); setAddAdminError(''); }}
                  placeholder="Set a temporary password"
                  className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:border-brand-black transition-colors" />
              </div>
              {addAdminError && <p className="text-xs text-brand-red" style={{ fontWeight: 600 }}>{addAdminError}</p>}
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setAddAdminOpen(false)} className="flex-1 py-2.5 border border-gray-200 text-gray-700 rounded-xl text-sm cursor-pointer bg-white hover:bg-gray-50 transition-colors" style={{ fontWeight: 600 }}>Cancel</button>
              <button onClick={handleAddAdmin} disabled={addAdminBusy} className="pg-btn flex-1">
                {addAdminBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {addAdminBusy ? 'Adding…' : 'Add Admin'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
