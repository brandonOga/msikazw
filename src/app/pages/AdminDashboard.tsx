import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router';
import {
  LayoutDashboard, Store, Users, ShoppingBag, AlertTriangle, CreditCard, Settings,
  Shield, Loader2, X, Phone, Package, UserPlus, Bell,
  ChevronRight, LayoutGrid, Inbox, ExternalLink,
} from 'lucide-react';
import { Link } from 'react-router';
import { useStore } from '../context/StoreContext';
import { AccountBar } from '../components/BuyerBar';
import { MsikaLogo } from '../components/MsikaLogo';
import '../../styles/buyer.css';
import {
  SellerApplicationData, SellerApplicationStatus,
  Dispute, DisputeStatus,
} from '../data/mockData';
import * as adminDb from '../../lib/db/admin';
import type { PlatformStats, AdminUser, AdminRecord, AdminOrder } from '../../lib/db/admin';
import { fetchEnquiries, type Enquiry } from '../../lib/db/enquiries';
import { AdminProducts } from './admin/AdminProducts';
import { AdminCategories } from './admin/AdminCategories';
import { AdminEnquiries } from './admin/AdminEnquiries';
import { EyebrowContext, SectionHead } from './admin/ui';
import { AdminOverview } from './admin/AdminOverview';
import { AdminSellers } from './admin/AdminSellers';
import { AdminUsers } from './admin/AdminUsers';
import { AdminOrders } from './admin/AdminOrders';
import { AdminDisputes } from './admin/AdminDisputes';
import { saveSiteSettings, useSiteSettings } from '../../lib/siteSettings';
import * as authDb from '../../lib/db/auth';
import { toast } from 'sonner';
import '../../styles/admin.css';

type AdminView = 'overview' | 'stores' | 'products' | 'categories' | 'users' | 'enquiries' | 'orders' | 'disputes' | 'payouts' | 'settings' | 'notifications';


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
  { title: 'Your account', items: [
    { id: 'notifications', Icon: Bell,            label: 'Notifications' },
    { id: 'settings',      Icon: Settings,        label: 'Settings' },
  ] },
];
const NAV: NavItem[] = NAV_GROUPS.flatMap(g => g.items);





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
  const [searchParams, setSearchParams] = useSearchParams();

  const [applications, setApplications] = useState<SellerApplicationData[]>([]);
  const [disputes,     setDisputes]     = useState<Dispute[]>([]);
  const [platformStats, setPlatformStats] = useState<PlatformStats | null>(null);
  const [users,        setUsers]        = useState<AdminUser[]>([]);
  const [admins,       setAdmins]       = useState<AdminRecord[]>([]);
  const [orders,       setOrders]       = useState<AdminOrder[]>([]);
  const [enquiries,    setEnquiries]    = useState<Enquiry[]>([]);
  const [loading,      setLoading]      = useState(true);

  const initialView: AdminView = NAV.some(n => n.id === searchParams.get('tab'))
    ? (searchParams.get('tab') as AdminView)
    : 'overview';
  const [view,        setView]        = useState<AdminView>(initialView);
  const [notifFilter, setNotifFilter] = useState<'all' | 'order' | 'system' | 'promo' | 'unread'>('all');

  // React to ?tab= changes even when this page is already mounted (a notification
  // in the bell, or a link from one panel to another, doesn't remount the route)
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && NAV.some(n => n.id === tabParam)) setView(tabParam as AdminView);
  }, [searchParams.get('tab')]); // eslint-disable-line react-hooks/exhaustive-deps
  // Phone menu: the sidebar slides in
  const [menuOpen, setMenuOpen] = useState(false);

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
    setLoading(true);
    const results = await Promise.allSettled([
      adminDb.fetchSellerApplications(),
      adminDb.fetchDisputes(),
      adminDb.fetchPlatformStats(),
      adminDb.fetchUsers(),
      adminDb.fetchAdmins(),
      adminDb.fetchOrders(),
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
    setLoading(false);
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const updateApplicationStatus = async (id: string, status: SellerApplicationStatus, notes?: string) => {
    setApplications(prev => prev.map(a => a.id === id ? { ...a, status, reviewNotes: notes || a.reviewNotes } : a));
    await adminDb.updateSellerApplicationStatus(id, status, notes);
  };

  const updateDisputeStatus = async (id: string, status: DisputeStatus, resolution?: string) => {
    const orderId = disputes.find(d => d.id === id)?.orderId;
    const err = await adminDb.updateDisputeStatus(id, status, resolution, orderId);
    if (err) { toast.error('Dispute not saved', { description: err }); return false; }
    setDisputes(prev => prev.map(d => d.id === id ? {
      ...d, status, resolution: resolution || d.resolution,
      resolvedAt: ['resolved_buyer', 'resolved_seller', 'closed'].includes(status)
        ? new Date().toLocaleDateString('en-ZW', { day: 'numeric', month: 'short', year: 'numeric' }) : d.resolvedAt,
    } : d));
    // Paying the seller releases the money; refunding the buyer cancels the order
    const change = adminDb.orderAfterDispute(status);
    if (change && orderId) setOrders(prev => prev.map(o => o.id === orderId ? { ...o, ...change } : o));
    toast.success({ resolved_buyer: 'Buyer refunded', resolved_seller: 'Seller paid', under_review: 'Marked as looking into it', open: 'Reopened', closed: 'Closed' }[status]);
    return true;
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

  // Keeps the address in step with the section, and drops any search from the top bar
  const navTo = (id: AdminView) => {
    setView(id);
    if (searchParams.toString() !== `tab=${id}`) setSearchParams({ tab: id }, { replace: true });
  };
  // Opens a row of another section, e.g. an order from a seller's panel
  const openIn = (tab: AdminView, id: string) => { setView(tab); setSearchParams({ tab, open: id }); };
  const openSeller = (id: string | undefined, name: string) => {
    const shop = applications.find(a => a.id === id) ?? applications.find(a => a.businessName === name);
    if (shop) openIn('stores', shop.id); else toast.error(`Couldn't find ${name || 'that shop'} in Sellers`);
  };


  const TH = ({ label }: { label: string }) => (
    <p className="ad-th">{label}</p>
  );

  return (
    <div className="by">

      {/* ── Menu: the same frame as the buyer and seller dashboards (buyer.css).
           On phones it slides in from the menu button in the bar. ── */}
      {menuOpen && <div className="by-scrim" onClick={() => setMenuOpen(false)} />}
      <aside className={`by-side${menuOpen ? ' is-open' : ''}`}>
        <Link to="/" className="by-logo" aria-label="Msika home"><MsikaLogo size="md" /></Link>
        <button type="button" onClick={() => setMenuOpen(false)} className="by-side-close" aria-label="Close the menu"><X aria-hidden="true" /></button>
        <nav aria-label="Dashboard">
          {NAV_GROUPS.map(g => (
            <div key={g.title || 'start'} className="ad-nav-group">
              {g.title && <p>{g.title}</p>}
              {g.items.map(n => (
                <button key={n.id} onClick={() => { navTo(n.id); setMenuOpen(false); window.scrollTo({ top: 0 }); }} className="ad-nav-item" aria-current={view === n.id ? 'page' : undefined}>
                  <n.Icon aria-hidden="true" />
                  <span>{n.label}</span>
                  {!!waiting[n.id] && <span className="ad-count" aria-label={`${waiting[n.id]} waiting`}>{waiting[n.id]}</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="by-side-foot">
          <Link to="/" target="_blank" className="ad-nav-item"><ExternalLink aria-hidden="true" /><span>View the site</span></Link>
        </div>
      </aside>

      <AccountBar side="admin" onMenu={() => setMenuOpen(true)} />

      {/* ── Main ── */}
      <main className="ad-main by-main no-tabs">
      <EyebrowContext.Provider value={NAV_GROUPS.find(g => g.items.some(n => n.id === view))?.title ?? ''}>

        {/* ── OVERVIEW ── */}
        {view === 'overview' && (
          <AdminOverview userName={user.name} applications={applications} orders={orders} users={users}
            disputes={disputes} enquiries={enquiries} stats={platformStats} unreadCount={unreadCount}
            maintenance={savedSettings.maintenance}
            go={(to, filter) => { setView(to); setSearchParams(filter ? { tab: to, filter } : { tab: to }, { replace: true }); }} />
        )}

        {/* ── SELLERS ── */}
        {view === 'stores' && (
          <AdminSellers applications={applications} orders={orders} onOpenOrder={id => openIn('orders', id)}
            onStatus={updateApplicationStatus} />
        )}

        {view === 'products' && <AdminProducts query={searchParams.get('tab') === 'products' ? searchParams.get('q') ?? undefined : undefined} onOpenSeller={p => openSeller(p.sellerId, p.sellerName)} />}
        {view === 'categories' && <AdminCategories />}
        {view === 'enquiries' && <AdminEnquiries query={searchParams.get('tab') === 'enquiries' ? searchParams.get('q') ?? undefined : undefined} enquiries={enquiries} setEnquiries={fn => setEnquiries(fn)} />}

        {/* ── USERS ── */}
        {view === 'users' && (
          <AdminUsers users={users} orders={orders} applications={applications}
            onOpenOrder={id => openIn('orders', id)} onOpenSeller={id => openIn('stores', id)} />
        )}

        {/* ── ORDERS ── */}
        {view === 'orders' && (
          <AdminOrders orders={orders} disputes={disputes} onOpenDispute={id => openIn('disputes', id)}
            onOpenSeller={o => openSeller(o.sellerId, o.seller)} />
        )}

        {/* ── DISPUTES ── */}
        {view === 'disputes' && (
          <AdminDisputes disputes={disputes} orders={orders} onStatus={updateDisputeStatus} onOpenOrder={id => openIn('orders', id)} />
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
                          if (goesToStores) { setView('stores'); setSearchParams({ tab: 'stores', filter: 'pending' }); }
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

      </EyebrowContext.Provider>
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
