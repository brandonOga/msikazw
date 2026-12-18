import React, { useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  AlertTriangle, Bell, CheckCircle2, ChevronRight, ExternalLink, Inbox, Info,
  Store, Wrench, ShoppingBag, UserPlus, MessageSquare,
} from 'lucide-react';
import type { SellerApplicationData, Dispute } from '../../data/mockData';
import type { AdminOrder, AdminUser, PlatformStats } from '../../../lib/db/admin';
import type { Enquiry } from '../../../lib/db/enquiries';
import { isSupabaseConfigured } from '../../../lib/supabase';
import { useCategories } from '../../../lib/categories';
import { Pill, SectionHead, type PillTone } from './ui';
import { WeekChart } from './WeekChart';
import { change, daysAgo, initials, money, timeAgo, weekLabels, weekly, type Change, type Weekly } from './overviewStats';

type Go = 'stores' | 'enquiries' | 'disputes' | 'notifications' | 'settings' | 'orders' | 'users' | 'products' | 'categories';

const REASONS: Record<string, string> = {
  not_received: 'Item not received', wrong_item: 'Wrong item sent', damaged: 'Item damaged',
  not_as_described: 'Not as described', other: 'Other problem',
};

function greeting(name?: string) {
  const h = new Date().getHours();
  const part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const first = name?.trim().split(' ')[0];
  return first ? `${part}, ${first}` : part;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Delta({ c, neutral }: { c: Change; neutral?: boolean }) {
  const arrow = c.dir === 'up' ? '▲' : c.dir === 'down' ? '▼' : '';
  const tone = neutral || c.dir === 'flat' || c.dir === 'new' ? 'is-flat' : c.dir === 'up' ? 'is-up' : 'is-down';
  return <span className={`ad-delta ${tone}`}>{arrow && <span aria-hidden="true">{arrow} </span>}{c.dir === 'down' ? 'down ' : c.dir === 'up' ? 'up ' : ''}{c.text}</span>;
}

export function AdminOverview({
  userName, applications, orders, users, disputes, enquiries, stats, unreadCount, maintenance, go,
}: {
  userName?: string;
  applications: SellerApplicationData[];
  orders: AdminOrder[];
  users: AdminUser[];
  disputes: Dispute[];
  enquiries: Enquiry[];
  stats: PlatformStats | null;
  unreadCount: number;
  maintenance: boolean;
  go: (to: Go, filter?: string) => void;
}) {
  const liveCategories = useCategories().length;
  const labels = useMemo(() => weekLabels(), []);

  const pending   = applications.filter(a => a.status === 'pending');
  const approved  = applications.filter(a => a.status === 'approved').length;
  const newMsgs   = enquiries.filter(e => e.status === 'new');
  const openCases = disputes.filter(d => d.status === 'open' || d.status === 'under_review');

  const week = useMemo(() => {
    const placed = orders.filter(o => o.status !== 'cancelled');
    return {
      sales:     weekly(placed, o => o.createdIso, o => o.amount),
      orders:    weekly(orders, o => o.createdIso),
      users:     weekly(users, u => u.createdIso),
      sellers:   weekly(applications, a => a.submittedIso),
      enquiries: weekly(enquiries, e => e.createdAt),
    };
  }, [orders, users, applications, enquiries]);

  // ── Key numbers ──
  const kpis: { label: string; value: string; sub: string; foot: React.ReactNode }[] = [
    { label: 'Sales', value: money(stats?.totalRevenue ?? 0), sub: 'All orders, all time',
      foot: <><b>{money(week.sales.curTotal)}</b> this week · <Delta c={change(week.sales)} /></> },
    { label: 'Orders', value: (stats?.totalOrders ?? orders.length).toLocaleString(), sub: 'Placed on Msika',
      foot: <><b>{week.orders.curTotal}</b> this week · <Delta c={change(week.orders)} /></> },
    { label: 'Sellers', value: String(stats?.approvedSellers ?? approved), sub: 'Shops open now',
      foot: pending.length ? <span className="ad-delta is-warn">{plural(pending.length, 'waiting', 'waiting')} for review</span> : 'None waiting for review' },
    { label: 'Products', value: (stats?.activeListings ?? 0).toLocaleString(), sub: 'In stock now',
      foot: `${plural(liveCategories, 'category', 'categories')} live` },
    { label: 'Users', value: users.length.toLocaleString(), sub: 'Buyers, sellers and admins',
      foot: <><b>{week.users.curTotal}</b> joined this week</> },
  ];

  // ── Needs attention: only what is actually waiting ──
  const oldestMsg = Math.max(0, ...newMsgs.map(e => daysAgo(e.createdAt) ?? 0));
  const attention: { key: string; Icon: React.ElementType; title: string; sub: string; pill: string; tone: PillTone; onClick: () => void }[] = [];
  if (maintenance) attention.push({ key: 'maint', Icon: Wrench, title: 'Maintenance mode is on',
    sub: 'Shoppers see a "back soon" page instead of the shop', pill: 'Turn off', tone: 'red', onClick: () => go('settings') });
  if (openCases.length) attention.push({ key: 'disputes', Icon: AlertTriangle, title: plural(openCases.length, 'open dispute', 'open disputes'),
    sub: 'The payment stays held until you decide', pill: 'Step in', tone: 'red', onClick: () => go('disputes') });
  if (newMsgs.length) attention.push({ key: 'enq', Icon: Inbox, title: plural(newMsgs.length, 'new enquiry', 'new enquiries'),
    sub: oldestMsg >= 1 ? `Oldest sent ${oldestMsg === 1 ? 'yesterday' : `${oldestMsg} days ago`}` : 'All sent today',
    pill: 'Reply', tone: oldestMsg >= 2 ? 'red' : 'yellow', onClick: () => go('enquiries') });
  if (pending.length) attention.push({ key: 'sellers', Icon: Store, title: plural(pending.length, 'seller waiting for review', 'sellers waiting for review'),
    sub: pending.slice(0, 2).map(a => a.businessName).join(', ') + (pending.length > 2 ? ` and ${pending.length - 2} more` : ''),
    pill: 'Review', tone: 'yellow', onClick: () => go('stores', 'pending') });
  if (unreadCount) attention.push({ key: 'notifs', Icon: Bell, title: plural(unreadCount, 'unread notification', 'unread notifications'),
    sub: 'New sellers, orders and system alerts', pill: 'View', tone: 'grey', onClick: () => go('notifications') });

  // ── Recent activity across the site ──
  type Event = { key: string; who: string; text: React.ReactNode; sub: string; iso?: string; to: Go };
  const activity: Event[] = [
    ...applications.map(a => ({ key: `a${a.id}`, who: a.sellerName, iso: a.submittedIso, to: 'stores' as Go,
      text: <><b>{a.sellerName}</b> applied to open <b>{a.businessName}</b></>, sub: [a.category, a.city].filter(Boolean).join(' · ') })),
    ...orders.map(o => ({ key: `o${o.id}`, who: o.buyer, iso: o.createdIso, to: 'orders' as Go,
      text: <><b>{o.buyer}</b> placed an order of <b>{money(o.amount)}</b></>, sub: `Order #${o.id.slice(0, 8)}` })),
    ...enquiries.map(e => ({ key: `e${e.id}`, who: e.name, iso: e.createdAt, to: 'enquiries' as Go,
      text: <><b>{e.name}</b> sent a message about <b>{e.topic}</b></>, sub: e.message.slice(0, 80) })),
    ...disputes.map(d => ({ key: `d${d.id}`, who: d.buyerName, iso: d.createdIso, to: 'disputes' as Go,
      text: <><b>{d.buyerName}</b> opened a dispute</>, sub: REASONS[d.reason] ?? 'Problem with an order' })),
    ...users.filter(u => u.role !== 'admin').map(u => ({ key: `u${u.id}`, who: u.name, iso: u.createdIso, to: 'users' as Go,
      text: <><b>{u.name}</b> joined as a {u.role}</>, sub: u.city || u.email })),
  ].filter(e => e.iso && !isNaN(new Date(e.iso).getTime()))
    .sort((a, b) => new Date(b.iso!).getTime() - new Date(a.iso!).getTime())
    .slice(0, 6);

  // ── Chart tabs ──
  const metrics: { id: string; label: string; w: Weekly; fmt: (n: number) => string; total: string }[] = [
    { id: 'sales', label: 'Sales', w: week.sales, fmt: money, total: money(week.sales.curTotal) },
    { id: 'orders', label: 'Orders', w: week.orders, fmt: n => n.toLocaleString(), total: String(week.orders.curTotal) },
    { id: 'users', label: 'New users', w: week.users, fmt: n => n.toLocaleString(), total: String(week.users.curTotal) },
  ];
  const [metric, setMetric] = useState('sales');
  const m = metrics.find(x => x.id === metric)!;

  const thisWeek: { label: string; w: Weekly; fmt: (n: number) => string; neutral?: boolean }[] = [
    { label: 'Orders placed', w: week.orders, fmt: String },
    { label: 'Sales', w: week.sales, fmt: money },
    { label: 'New users', w: week.users, fmt: String },
    { label: 'Seller applications', w: week.sellers, fmt: String },
    { label: 'Enquiries received', w: week.enquiries, fmt: String, neutral: true },
  ];

  return (
    <div>
      <SectionHead eyebrow={greeting(userName)} title="Dashboard"
        sub="What needs you today, and how Msika is doing this week."
        action={<Link to="/" target="_blank" className="pg-btn pg-btn-sm"><ExternalLink /> View the site</Link>} />

      {!isSupabaseConfigured && (
        <p className="ad-banner"><Info aria-hidden="true" /> This is a local preview without a database. Categories, products and enquiries work and are saved in this browser only. Sellers, users, orders and disputes appear once Supabase is connected.</p>
      )}

      <div className="ad-kpis">
        {kpis.map(k => (
          <div key={k.label} className="ad-kpi">
            <p className="ad-kpi-label">{k.label}</p>
            <p className="ad-kpi-value">{k.value}</p>
            <p className="ad-kpi-sub">{k.sub}</p>
            <p className="ad-kpi-foot">{k.foot}</p>
          </div>
        ))}
      </div>

      <div className="ad-split">
        <section className="ad-card" aria-labelledby="ad-attn-h">
          <div className="ad-card-head">
            <h3 id="ad-attn-h" className="pg-h4">Needs attention</h3>
            <p>Clears as you deal with each one</p>
          </div>
          {attention.length === 0 ? (
            <div className="ad-allclear"><CheckCircle2 aria-hidden="true" /><div><b>All clear</b><p>Nothing needs you right now.</p></div></div>
          ) : (
            <ul className="ad-attn">
              {attention.map(a => (
                <li key={a.key}>
                  <button onClick={a.onClick}>
                    <span className="ad-attn-icon"><a.Icon aria-hidden="true" /></span>
                    <span className="ad-attn-text"><b>{a.title}</b><small>{a.sub}</small></span>
                    <Pill tone={a.tone}>{a.pill}</Pill>
                    <ChevronRight className="ad-attn-go" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ad-card" aria-labelledby="ad-week-h">
          <div className="ad-card-head">
            <h3 id="ad-week-h" className="pg-h4">This week</h3>
            <p>The last 7 days, compared with the 7 before</p>
          </div>
          <dl className="ad-week">
            {thisWeek.map(r => (
              <div key={r.label}>
                <dt>{r.label}</dt>
                <dd><b>{r.fmt(r.w.curTotal)}</b><Delta c={change(r.w)} neutral={r.neutral} /></dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <section className="ad-metrics" aria-label="Key numbers by day">
        <div className="ad-metric-tabs" role="tablist">
          {metrics.map(x => (
            <button key={x.id} role="tab" aria-selected={metric === x.id} onClick={() => setMetric(x.id)}>
              <span>{x.label}</span>
              <b>{x.total}</b>
              <Delta c={change(x.w)} />
            </button>
          ))}
        </div>
        <div className="ad-metric-panel" role="tabpanel">
          <WeekChart cur={m.w.cur} prev={m.w.prev} labels={labels} format={m.fmt} name={m.label} />
        </div>
      </section>

      <section className="ad-card" aria-labelledby="ad-feed-h">
        <div className="ad-card-head">
          <h3 id="ad-feed-h" className="pg-h4">Recent activity</h3>
          <p>The latest sellers, orders, messages and sign-ups</p>
        </div>
        {activity.length === 0 ? (
          <div className="ad-allclear is-quiet">
            <MessageSquare aria-hidden="true" />
            <div><b>Nothing yet</b><p>New sellers, orders, messages and sign-ups show up here as they happen.</p></div>
          </div>
        ) : (
          <ul className="ad-feed">
            {activity.map(e => (
              <li key={e.key}>
                <button onClick={() => go(e.to)}>
                  <span className="ad-avatar" aria-hidden="true">{initials(e.who)}</span>
                  <span className="ad-feed-text">{e.text}<small>{e.sub}</small></span>
                  <time dateTime={e.iso}>{timeAgo(e.iso)}</time>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="ad-quick">
        <button className="pg-btn pg-btn-line pg-btn-sm" onClick={() => go('categories')}><ShoppingBag /> Manage categories</button>
        <button className="pg-btn pg-btn-line pg-btn-sm" onClick={() => go('products')}><Store /> Review products</button>
        <button className="pg-btn pg-btn-line pg-btn-sm" onClick={() => go('users')}><UserPlus /> See all users</button>
      </div>
    </div>
  );
}
