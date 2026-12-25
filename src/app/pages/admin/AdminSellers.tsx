import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  AlertTriangle, Calendar, CheckCircle2, Clock, ExternalLink, FileText, Hash, Landmark, LayoutGrid, Loader2,
  Mail, MapPin, MessageCircle, Phone, ShieldOff, ShoppingBag, Smartphone, Store, UserRound, XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Product, SellerApplicationData, SellerApplicationStatus } from '../../data/mockData';
import type { AdminOrder } from '../../../lib/db/admin';
import { fetchAllProducts } from '../../../lib/db/adminCatalog';
import { SearchField } from '../../components/page';
import { Empty, Pill, type PillTone, SectionHead, Tabs, fmtDate } from './ui';
import { orderStatus } from './AdminOrders';
import {
  type Column, ContactLink, DataTable, Facts, Panel, PanelSection, Stats, Two, Who,
  daysSince, money, useOpenRow, usePanelSteps, whatsappLink,
} from './table';

export type StoreFilter = 'all' | SellerApplicationStatus;

export const SELLER_STATUS: Record<SellerApplicationStatus, { label: string; tone: PillTone; short?: string }> = {
  pending:   { label: 'Waiting for review', tone: 'yellow', short: 'Waiting' },
  approved:  { label: 'Live',               tone: 'green' },
  suspended: { label: 'Suspended',          tone: 'grey' },
  rejected:  { label: 'Not approved',       tone: 'red' },
};

const HELD = ['funds_held', 'payment_confirmed', 'in_transit', 'delivery_confirmed'];

/** Orders and products that belong to a shop. Orders carry the shop's id where it's known, else its name. */
const ownsOrder = (a: SellerApplicationData, o: AdminOrder) => o.sellerId === a.id || o.seller === a.businessName;
const ownsProduct = (a: SellerApplicationData, p: Product) => p.sellerId === a.id || p.sellerName === a.businessName;

const ago = (iso?: string) => {
  const d = daysSince(iso);
  return d === undefined ? '' : d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
};

export function AdminSellers({ applications, orders, onStatus, onOpenOrder }: {
  applications: SellerApplicationData[];
  orders: AdminOrder[];
  onStatus: (id: string, status: SellerApplicationStatus, notes?: string) => Promise<void>;
  onOpenOrder: (id: string) => void;
}) {
  const [params] = useSearchParams();
  const [filter, setFilter] = useState<StoreFilter>('all');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [products, setProducts] = useState<Product[] | null>(null);
  const [openId, setOpen] = useOpenRow();

  // ?filter= from the overview, ?q= from the search in the top bar
  useEffect(() => {
    const f = params.get('filter');
    if (f && (['all', 'pending', 'approved', 'suspended', 'rejected'] as string[]).includes(f)) setFilter(f as StoreFilter);
    const q = params.get('q');
    if (q !== null) { setSearch(q); if (!f) setFilter('all'); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.get('filter'), params.get('q')]);

  useEffect(() => { fetchAllProducts().then(setProducts); }, []);

  // What each shop has sold and listed
  const facts = useMemo(() => new Map(applications.map(a => {
    const mine = orders.filter(o => ownsOrder(a, o));
    const live = mine.filter(o => o.status !== 'cancelled');
    return [a.id, {
      orders: mine,
      sales: live.reduce((s, o) => s + o.amount, 0),
      held: mine.filter(o => HELD.includes(o.escrowStatus)).reduce((s, o) => s + o.amount, 0),
      products: (products ?? []).filter(p => ownsProduct(a, p)),
      // What the applicant has bought themselves
      bought: orders.filter(o => o.buyer === a.sellerName),
    }];
  })), [applications, orders, products]);

  const count = (s: StoreFilter) => s === 'all' ? applications.length : applications.filter(a => a.status === s).length;
  const categories = [...new Set(applications.map(a => a.category).filter(Boolean))].sort();

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications
      .filter(a => (filter === 'all' || a.status === filter)
        && (category === 'all' || a.category === category)
        && (!q || [a.businessName, a.sellerName, a.email, a.city, a.phone].some(v => v?.toLowerCase().includes(q))))
      // Shops waiting for review first, oldest first, so nothing waits too long; then newest
      .sort((a, b) => {
        if ((a.status === 'pending') !== (b.status === 'pending')) return a.status === 'pending' ? -1 : 1;
        const t = (x: SellerApplicationData) => new Date(x.submittedIso ?? x.submittedAt).getTime() || 0;
        return a.status === 'pending' ? t(a) - t(b) : t(b) - t(a);
      });
  }, [applications, filter, category, search]);

  const pending = applications.filter(a => a.status === 'pending')
    .sort((a, b) => (new Date(a.submittedIso ?? 0).getTime()) - (new Date(b.submittedIso ?? 0).getTime()));

  const columns: Column<SellerApplicationData>[] = [
    { id: 'shop', label: 'Shop', primary: true, sort: a => a.businessName.toLowerCase(),
      cell: a => <Who picture={a.logo} name={a.businessName} sub={[a.category, a.city].filter(Boolean).join(' · ') || 'No category'} square /> },
    { id: 'owner', label: 'Owner', hideSm: true, sort: a => a.sellerName.toLowerCase(),
      cell: a => <Two top={a.sellerName} sub={a.email} /> },
    { id: 'products', label: 'Products', align: 'end', hideSm: true, sort: a => facts.get(a.id)?.products.length ?? 0,
      cell: a => products === null ? <span className="ad-dim">…</span> : facts.get(a.id)!.products.length },
    { id: 'sales', label: 'Sales', align: 'end', sort: a => facts.get(a.id)?.sales ?? 0,
      cell: a => {
        const f = facts.get(a.id)!;
        return f.orders.length ? <Two top={money(f.sales)} sub={`${f.orders.length} order${f.orders.length === 1 ? '' : 's'}`} /> : <span className="ad-dim">No sales</span>;
      } },
    { id: 'applied', label: 'Applied', hideSm: true, sort: a => a.submittedIso ?? '',
      cell: a => <Two top={a.submittedAt} sub={a.status === 'pending' ? `Waiting ${ago(a.submittedIso).replace(' ago', '')}` : undefined} /> },
    { id: 'status', label: 'Status', sort: a => a.status, cell: a => <Pill tone={SELLER_STATUS[a.status].tone}>{SELLER_STATUS[a.status].short ?? SELLER_STATUS[a.status].label}</Pill> },
  ];

  const open = applications.find(a => a.id === openId) ?? null;
  const steps = usePanelSteps(rows, a => a.id, openId, setOpen);

  return (
    <div>
      <SectionHead title="Sellers" sub="Every shop that applied to sell on Msika. Open a shop to see its details, sales and products, and to approve, reject or suspend it." />

      {pending.length > 0 && filter !== 'pending' && (
        <div className="ad-alert-bar" role="status">
          <Clock aria-hidden="true" />
          <span><b>{pending.length} shop{pending.length === 1 ? ' is' : 's are'} waiting for review.</b> The oldest applied {ago(pending[0].submittedIso)}.</span>
          <button className="pg-btn pg-btn-sm" onClick={() => setOpen(pending[0].id)}>Review {pending[0].businessName}</button>
        </div>
      )}

      <div className="ad-toolbar">
        <Tabs value={filter} onChange={setFilter} items={[
          { id: 'all', label: 'All', count: count('all') },
          { id: 'pending', label: 'Waiting', count: count('pending') },
          { id: 'approved', label: 'Live', count: count('approved') },
          { id: 'suspended', label: 'Suspended', count: count('suspended') },
          { id: 'rejected', label: 'Not approved', count: count('rejected') },
        ]} />
        <div className="ad-toolbar-end">
          {categories.length > 1 && (
            <select className="pg-input ad-select" value={category} onChange={e => setCategory(e.target.value)} aria-label="Category">
              <option value="all">All categories</option>
              {categories.map(c => <option key={c}>{c}</option>)}
            </select>
          )}
          <div className="w-full sm:w-64"><SearchField small value={search} onChange={setSearch} placeholder="Search shops" /></div>
        </div>
      </div>

      <DataTable label="Sellers" rows={rows} columns={columns} rowKey={a => a.id} onOpen={a => setOpen(a.id)} openKey={openId}
        rowTone={a => a.status === 'pending' ? 'attention' : undefined}
        empty={<Empty icon={Store} title={applications.length ? 'No shops found' : 'No shops yet'}>
          {applications.length ? 'Try another search or filter.' : 'Shops appear here as soon as someone applies to sell.'}
        </Empty>} />

      {open && (
        <SellerPanel key={open.id} app={open} all={applications} facts={facts.get(open.id)!} productsLoading={products === null}
          onClose={() => setOpen(null)} steps={steps} onOpenOrder={onOpenOrder} onOpenShop={setOpen}
          onStatus={async (status, notes) => {
            await onStatus(open.id, status, notes);
            toast.success({
              approved: `${open.businessName} is live`, rejected: `${open.businessName} was not approved`,
              suspended: `${open.businessName} is suspended`, pending: 'Saved',
            }[status], { description: status === 'approved' ? 'They can now list products and take orders.' : status === 'rejected' ? 'They can see your reason on their dashboard.' : undefined });
          }} />
      )}
    </div>
  );
}

type Check = { tone: 'ok' | 'warn' | 'bad'; title: string; detail: React.ReactNode; reason?: string };
const digits = (n?: string) => (n ?? '').replace(/\D/g, '').slice(-9);

/** What the admin needs to know before approving, worked out from the application. */
function reviewChecks(a: SellerApplicationData, all: SellerApplicationData[], onOpenShop: (id: string) => void): Check[] {
  const nums = [a.whatsapp, a.phone, a.payoutPhone].map(digits).filter(n => n.length >= 7);
  const name = a.businessName.trim().toLowerCase();
  const twins = all.filter(o => o.id !== a.id && (
    (a.email && o.email && o.email.toLowerCase() === a.email.toLowerCase())
    || [o.whatsapp, o.phone, o.payoutPhone].map(digits).some(n => n.length >= 7 && nums.includes(n))
    || o.businessName.trim().toLowerCase() === name));
  const blocked = twins.filter(o => o.status === 'rejected' || o.status === 'suspended');
  const joinedDays = daysSince(a.ownerJoinedIso);
  const appliedDays = daysSince(a.submittedIso);
  const newAccount = joinedDays !== undefined && appliedDays !== undefined && joinedDays - appliedDays < 2;

  return [
    twins.length === 0
      ? { tone: 'ok', title: 'Not a repeat of another shop', detail: 'No other shop uses this name, email or phone number.' }
      : {
        tone: blocked.length ? 'bad' : 'warn',
        title: blocked.length ? 'Matches a shop that was turned down' : 'Matches another shop',
        detail: <>Same name, email or number as{' '}
          {twins.map((o, i) => <span key={o.id}>{i > 0 && ', '}<button type="button" className="underline font-semibold" onClick={() => onOpenShop(o.id)}>{o.businessName}</button> ({SELLER_STATUS[o.status].label.toLowerCase()})</span>)}.
          {blocked.some(o => o.reviewNotes) && <> Reason given then: “{blocked.find(o => o.reviewNotes)!.reviewNotes}”</>}</>,
        reason: 'This looks like a repeat of a shop we already reviewed. If it\'s a different business, reply with proof that it\'s separate.',
      },
    a.whatsapp
      ? { tone: 'ok', title: 'WhatsApp number given', detail: <>{a.whatsapp}. Message them to check they're real and reachable.</> }
      : { tone: 'bad', title: 'No WhatsApp number', detail: 'Buyers and Msika have no way to reach them.', reason: 'We couldn\'t reach you. Please add a WhatsApp number we can contact you on.' },
    a.payoutPhone || a.bankName
      ? { tone: 'ok', title: 'Payout details added', detail: [a.payoutPhone && `EcoCash ${a.payoutPhone}`, a.bankName && `${a.bankName}${a.bankAccountEnd ? ` ••••${a.bankAccountEnd}` : ''}`].filter(Boolean).join(' · ') }
      : { tone: 'warn', title: 'No payout details yet', detail: 'No EcoCash number or bank account. They can add one after approval, but they can\'t be paid until they do.' },
    a.address
      ? { tone: 'ok', title: 'Shop address given', detail: `${a.address}${a.city ? `, ${a.city}` : ''}` }
      : { tone: 'warn', title: 'No shop address', detail: `Only the town: ${a.city || 'not given'}. Ask where they trade from if you need to check.`, reason: 'Please add the address you trade from, so we can confirm your business.' },
    a.description?.trim()
      ? { tone: 'ok', title: 'Says what they sell', detail: `“${a.description.trim()}”` }
      : { tone: 'warn', title: 'No description', detail: 'They didn\'t say what they sell.', reason: 'Please tell us what you\'ll sell, so we can check it\'s allowed on Msika.' },
    newAccount
      ? { tone: 'warn', title: 'Brand-new account', detail: 'They made their account when they applied, so there\'s no history to go on yet.' }
      : { tone: 'ok', title: 'Account has some history', detail: joinedDays !== undefined ? `On Msika since ${fmtDate(a.ownerJoinedIso!)}.` : 'Account details not available.' },
  ];
}

const REJECT_REASONS = [
  'We couldn\'t reach you on WhatsApp. Please check the number and apply again.',
  'Some of what you sell isn\'t allowed on Msika.',
  'We couldn\'t confirm your business. Please apply again with proof of address.',
];

function SellerPanel({ app: a, all, facts: f, productsLoading, onClose, steps, onStatus, onOpenOrder, onOpenShop }: {
  app: SellerApplicationData;
  all: SellerApplicationData[];
  facts: { orders: AdminOrder[]; sales: number; held: number; products: Product[]; bought: AdminOrder[] };
  productsLoading: boolean;
  onClose: () => void;
  steps: ReturnType<typeof usePanelSteps>;
  onStatus: (s: SellerApplicationStatus, notes?: string) => Promise<void>;
  onOpenOrder: (id: string) => void;
  onOpenShop: (id: string) => void;
}) {
  // Rejecting or suspending asks for a reason first
  const [asking, setAsking] = useState<'rejected' | 'suspended' | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [spoke, setSpoke] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const st = SELLER_STATUS[a.status];
  const reviewing = a.status === 'pending' || a.status === 'rejected';
  const waited = daysSince(a.submittedIso);
  const checks = reviewing ? reviewChecks(a, all, onOpenShop) : [];
  const good = checks.filter(c => c.tone === 'ok').length + (spoke ? 1 : 0) + (allowed ? 1 : 0);
  const total = checks.length + 2;
  const worst = checks.some(c => c.tone === 'bad') ? 'bad' : good < total ? 'warn' : 'ok';
  const suggested = [...new Set([...checks.filter(c => c.tone !== 'ok' && c.reason).map(c => c.reason!), ...REJECT_REASONS])].slice(0, 4);
  const spent = f.bought.filter(o => o.status !== 'cancelled').reduce((s, o) => s + o.amount, 0);

  const act = async (s: SellerApplicationStatus, notes?: string) => {
    setBusy(true);
    await onStatus(s, notes);
    setBusy(false); setAsking(null); setReason('');
  };

  const footer = asking ? (
    <>
      <label className="w-full">
        <span className="ad-strong block mb-2">{asking === 'rejected' ? `Why isn't ${a.businessName} approved?` : `Why suspend ${a.businessName}?`}</span>
        {asking === 'rejected' && (
          <div className="ad-chips mb-2">{suggested.map(r => <button key={r} type="button" onClick={() => setReason(r)}>{r.length > 48 ? `${r.slice(0, 46)}…` : r}</button>)}</div>
        )}
        <textarea className="pg-input" rows={3} autoFocus value={reason} onChange={e => setReason(e.target.value)}
          placeholder={asking === 'rejected' ? 'Say what they need to fix to be approved.' : 'For example: several buyers reported items that never arrived.'} />
      </label>
      <p className="ad-foot-note">{asking === 'rejected' ? 'They see this on their dashboard, so say what to fix.' : 'The shop and its products are hidden from buyers until you reinstate it.'}</p>
      <button className="pg-btn pg-btn-line" onClick={() => { setAsking(null); setReason(''); }} disabled={busy}>Back</button>
      <button className="pg-btn ad-btn-danger" disabled={busy || (asking === 'rejected' && !reason.trim())}
        onClick={() => act(asking, reason.trim() || undefined)}>
        {busy && <Loader2 className="animate-spin" aria-hidden="true" />}{asking === 'rejected' ? 'Send and reject' : 'Suspend shop'}
      </button>
    </>
  ) : a.status === 'pending' ? (
    <>
      <button className="pg-btn ad-btn-danger" onClick={() => setAsking('rejected')} disabled={busy}><XCircle aria-hidden="true" /> Reject</button>
      <button className="pg-btn" onClick={() => act('approved')} disabled={busy}>{busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />} Approve shop</button>
    </>
  ) : a.status === 'approved' ? (
    <>
      <Link to={`/store/${a.id}`} target="_blank" className="pg-btn pg-btn-line"><ExternalLink aria-hidden="true" /> View shop</Link>
      <button className="pg-btn ad-btn-danger" onClick={() => setAsking('suspended')} disabled={busy}><ShieldOff aria-hidden="true" /> Suspend</button>
    </>
  ) : a.status === 'suspended' ? (
    <button className="pg-btn" onClick={() => act('approved')} disabled={busy}>{busy && <Loader2 className="animate-spin" aria-hidden="true" />}Reinstate shop</button>
  ) : (
    <button className="pg-btn pg-btn-line" onClick={() => act('approved')} disabled={busy}>{busy && <Loader2 className="animate-spin" aria-hidden="true" />}Approve after all</button>
  );

  return (
    <Panel title={a.businessName} onClose={onClose} {...steps}
      picture={a.logo ? <img src={a.logo} alt="" /> : <i aria-hidden="true">{a.businessName.charAt(0)}</i>}
      sub={<>Run by {a.sellerName}{a.city && <> · {a.city}</>}{a.referenceNo && <> · {a.referenceNo}</>}</>}
      status={<><Pill tone={st.tone}>{st.label}</Pill>{a.category && <Pill>{a.category}</Pill>}</>}
      contact={<>
        {a.email && <ContactLink href={`mailto:${a.email}?subject=${encodeURIComponent(`Your Msika shop: ${a.businessName}`)}`} Icon={Mail} label="Email" />}
        {(a.whatsapp || a.phone) && <ContactLink href={whatsappLink(a.whatsapp || a.phone)} Icon={MessageCircle} label="WhatsApp" external />}
        {a.phone && <ContactLink href={`tel:${a.phone}`} Icon={Phone} label="Call" />}
      </>}
      footer={footer}>

      {a.status === 'rejected' && (
        <div className="ad-callout ad-callout-red"><AlertTriangle aria-hidden="true" />
          <span><b>Not approved.</b>{a.reviewNotes || 'No reason was given.'}</span>
        </div>
      )}
      {a.status === 'suspended' && (
        <div className="ad-callout ad-callout-grey"><ShieldOff aria-hidden="true" />
          <span><b>Suspended.</b>{a.reviewNotes || 'Buyers can\'t see this shop or its products until you reinstate it.'}</span>
        </div>
      )}

      {reviewing ? (
        <>
          <div className={`ad-review-score is-${worst}`}>
            <b>{good}/{total}</b>
            <span>
              <strong>{worst === 'ok' ? 'Everything checks out' : worst === 'bad' ? 'Look at this before approving' : `${total - good} thing${total - good === 1 ? '' : 's'} to look at`}</strong>
              {a.status === 'pending' && waited !== undefined && <>Waiting {waited === 0 ? 'less than a day' : `${waited} day${waited === 1 ? '' : 's'}`} for a decision.</>}
            </span>
          </div>

          <PanelSection title="Before you approve">
            <div className="ad-review">
              {checks.map(c => (
                <div key={c.title} className={`ad-review-row is-${c.tone}`}>
                  {c.tone === 'ok' ? <CheckCircle2 aria-hidden="true" /> : c.tone === 'bad' ? <XCircle aria-hidden="true" /> : <AlertTriangle aria-hidden="true" />}
                  <div><b>{c.title}</b><span>{c.detail}</span></div>
                </div>
              ))}
              {[
                { on: spoke, set: setSpoke, title: 'I spoke to them', detail: 'On WhatsApp or by phone, and they answered.' },
                { on: allowed, set: setAllowed, title: 'What they sell is allowed', detail: 'No fakes, weapons, medicines or anything else Msika doesn\'t allow.' },
              ].map(m => (
                <div key={m.title} className={`ad-review-row ${m.on ? 'is-ok' : ''}`}>
                  <label><input type="checkbox" checked={m.on} onChange={e => m.set(e.target.checked)} />
                    <div><b>{m.title}</b><span>{m.detail}</span></div></label>
                </div>
              ))}
            </div>
          </PanelSection>
        </>
      ) : (
        <Stats items={[
          { label: 'Sales', value: money(f.sales) },
          { label: 'Orders', value: f.orders.length },
          { label: 'Held for them', value: money(f.held), sub: 'Released on delivery' },
          { label: 'Products', value: productsLoading ? '…' : f.products.length },
        ]} />
      )}

      <div className="ad-two-col">
        <PanelSection title="The shop">
          <Facts items={[
            { Icon: Store, label: 'Shop name', value: a.businessName },
            { Icon: LayoutGrid, label: 'Category', value: a.category },
            { Icon: FileText, label: 'Business type', value: a.businessType },
            { Icon: MapPin, label: 'Address', value: [a.address, a.city].filter(Boolean).join(', ') },
            { Icon: Calendar, label: 'Applied', value: a.submittedIso ? `${fmtDate(a.submittedIso)} (${ago(a.submittedIso)})` : a.submittedAt },
            { Icon: Hash, label: 'Reference', value: a.referenceNo },
          ]} />
        </PanelSection>

        <PanelSection title="The person applying">
          <Facts items={[
            { Icon: UserRound, label: 'Name', value: a.sellerName },
            { Icon: Mail, label: 'Email', value: a.email && <a href={`mailto:${a.email}`} className="underline">{a.email}</a> },
            { Icon: Phone, label: 'Phone', value: a.ownerPhone || a.phone },
            { Icon: MessageCircle, label: 'WhatsApp', value: a.whatsapp },
            { Icon: Calendar, label: 'On Msika since', value: a.ownerJoinedIso && fmtDate(a.ownerJoinedIso) },
            { Icon: ShoppingBag, label: 'Bought on Msika', value: f.bought.length ? `${f.bought.length} order${f.bought.length === 1 ? '' : 's'}, ${money(spent)}` : 'Nothing yet' },
          ]} />
        </PanelSection>
      </div>

      <PanelSection title="Getting paid">
        <Facts items={[
          { Icon: Smartphone, label: 'EcoCash', value: a.payoutPhone },
          { Icon: Landmark, label: 'Bank', value: a.bankName && `${a.bankName}${a.bankAccountEnd ? ` ••••${a.bankAccountEnd}` : ''}` },
        ]} />
      </PanelSection>

      <PanelSection title="What they sell">
        <p>{a.description || <span className="ad-dim">They didn't write a description.</span>}</p>
      </PanelSection>

      {a.documents.length > 0 && (
        <PanelSection title={`Documents (${a.documents.length})`}>
          <div className="ad-docs">{a.documents.map(d => <span key={d}><FileText aria-hidden="true" />{d}</span>)}</div>
        </PanelSection>
      )}

      {f.products.length > 0 && (
        <PanelSection title={`Products (${f.products.length})`} action={a.status === 'approved' ? <Link to={`/store/${a.id}`} target="_blank">See all</Link> : undefined}>
          <div className="ad-thumbs">
            {f.products.slice(0, 8).map(p => (
              <Link key={p.id} to={`/product/${p.id}`} target="_blank" title={`${p.name}, ${money(p.price)}`}>
                <img src={p.image} alt={p.name} loading="lazy" />
              </Link>
            ))}
          </div>
        </PanelSection>
      )}

      {f.orders.length > 0 && (
        <PanelSection title="Latest orders" action={f.orders.length > 5 ? <span className="ad-muted">5 of {f.orders.length}</span> : undefined}>
          <div className="ad-mini">
            {[...f.orders].sort((x, y) => y.createdIso.localeCompare(x.createdIso)).slice(0, 5).map(o => (
              <button key={o.id} type="button" onClick={() => onOpenOrder(o.id)}>
                {o.productImage && <img src={o.productImage} alt="" />}
                <Two top={o.product ?? o.id} sub={`${o.buyer} · ${o.createdAt}`} />
                <span className="ad-mini-end">{money(o.amount)}<br /><Pill tone={orderStatus(o.status).tone}>{orderStatus(o.status).label}</Pill></span>
              </button>
            ))}
          </div>
        </PanelSection>
      )}
    </Panel>
  );
}
