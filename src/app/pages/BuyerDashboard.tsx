import React, { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { Bell, ChevronRight, FileText, Heart, LayoutGrid, Loader2, Package, ShoppingBag, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { useStore, type PlacedOrder, type QuotationRequest, type User } from '../context/StoreContext';
import { ZIM_CITIES } from '../data/mockData';
import { useProducts } from '../../lib/hooks/useProducts';
import { getNotificationDestination } from '../../lib/notificationDestination';
import { MsikaLogo } from '../components/MsikaLogo';
import { PhoneInput, joinPhone, splitPhone } from '../components/PhoneInput';
import { ProductGrid } from '../components/BrowseLayout';
import { BuyerBar, NoteRow } from '../components/BuyerBar';
import { Pill, SectionHead, Tabs, type PillTone } from './admin/ui';
import { PlacedOrderCard } from './Orders';
import '../../styles/admin.css';
import '../../styles/buyer.css';

type Tab = 'home' | 'orders' | 'saved' | 'quotes' | 'profile' | 'notifications';

const NAV: { id: Tab; label: string; short: string; Icon: React.ElementType }[] = [
  { id: 'home',    label: 'Dashboard',  short: 'Home',    Icon: LayoutGrid },
  { id: 'orders',  label: 'My orders',  short: 'Orders',  Icon: Package },
  { id: 'saved',   label: 'Saved',      short: 'Saved',   Icon: Heart },
  { id: 'quotes',  label: 'Quotes',     short: 'Quotes',  Icon: FileText },
  { id: 'profile', label: 'My details', short: 'Details', Icon: UserRound },
];

const isOpen = (o: PlacedOrder) => o.status !== 'cancelled' && o.status !== 'delivered' && o.escrowStatus !== 'released';

function orderState(o: PlacedOrder): [string, PillTone] {
  if (o.status === 'cancelled') return ['Cancelled', 'grey'];
  switch (o.escrowStatus) {
    case 'awaiting_payment': return ['Awaiting payment', 'yellow'];
    case 'in_transit': return ['Out for delivery', 'blue'];
    case 'disputed': return ['Under dispute', 'red'];
    case 'delivery_confirmed': case 'released': return ['Delivered', 'green'];
    default: return ['Seller processing', 'yellow'];
  }
}

const QUOTE_STATE: Record<QuotationRequest['status'], [string, PillTone]> = {
  pending: ['Waiting for a reply', 'yellow'], replied: ['Seller replied', 'blue'], accepted: ['Accepted', 'green'], declined: ['Declined', 'red'],
};

/** What delivery needs that sign-up doesn't ask. */
const missingDetails = (u: User) => [
  !u.phone && { id: 'phone', label: 'Phone number', why: 'So the seller or driver can reach you' },
  !u.address && { id: 'address', label: 'Delivery address', why: 'Filled in for you at checkout' },
  !u.location && { id: 'city', label: 'City', why: 'So sellers know how far to deliver' },
].filter((x): x is { id: string; label: string; why: string } => !!x);

function Empty({ Icon, title, children }: { Icon: React.ElementType; title: string; children: React.ReactNode }) {
  return (
    <div className="ad-card by-empty">
      <Icon aria-hidden="true" />
      <h3 className="pg-h3">{title}</h3>
      <p>{children}</p>
      <Link to="/shop" className="pg-btn pg-btn-sm">Browse the shop</Link>
    </div>
  );
}

function Thumb({ src }: { src?: string }) {
  return src ? <img src={src} alt="" loading="lazy" /> : <span className="by-noimg"><Package aria-hidden="true" /></span>;
}

// ── Dashboard ───────────────────────────────────────────────────────────────
function Home({ go }: { go: (t: Tab) => void }) {
  const { user, placedOrders, wishlist, quotations, formatPrice } = useStore();
  const open = placedOrders.filter(isOpen);
  const moving = open.filter(o => o.escrowStatus === 'in_transit').length;
  const answered = quotations.filter(q => q.status === 'replied').length;
  const missing = missingDetails(user!);
  const count = (n: number) => `${n} ${n === 1 ? 'order' : 'orders'}`;

  return (
    <>
      <section className="by-hero">
        <div>
          <p>Welcome back, {user!.name.split(' ')[0]}</p>
          <h1 className="pg-h2">
            {moving ? <><mark>{count(moving)}</mark> out for delivery</>
              : open.length ? <><mark>{count(open.length)}</mark> being prepared</>
              : placedOrders.length ? <>Ready for <mark>something new?</mark></>
              : <>Find your <mark>first buy</mark></>}
          </h1>
        </div>
        {open.length ? <button className="pg-btn" onClick={() => go('orders')}>Track my orders</button> : <Link to="/shop" className="pg-btn">Browse the shop</Link>}
      </section>

      {(placedOrders.length > 0 || wishlist.length > 0 || quotations.length > 0) && (
        <div className="ad-kpis">
          {([
            ['Open orders', open.length, `${placedOrders.length} in total`, 'orders'],
            ['Saved', wishlist.length, wishlist.length === 1 ? 'product' : 'products', 'saved'],
            ['Quotes', quotations.length, answered ? `${answered} answered` : 'requested', 'quotes'],
          ] as [string, number, string, Tab][]).map(([label, n, sub, to]) => (
            <button key={label} className="ad-kpi text-left" onClick={() => go(to)}>
              <span className="ad-kpi-label">{label}</span><span className="ad-kpi-value">{n}</span><span className="ad-kpi-sub">{sub}</span>
            </button>
          ))}
        </div>
      )}

      <div className={missing.length ? 'ad-split' : ''}>
        <section className="ad-card">
          <div className="by-sec-head">
            <h2 className="pg-h3">Latest orders</h2>
            {placedOrders.length > 0 && <button className="by-textbtn" onClick={() => go('orders')}>See all</button>}
          </div>
          {placedOrders.length === 0 ? <p className="text-gray-600 py-4">When you buy something, you can follow it here from payment to your door.</p> : (
            <ul className="by-rows">
              {placedOrders.slice(0, 4).map(o => {
                const first = o.items[0]?.product;
                const [label, tone] = orderState(o);
                return (
                  <li key={o.id}>
                    <button className="by-row" onClick={() => go('orders')}>
                      <Thumb src={first?.image} />
                      <span className="by-row-text"><b>{first?.name ?? 'Order'}{o.items.length > 1 && ` +${o.items.length - 1} more`}</b><small>{o.date}</small></span>
                      <span className="by-row-end">{formatPrice(o.total)}<Pill tone={tone}>{label}</Pill></span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {missing.length > 0 && (
          <section className="ad-card">
            <h2 className="pg-h3">Finish your details</h2>
            <p className="text-sm text-gray-600 mt-1 mb-2">Add these once and checkout is quicker.</p>
            {missing.map(m => (
              <button key={m.id} className="by-todo" onClick={() => go('profile')}>
                <i aria-hidden="true" /><span><b>{m.label}</b><small>{m.why}</small></span><ChevronRight aria-hidden="true" />
              </button>
            ))}
          </section>
        )}
      </div>
    </>
  );
}

// ── My orders ───────────────────────────────────────────────────────────────
function OrdersTab() {
  const { placedOrders, preOrders, formatPrice } = useStore();
  const [show, setShow] = useState<'open' | 'past'>(() => placedOrders.length > 0 && !placedOrders.some(isOpen) ? 'past' : 'open');
  const open = placedOrders.filter(isOpen);
  const past = placedOrders.filter(o => !isOpen(o));
  const list = show === 'open' ? open : past;
  return (
    <>
      <SectionHead title="My orders" sub="Follow everything you've bought, from payment to delivery." />
      {placedOrders.length === 0 ? <Empty Icon={Package} title="No orders yet">When you buy something, you can follow it here.</Empty> : <>
        <div className="ad-toolbar"><Tabs value={show} onChange={setShow} items={[{ id: 'open', label: 'Open', count: open.length }, { id: 'past', label: 'Past', count: past.length }]} /></div>
        {list.length === 0 && <p className="ad-card text-gray-600">{show === 'open' ? 'No open orders right now.' : 'No past orders yet.'}</p>}
        <div className="space-y-3">{list.map(o => <PlacedOrderCard key={o.id} order={o} />)}</div>
      </>}
      {preOrders.length > 0 && (
        <section className="ad-card mt-5">
          <h2 className="pg-h3">Deposits paid</h2>
          <ul className="by-rows">
            {preOrders.map(p => (
              <li key={p.id} className="by-row">
                <Thumb src={p.productImage} />
                <span className="by-row-text"><b>{p.productName}</b><small>{p.sellerName} · {p.date}</small></span>
                <span className="by-row-end">{formatPrice(p.depositAmount)}<small className="text-sm font-normal text-gray-600">{formatPrice(p.remainingAmount)} left to pay</small></span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

// ── Saved ───────────────────────────────────────────────────────────────────
function SavedTab() {
  const { wishlist } = useStore();
  const { products, loading } = useProducts({ ids: wishlist, limit: wishlist.length, skip: wishlist.length === 0 });
  const saved = wishlist.flatMap(id => products.find(p => p.id === id) ?? []);
  return (
    <>
      <SectionHead title="Saved" sub="Products you tapped the heart on." />
      {saved.length ? <ProductGrid products={saved} />
        : loading && wishlist.length ? <div className="min-h-60" aria-busy="true" />
        : <Empty Icon={Heart} title="Nothing saved yet">Tap the heart on any product to keep it here.</Empty>}
    </>
  );
}

// ── Quotes ──────────────────────────────────────────────────────────────────
function QuotesTab() {
  const { quotations, formatPrice } = useStore();
  return (
    <>
      <SectionHead title="Quotes" sub="Prices you've asked sellers for, and what they said." />
      {quotations.length === 0 ? <Empty Icon={FileText} title="No quotes yet">Buying in bulk? Ask for a quote on the product's page and the seller's answer shows up here.</Empty> : (
        <ul className="ad-card by-rows">
          {quotations.map(q => {
            const [label, tone] = QUOTE_STATE[q.status];
            return (
              <li key={q.id}>
                <Link to={q.productId ? `/product/${q.productId}` : '/shop'} className="by-row">
                  <Thumb src={q.productImage} />
                  <span className="by-row-text"><b>{q.productName}</b><small>{q.quantity} from {q.sellerName || 'the seller'} · {q.date}</small></span>
                  <span className="by-row-end">{q.offeredPrice !== undefined && formatPrice(q.offeredPrice)}<Pill tone={tone}>{label}</Pill></span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

// ── My details ──────────────────────────────────────────────────────────────
function DetailsTab() {
  const { user, updateProfile } = useStore();
  const [phoneCode, phoneNo] = splitPhone(user!.phone);
  const [payCode, payNo] = splitPhone(user!.preferredPayment || '');
  const [f, setF] = useState({ name: user!.name, phoneCode, phoneNo, address: user!.address || '', city: user!.location || '', payCode, payNo });
  const [nameError, setNameError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof f>) => setF(x => ({ ...x, ...patch }));
  // Keep a city saved before this list existed
  const cities = f.city && !ZIM_CITIES.includes(f.city) ? [f.city, ...ZIM_CITIES] : ZIM_CITIES;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim()) { setNameError('Enter your name'); return; }
    setBusy(true);
    const ok = await updateProfile({
      name: f.name.trim(), phone: joinPhone(f.phoneCode, f.phoneNo), address: f.address.trim(),
      location: f.city, preferredPayment: joinPhone(f.payCode, f.payNo),
    });
    setBusy(false);
    if (ok) toast.success('Your details are saved');
    else toast.error("Your details weren't saved", { description: 'Check your connection and try again.' });
  };

  return (
    <>
      <SectionHead title="My details" sub="We use these to fill in checkout for you. Sellers only see them when you order." />
      <form className="ad-card" noValidate onSubmit={save}>
        <div className="by-form">
          <div className="by-form-2">
            <div>
              <label htmlFor="by-name">Your name</label>
              <input id="by-name" className="pg-input" autoComplete="name" value={f.name} aria-invalid={!!nameError} onChange={e => { set({ name: e.target.value }); setNameError(''); }} />
              {nameError && <p className="text-sm text-red-600 mt-1">{nameError}</p>}
            </div>
            <div>
              <label htmlFor="by-email">Email address</label>
              <input id="by-email" className="pg-input" value={user!.email || ''} disabled aria-describedby="by-email-h" />
              <p id="by-email-h" className="by-hint">You log in with this email.</p>
            </div>
          </div>
          <div role="group" aria-labelledby="by-phone">
            <p id="by-phone" className="by-label">Phone number</p>
            <PhoneInput code={f.phoneCode} onCodeChange={v => set({ phoneCode: v })} number={f.phoneNo} onNumberChange={v => set({ phoneNo: v })} inputClassName="py-3" />
            <p className="by-hint">So the seller or driver can reach you.</p>
          </div>
          <div className="by-form-2">
            <div>
              <label htmlFor="by-address">Delivery address</label>
              <input id="by-address" className="pg-input" autoComplete="street-address" placeholder="22 Samora Machel Ave" value={f.address} onChange={e => set({ address: e.target.value })} />
            </div>
            <div>
              <label htmlFor="by-city">City</label>
              <select id="by-city" className="pg-input" value={f.city} onChange={e => set({ city: e.target.value })}>
                <option value="">Choose your city</option>
                {cities.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div role="group" aria-labelledby="by-pay">
            <p id="by-pay" className="by-label">Mobile money number (optional)</p>
            <PhoneInput code={f.payCode} onCodeChange={v => set({ payCode: v })} number={f.payNo} onNumberChange={v => set({ payNo: v })} inputClassName="py-3" />
            <p className="by-hint">Only if you pay from a different number.</p>
          </div>
          <div><button type="submit" className="pg-btn" disabled={busy}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}Save details</button></div>
        </div>
      </form>
    </>
  );
}

// ── Notifications (opened from the bell) ────────────────────────────────────
function NotificationsTab() {
  const { notifications, unreadCount, markAllRead, markNotificationRead } = useStore();
  const [, setParams] = useSearchParams();
  return (
    <>
      <SectionHead title="Notifications" sub="Updates on your orders and quotes."
        action={unreadCount > 0 ? <button className="pg-btn pg-btn-line pg-btn-sm" onClick={markAllRead}>Mark all read</button> : undefined} />
      {notifications.length === 0 ? <Empty Icon={Bell} title="All quiet">Order updates and messages show up here.</Empty> : (
        <div className="ad-card" style={{ padding: 0, overflow: 'hidden' }}>
          {notifications.map(n => <NoteRow key={n.id} n={n} onOpen={() => { markNotificationRead(n.id); const { params } = getNotificationDestination(n, 'buyer'); if (params) setParams(params); }} />)}
        </div>
      )}
    </>
  );
}

export function BuyerDashboard() {
  const { user, authLoading, placedOrders, quotations } = useStore();
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab');
  const tab: Tab = asked === 'notifications' ? asked : NAV.find(n => n.id === asked)?.id ?? 'home';

  if (!user) return authLoading ? <div className="min-h-screen" aria-busy="true" /> : <Navigate to="/login" replace />;

  const go = (id: Tab) => { setParams(id === 'home' ? {} : { tab: id }); window.scrollTo({ top: 0 }); };
  const badge: Partial<Record<Tab, number>> = {
    orders: placedOrders.filter(isOpen).length,
    quotes: quotations.filter(q => q.status === 'replied').length,
  };

  return (
    <div className="by pg-compact">
      <aside className="by-side">
        <Link to="/" className="by-logo" aria-label="Msika home"><MsikaLogo size="md" /></Link>
        <nav aria-label="Your account">
          {NAV.map(({ id, label, Icon }) => (
            <button key={id} className="ad-nav-item" aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>
              <Icon aria-hidden="true" /><span>{label}</span>{!!badge[id] && <span className="ad-count">{badge[id]}</span>}
            </button>
          ))}
        </nav>
        <div className="by-side-foot"><Link to="/shop" className="ad-nav-item"><ShoppingBag aria-hidden="true" /><span>Keep shopping</span></Link></div>
      </aside>

      <BuyerBar />

      <main className="by-main">
        {tab === 'home' && <Home go={go} />}
        {tab === 'orders' && <OrdersTab />}
        {tab === 'saved' && <SavedTab />}
        {tab === 'quotes' && <QuotesTab />}
        {tab === 'profile' && <DetailsTab key={user.id} />}
        {tab === 'notifications' && <NotificationsTab />}
      </main>

      <nav className="by-tabs" aria-label="Your account">
        {NAV.map(({ id, short, Icon }) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}><span><Icon aria-hidden="true" /></span>{short}</button>
        ))}
      </nav>
    </div>
  );
}
