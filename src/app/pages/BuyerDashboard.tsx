import React, { useMemo, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import {
  Bell, ChevronRight, FileText, Heart, LayoutGrid, Loader2, MapPin, Package, Phone, Search,
  ShieldCheck, ShoppingBag, Smartphone, Truck, UserRound, Wallet,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useStore, type PlacedOrder, type QuotationRequest, type User } from '../context/StoreContext';
import { ZIM_CITIES } from '../data/mockData';
import { useProducts } from '../../lib/hooks/useProducts';
import { getNotificationDestination } from '../../lib/notificationDestination';
import { MsikaLogo } from '../components/MsikaLogo';
import { PhoneInput, joinPhone, splitPhone } from '../components/PhoneInput';
import { ProductGrid } from '../components/BrowseLayout';
import { BuyerBar, NoteRow, SideProfile, initialsOf } from '../components/BuyerBar';
import { Pill, Tabs, type PillTone } from './admin/ui';
import { useOrderActions } from './Orders';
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
const isDone = (o: PlacedOrder) => o.status !== 'cancelled' && !isOpen(o);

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

/** What delivery needs that sign-up doesn't ask */
const deliveryDetails = (u: User) => [
  { id: 'phone', label: 'Phone number', value: u.phone, Icon: Phone },
  { id: 'address', label: 'Delivery address', value: u.address, Icon: MapPin },
  { id: 'city', label: 'City', value: u.location, Icon: Truck },
];

const STEPS = ['Paid', 'Being prepared', 'On the way', 'Delivered'];
function stepOf(o: PlacedOrder) {
  switch (o.escrowStatus) {
    case 'awaiting_payment': return -1;
    case 'payment_confirmed': case 'funds_held': return 1;
    case 'in_transit': return 2;
    case 'delivery_confirmed': case 'released': return 3;
    default: return 0;
  }
}

/** The order that will reach them soonest, with where it is */
function NextDelivery({ order, onTrack }: { order: PlacedOrder; onTrack: () => void }) {
  const first = firstItemOf(order);
  const at = stepOf(order);
  return (
    <div className="by-next">
      <div className="by-next-top">
        <Thumb src={first?.image} />
        <span><small>{at === 2 ? 'Arriving next' : at < 0 ? 'Waiting for your payment' : 'Up next'}</small><b>{first?.name ?? 'Your order'}</b><small>{first?.sellerName} · {order.deliveryMethod}</small></span>
        <button className="by-textbtn" onClick={onTrack}>Track <ChevronRight aria-hidden="true" /></button>
      </div>
      <ol className="by-steps" aria-label="Order progress">
        {STEPS.map((s, i) => (
          <li key={s} className={i < at ? 'is-done' : i === at ? 'is-now' : ''} aria-current={i === at ? 'step' : undefined}><i aria-hidden="true" />{s}</li>
        ))}
      </ol>
    </div>
  );
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const firstItemOf = (o: PlacedOrder) => o.items[0]?.product;

// ── Small pieces ────────────────────────────────────────────────────────────
function PageHead({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="by-head">
      <div><h1 className="pg-h2">{title}</h1>{sub && <p>{sub}</p>}</div>
      {children && <div className="by-head-end">{children}</div>}
    </div>
  );
}

function Empty({ Icon, title, children, action }: { Icon: React.ElementType; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="by-empty">
      <span><Icon aria-hidden="true" /></span>
      <h2 className="pg-h4">{title}</h2>
      <p>{children}</p>
      {action ?? <Link to="/shop" className="pg-btn pg-btn-sm">Browse the shop</Link>}
    </div>
  );
}

function Thumb({ src }: { src?: string }) {
  return src ? <img className="by-thumb" src={src} alt="" loading="lazy" /> : <span className="by-thumb"><Package aria-hidden="true" /></span>;
}

function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className="by-search">
      <Search aria-hidden="true" />
      <input type="search" value={value} onChange={e => onChange(e.target.value)} placeholder={label} aria-label={label} />
    </label>
  );
}

// ── Orders table ────────────────────────────────────────────────────────────
function OrderRow({ order, compact }: { order: PlacedOrder; compact?: boolean }) {
  const { formatPrice } = useStore();
  const { modals, actions, track } = useOrderActions(order);
  const first = firstItemOf(order);
  const [label, tone] = orderState(order);
  return (
    <div className="by-tr" role="row">
      {modals}
      <div role="cell" className="by-cell-main">
        <Thumb src={first?.image} />
        <span>
          <b>{first?.name ?? 'Order'}</b>
          <small>{order.items.length > 1 ? `+${plural(order.items.length - 1, 'more item')} · ` : ''}{first?.sellerName}</small>
          {!compact && <small className="by-mono">Order #{order.id}</small>}
          <small className="by-sm-only">{order.date} · {formatPrice(order.total)}</small>
        </span>
      </div>
      <div role="cell" className="by-cell-meta">{order.date}{!compact && <small>{order.deliveryMethod}</small>}</div>
      <div role="cell" className="by-cell-meta by-num">{formatPrice(order.total)}</div>
      <div role="cell" className="by-cell-status"><Pill tone={tone}>{label}</Pill></div>
      {!compact && (
        <div role="cell" className="by-cell-act">
          <button className="pg-btn pg-btn-sm" onClick={track}><Package aria-hidden="true" /> Track</button>
          {actions.map(a => (
            <button key={a.id} className="pg-btn pg-btn-line pg-btn-sm" onClick={a.onClick} disabled={a.busy}>
              {a.busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <a.Icon aria-hidden="true" />} {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function OrderTable({ orders, compact }: { orders: PlacedOrder[]; compact?: boolean }) {
  return (
    <div className={`by-table${compact ? ' by-orders-compact' : ' by-orders'}`} role="table" aria-label="Orders">
      <div className="by-tr by-th" role="row">
        <span role="columnheader">Product</span>
        <span role="columnheader">{compact ? 'Placed' : 'Placed and delivery'}</span>
        <span role="columnheader" className="by-num">Total</span>
        <span role="columnheader">Status</span>
        {!compact && <span role="columnheader"><span className="sr-only">Actions</span></span>}
      </div>
      {orders.map(o => <OrderRow key={o.id} order={o} compact={compact} />)}
    </div>
  );
}

// ── Dashboard ───────────────────────────────────────────────────────────────
function Home({ go }: { go: (t: Tab) => void }) {
  const { user, placedOrders, wishlist, quotations, notifications, markNotificationRead, formatPrice } = useStore();
  const [, setParams] = useSearchParams();
  const open = placedOrders.filter(isOpen);
  const moving = open.filter(o => o.escrowStatus === 'in_transit').length;
  const spent = placedOrders.filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + o.total, 0);
  const answered = quotations.filter(q => q.status === 'replied').length;
  const next = [...open].sort((a, b) => stepOf(b) - stepOf(a))[0];
  const details = deliveryDetails(user!);
  const filled = details.filter(d => d.value).length;
  const { products: saved } = useProducts({ ids: wishlist.slice(0, 5), limit: 5, skip: wishlist.length === 0 });

  return (
    <div className="by-grid">
      <section className="by-hero by-span-8">
        <div>
          <p>Welcome back, {user!.name.split(' ')[0]}</p>
          <h1 className="pg-h2">
            {moving ? <><mark>{plural(moving, 'order')}</mark> out for delivery</>
              : open.length ? <><mark>{plural(open.length, 'order')}</mark> being prepared</>
              : placedOrders.length ? <>Ready for <mark>something new?</mark></>
              : <>Find your <mark>first buy</mark></>}
          </h1>
          <p className="by-hero-sub">Your money stays protected until you confirm each delivery.</p>
        </div>
        {next && <NextDelivery order={next} onTrack={() => go('orders')} />}
        <div className="by-hero-act">
          {open.length ? <button className="pg-btn" onClick={() => go('orders')}>Track my orders</button> : <Link to="/shop" className="pg-btn">Browse the shop</Link>}
          <Link to="/trust-center" className="by-textbtn"><ShieldCheck aria-hidden="true" /> How buyer protection works</Link>
        </div>
      </section>

      <section className="by-card by-span-4 by-me">
        <div className="by-me-top">
          {user!.avatar ? <img src={user!.avatar} alt="" className="by-avatar by-avatar-lg" /> : <span className="by-avatar by-avatar-lg" aria-hidden="true">{initialsOf(user!.name)}</span>}
          <span><b>{user!.name}</b><small>{user!.email}</small></span>
        </div>
        <div className="by-meter" role="img" aria-label={`${filled} of ${details.length} delivery details added`}>
          {details.map(d => <i key={d.id} className={d.value ? 'is-on' : ''} />)}
        </div>
        <p className="by-meter-label">{filled === details.length ? <><CheckCircle2 aria-hidden="true" /> Ready for quick checkout</> : `${filled} of ${details.length} delivery details added`}</p>
        <ul className="by-me-list">
          {details.map(({ id, label, value, Icon }) => (
            <li key={id}><i><Icon aria-hidden="true" /></i><span><small>{label}</small>{value ? <b>{value}</b> : <em>Not added yet</em>}</span></li>
          ))}
        </ul>
        <button className="pg-btn pg-btn-line pg-btn-sm by-me-btn" onClick={() => go('profile')}>{filled === details.length ? 'Edit details' : 'Add missing details'}</button>
      </section>

      <div className="by-kpis by-span-12">
        {([
          ['Open orders', open.length, `${placedOrders.length} placed in total`, Package, 'orders'],
          ['Out for delivery', moving, moving ? 'Confirm when it arrives' : 'Nothing on the road', Truck, 'orders'],
          ['Total spent', formatPrice(spent), 'Not counting cancelled orders', Wallet, 'orders'],
          ['Saved', wishlist.length, answered ? `${plural(answered, 'quote')} answered too` : plural(wishlist.length, 'product'), Heart, 'saved'],
        ] as [string, React.ReactNode, string, React.ElementType, Tab][]).map(([label, value, sub, Icon, to]) => (
          <button key={label} className="by-kpi" onClick={() => go(to)}>
            <span className="by-kpi-icon"><Icon aria-hidden="true" /></span>
            <span className="by-kpi-label">{label}</span>
            <span className="by-kpi-value">{value}</span>
            <span className="by-kpi-sub">{sub}</span>
          </button>
        ))}
      </div>

      <section className="by-card by-span-8 by-flush">
        <div className="by-card-head">
          <h2 className="pg-h4">Latest orders</h2>
          {placedOrders.length > 0 && <button className="by-textbtn" onClick={() => go('orders')}>All orders <ChevronRight aria-hidden="true" /></button>}
        </div>
        {placedOrders.length === 0
          ? <Empty Icon={Package} title="No orders yet">When you buy something, you can follow it here from payment to your door.</Empty>
          : <OrderTable orders={placedOrders.slice(0, 5)} compact />}
      </section>

      <section className="by-card by-span-4 by-flush">
        <div className="by-card-head">
          <h2 className="pg-h4">Recent activity</h2>
          {notifications.length > 0 && <button className="by-textbtn" onClick={() => go('notifications')}>See all <ChevronRight aria-hidden="true" /></button>}
        </div>
        {notifications.length === 0
          ? <p className="by-card-note">Order updates and replies from sellers show up here.</p>
          : notifications.slice(0, 4).map(n => (
              <NoteRow key={n.id} n={n} onOpen={() => { markNotificationRead(n.id); const { params } = getNotificationDestination(n, 'buyer'); if (params) setParams(params); }} />
            ))}
      </section>

      {saved.length > 0 && (
        <section className="by-span-12">
          <div className="by-card-head by-bare">
            <h2 className="pg-h4">Saved for later</h2>
            <button className="by-textbtn" onClick={() => go('saved')}>All saved <ChevronRight aria-hidden="true" /></button>
          </div>
          <ProductGrid products={wishlist.flatMap(id => saved.find(p => p.id === id) ?? []).slice(0, 5)} row />
        </section>
      )}
    </div>
  );
}

// ── My orders ───────────────────────────────────────────────────────────────
type OrderFilter = 'all' | 'open' | 'done' | 'cancelled';
const ORDER_FILTERS: Record<OrderFilter, (o: PlacedOrder) => boolean> = {
  all: () => true, open: isOpen, done: isDone, cancelled: o => o.status === 'cancelled',
};

function OrdersTab() {
  const { placedOrders, preOrders, formatPrice } = useStore();
  const [show, setShow] = useState<OrderFilter>('all');
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const list = placedOrders.filter(ORDER_FILTERS[show]).filter(o => !term
    || o.id.toLowerCase().includes(term)
    || o.items.some(i => `${i.product.name} ${i.product.sellerName}`.toLowerCase().includes(term)));

  return (
    <>
      <PageHead title="My orders" sub="Everything you've bought, from payment to delivery.">
        <Link to="/trust-center" className="pg-btn pg-btn-line pg-btn-sm"><ShieldCheck aria-hidden="true" /> Buyer protection</Link>
      </PageHead>
      {placedOrders.length === 0 ? <div className="by-card"><Empty Icon={Package} title="No orders yet">When you buy something, you can follow it here.</Empty></div> : <>
        <div className="by-toolbar">
          <Tabs value={show} onChange={setShow} items={(['all', 'open', 'done', 'cancelled'] as OrderFilter[]).map(id => ({
            id, label: { all: 'All', open: 'Open', done: 'Delivered', cancelled: 'Cancelled' }[id], count: placedOrders.filter(ORDER_FILTERS[id]).length,
          }))} />
          <SearchBox value={q} onChange={setQ} label="Search orders" />
        </div>
        <section className="by-card by-flush">
          {list.length ? <OrderTable orders={list} /> : <p className="by-card-note">No orders match.</p>}
        </section>
      </>}

      {preOrders.length > 0 && (
        <section className="by-card by-flush">
          <div className="by-card-head"><h2 className="pg-h4">Deposits paid</h2></div>
          <div className="by-table by-deposits" role="table" aria-label="Deposits paid">
            <div className="by-tr by-th" role="row">
              <span role="columnheader">Product</span><span role="columnheader">Paid on</span>
              <span role="columnheader" className="by-num">Deposit</span><span role="columnheader" className="by-num">Left to pay</span><span role="columnheader">Status</span>
            </div>
            {preOrders.map(p => (
              <div key={p.id} className="by-tr" role="row">
                <div role="cell" className="by-cell-main"><Thumb src={p.productImage} /><span><b>{p.productName}</b><small>{p.sellerName}</small><small className="by-sm-only">{formatPrice(p.remainingAmount)} left to pay</small></span></div>
                <div role="cell" className="by-cell-meta">{p.date}</div>
                <div role="cell" className="by-cell-meta by-num">{formatPrice(p.depositAmount)}</div>
                <div role="cell" className="by-cell-meta by-num">{formatPrice(p.remainingAmount)}</div>
                <div role="cell" className="by-cell-status"><Pill tone={p.status === 'ready' ? 'blue' : p.status === 'paid_full' ? 'green' : p.status === 'cancelled' ? 'grey' : 'yellow'}>
                  {{ deposit_paid: 'Deposit paid', ready: 'Ready to collect', paid_full: 'Paid in full', cancelled: 'Cancelled' }[p.status]}
                </Pill></div>
              </div>
            ))}
          </div>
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
      <PageHead title="Saved" sub={wishlist.length ? `${plural(wishlist.length, 'product')} you tapped the heart on.` : 'Products you tapped the heart on.'}>
        <Link to="/shop" className="pg-btn pg-btn-line pg-btn-sm"><ShoppingBag aria-hidden="true" /> Keep shopping</Link>
      </PageHead>
      {saved.length ? <ProductGrid products={saved} />
        : loading && wishlist.length ? <div className="min-h-60" aria-busy="true" />
        : <div className="by-card"><Empty Icon={Heart} title="Nothing saved yet">Tap the heart on any product to keep it here.</Empty></div>}
    </>
  );
}

// ── Quotes ──────────────────────────────────────────────────────────────────
type QuoteFilter = 'all' | 'pending' | 'replied' | 'closed';
const QUOTE_FILTERS: Record<QuoteFilter, (q: QuotationRequest) => boolean> = {
  all: () => true, pending: q => q.status === 'pending', replied: q => q.status === 'replied', closed: q => q.status === 'accepted' || q.status === 'declined',
};

function QuotesTab() {
  const { quotations, formatPrice } = useStore();
  const [show, setShow] = useState<QuoteFilter>('all');
  const list = quotations.filter(QUOTE_FILTERS[show]);
  return (
    <>
      <PageHead title="Quotes" sub="Prices you've asked sellers for, and what they said." />
      {quotations.length === 0 ? <div className="by-card"><Empty Icon={FileText} title="No quotes yet">Buying in bulk? Ask for a quote on the product's page and the seller's answer shows up here.</Empty></div> : <>
        <div className="by-toolbar">
          <Tabs value={show} onChange={setShow} items={(['all', 'pending', 'replied', 'closed'] as QuoteFilter[]).map(id => ({
            id, label: { all: 'All', pending: 'Waiting', replied: 'Replied', closed: 'Closed' }[id], count: quotations.filter(QUOTE_FILTERS[id]).length,
          }))} />
        </div>
        <section className="by-card by-flush">
          {list.length === 0 ? <p className="by-card-note">No quotes here.</p> : (
            <div className="by-table by-quotes" role="table" aria-label="Quotes">
              <div className="by-tr by-th" role="row">
                <span role="columnheader">Product</span><span role="columnheader">Quantity</span><span role="columnheader">Asked on</span>
                <span role="columnheader" className="by-num">Seller's price</span><span role="columnheader">Status</span><span role="columnheader"><span className="sr-only">Actions</span></span>
              </div>
              {list.map(q => {
                const [label, tone] = QUOTE_STATE[q.status];
                return (
                  <div key={q.id} className="by-tr" role="row">
                    <div role="cell" className="by-cell-main"><Thumb src={q.productImage} /><span><b>{q.productName}</b><small>{q.sellerName || 'Seller'}</small><small className="by-sm-only">{q.quantity} · {q.date}</small></span></div>
                    <div role="cell" className="by-cell-meta">{q.quantity}</div>
                    <div role="cell" className="by-cell-meta">{q.date}</div>
                    <div role="cell" className="by-cell-meta by-num">{q.offeredPrice !== undefined ? formatPrice(q.offeredPrice) : <span className="by-dim">Not yet</span>}</div>
                    <div role="cell" className="by-cell-status"><Pill tone={tone}>{label}</Pill></div>
                    <div role="cell" className="by-cell-act">
                      {q.productId ? <Link className="pg-btn pg-btn-line pg-btn-sm" to={`/product/${q.productId}`}>View product</Link> : <span className="by-dim">Product removed</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </>}
    </>
  );
}

// ── My details ──────────────────────────────────────────────────────────────
function DetailsTab() {
  const { user, updateProfile } = useStore();
  const initial = useMemo(() => {
    const [phoneCode, phoneNo] = splitPhone(user!.phone);
    const [payCode, payNo] = splitPhone(user!.preferredPayment || '');
    return { name: user!.name, phoneCode, phoneNo, address: user!.address || '', city: user!.location || '', payCode, payNo };
  }, [user]);
  const [f, setF] = useState(initial);
  const [nameError, setNameError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof f>) => setF(x => ({ ...x, ...patch }));
  const changed = (Object.keys(f) as (keyof typeof f)[]).some(k => f[k] !== initial[k]);
  // Keep a city saved before this list existed
  const cities = f.city && !ZIM_CITIES.includes(f.city) ? [f.city, ...ZIM_CITIES] : ZIM_CITIES;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim()) { setNameError('Enter your name'); document.getElementById('by-name')?.focus(); return; }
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
    <form noValidate onSubmit={save}>
      <PageHead title="My details" sub="We fill these in at checkout for you. Sellers only see them when you order from them." />
      <div className="by-forms">
        <section className="by-card">
          <div className="by-form-head"><span><UserRound aria-hidden="true" /></span><div><h2 className="pg-h4">About you</h2><p>How sellers and drivers will greet you.</p></div></div>
          <div className="by-field">
            <label htmlFor="by-name">Your name</label>
            <input id="by-name" className="pg-input" autoComplete="name" value={f.name} aria-invalid={!!nameError} aria-describedby={nameError ? 'by-name-e' : undefined}
              onChange={e => { set({ name: e.target.value }); setNameError(''); }} />
            {nameError && <p id="by-name-e" className="by-error">{nameError}</p>}
          </div>
          <div className="by-field">
            <label htmlFor="by-email">Email address</label>
            <input id="by-email" className="pg-input" value={user!.email || ''} disabled aria-describedby="by-email-h" />
            <p id="by-email-h" className="by-hint">You log in with this email, so it can't be changed here.</p>
          </div>
        </section>

        <section className="by-card">
          <div className="by-form-head"><span><Smartphone aria-hidden="true" /></span><div><h2 className="pg-h4">Contact and payment</h2><p>For delivery calls and mobile money.</p></div></div>
          <div className="by-field" role="group" aria-labelledby="by-phone">
            <p id="by-phone" className="by-label">Phone number</p>
            <PhoneInput code={f.phoneCode} onCodeChange={v => set({ phoneCode: v })} number={f.phoneNo} onNumberChange={v => set({ phoneNo: v })} inputClassName="py-3" />
            <p className="by-hint">The seller or driver calls this number.</p>
          </div>
          <div className="by-field" role="group" aria-labelledby="by-pay">
            <p id="by-pay" className="by-label">Mobile money number <span className="by-dim">(optional)</span></p>
            <PhoneInput code={f.payCode} onCodeChange={v => set({ payCode: v })} number={f.payNo} onNumberChange={v => set({ payNo: v })} inputClassName="py-3" />
            <p className="by-hint">Only if you pay from a different number.</p>
          </div>
        </section>

        <section className="by-card">
          <div className="by-form-head"><span><MapPin aria-hidden="true" /></span><div><h2 className="pg-h4">Delivery</h2><p>Where your orders should go.</p></div></div>
          <div className="by-field">
            <label htmlFor="by-address">Street address</label>
            <input id="by-address" className="pg-input" autoComplete="street-address" placeholder="22 Samora Machel Ave, Avondale" value={f.address} onChange={e => set({ address: e.target.value })} />
            <p className="by-hint">House number, street and suburb.</p>
          </div>
          <div className="by-field">
            <label htmlFor="by-city">City</label>
            <select id="by-city" className="pg-input" value={f.city} onChange={e => set({ city: e.target.value })}>
              <option value="">Choose your city</option>
              {cities.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
        </section>
      </div>

      <div className={`by-savebar${changed ? ' is-on' : ''}`}>
        <p>{changed ? 'You have changes that aren\'t saved yet.' : 'Everything is saved.'}</p>
        <div>
          {changed && <button type="button" className="pg-btn pg-btn-line pg-btn-sm" onClick={() => { setF(initial); setNameError(''); }}>Undo changes</button>}
          <button type="submit" className="pg-btn pg-btn-sm" disabled={busy || !changed}>{busy && <Loader2 className="animate-spin" aria-hidden="true" />}Save details</button>
        </div>
      </div>
    </form>
  );
}

// ── Notifications ───────────────────────────────────────────────────────────
function NotificationsTab() {
  const { notifications, unreadCount, markAllRead, markNotificationRead } = useStore();
  const [, setParams] = useSearchParams();
  const [show, setShow] = useState<'all' | 'unread'>('all');
  const list = show === 'unread' ? notifications.filter(n => !n.read) : notifications;
  return (
    <>
      <PageHead title="Notifications" sub="Updates on your orders and quotes.">
        {unreadCount > 0 && <button className="pg-btn pg-btn-line pg-btn-sm" onClick={markAllRead}>Mark all read</button>}
      </PageHead>
      {notifications.length === 0 ? <div className="by-card"><Empty Icon={Bell} title="All quiet">Order updates and messages show up here.</Empty></div> : <>
        <div className="by-toolbar"><Tabs value={show} onChange={setShow} items={[{ id: 'all', label: 'All', count: notifications.length }, { id: 'unread', label: 'Unread', count: unreadCount }]} /></div>
        <section className="by-card by-flush">
          {list.length === 0 ? <p className="by-card-note">You've read everything.</p>
            : list.map(n => <NoteRow key={n.id} n={n} onOpen={() => { markNotificationRead(n.id); const { params } = getNotificationDestination(n, 'buyer'); if (params) setParams(params); }} />)}
        </section>
      </>}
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
        <SideProfile picture={user.avatar} name={user.name} detail={user.email || user.phone}
          status="Buyer protection on" tone="live"
          link={{ label: 'Edit my details', onClick: () => go('profile') }} />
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
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}><span><Icon aria-hidden="true" />{!!badge[id] && <b>{badge[id]}</b>}</span>{short}</button>
        ))}
      </nav>
    </div>
  );
}
