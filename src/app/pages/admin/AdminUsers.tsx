import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Calendar, Mail, MapPin, ShieldCheck, Store, UserRound, Users } from 'lucide-react';
import type { SellerApplicationData } from '../../data/mockData';
import type { AdminOrder, AdminUser } from '../../../lib/db/admin';
import { SearchField } from '../../components/page';
import { Empty, Pill, type PillTone, SectionHead, Tabs, fmtDate } from './ui';
import { type Column, ContactLink, DataTable, Facts, Panel, PanelSection, Stats, Two, Who, daysSince, money, useOpenRow, usePanelSteps } from './table';
import { SELLER_STATUS } from './AdminSellers';
import { orderStatus } from './AdminOrders';

type UserFilter = 'all' | AdminUser['role'];
const ROLE: Record<AdminUser['role'], { label: string; tone: PillTone }> = {
  buyer:  { label: 'Buyer',  tone: 'grey' },
  seller: { label: 'Seller', tone: 'yellow' },
  admin:  { label: 'Admin',  tone: 'green' },
};

export function AdminUsers({ users, orders, applications, onOpenOrder, onOpenSeller }: {
  users: AdminUser[];
  orders: AdminOrder[];
  applications: SellerApplicationData[];
  onOpenOrder: (id: string) => void;
  onOpenSeller: (id: string) => void;
}) {
  const [params] = useSearchParams();
  const [filter, setFilter] = useState<UserFilter>('all');
  const [search, setSearch] = useState('');
  const [openId, setOpen] = useOpenRow();
  useEffect(() => { const q = params.get('q'); if (q !== null) { setSearch(q); setFilter('all'); } }, [params.get('q')]); // eslint-disable-line react-hooks/exhaustive-deps

  // What each person has bought
  const bought = useMemo(() => new Map(users.map(u => {
    const mine = orders.filter(o => o.buyer === u.name);
    return [u.id, { orders: mine, spent: mine.filter(o => o.status !== 'cancelled').reduce((s, o) => s + o.amount, 0) }];
  })), [users, orders]);
  const shopOf = (u: AdminUser) => applications.find(a => a.email && a.email.toLowerCase() === u.email.toLowerCase());

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter(u => (filter === 'all' || u.role === filter) && (!q || [u.name, u.email, u.city].some(v => v?.toLowerCase().includes(q))))
      .sort((a, b) => (b.createdIso ?? '').localeCompare(a.createdIso ?? ''));
  }, [users, filter, search]);

  const columns: Column<AdminUser>[] = [
    { id: 'name', label: 'Person', primary: true, sort: u => u.name.toLowerCase(), cell: u => <Who name={u.name} sub={u.email || 'No email'} /> },
    { id: 'role', label: 'Role', sort: u => u.role, cell: u => <Pill tone={ROLE[u.role].tone}>{ROLE[u.role].label}</Pill> },
    { id: 'where', label: 'Location', hideSm: true, sort: u => u.city.toLowerCase(), cell: u => u.city || <span className="ad-dim">Not given</span> },
    { id: 'orders', label: 'Orders', align: 'end', sort: u => bought.get(u.id)!.orders.length,
      cell: u => { const b = bought.get(u.id)!; return b.orders.length ? <Two top={b.orders.length} sub={money(b.spent)} /> : <span className="ad-dim">None</span>; } },
    { id: 'joined', label: 'Joined', sort: u => u.createdIso ?? '', cell: u => u.createdAt },
  ];

  const open = users.find(u => u.id === openId) ?? null;
  const steps = usePanelSteps(rows, u => u.id, openId, setOpen);
  const b = open && bought.get(open.id)!;
  const shop = open && shopOf(open);
  const days = open ? daysSince(open.createdIso) : undefined;

  return (
    <div>
      <SectionHead title="Users" sub="Everyone with an account: buyers, sellers and admins. Open someone to see their orders and shop. To add an admin, go to Settings." />
      <div className="ad-toolbar">
        <Tabs value={filter} onChange={setFilter} items={[
          { id: 'all', label: 'All', count: users.length },
          { id: 'buyer', label: 'Buyers', count: users.filter(u => u.role === 'buyer').length },
          { id: 'seller', label: 'Sellers', count: users.filter(u => u.role === 'seller').length },
          { id: 'admin', label: 'Admins', count: users.filter(u => u.role === 'admin').length },
        ]} />
        <div className="ad-toolbar-end">
          <div className="w-full sm:w-64"><SearchField small value={search} onChange={setSearch} placeholder="Search people" /></div>
        </div>
      </div>

      <DataTable label="Users" rows={rows} columns={columns} rowKey={u => u.id} onOpen={u => setOpen(u.id)} openKey={openId}
        empty={<Empty icon={Users} title={users.length ? 'No one found' : 'No users yet'}>{users.length ? 'Try another search or filter.' : 'People appear here when they sign up.'}</Empty>} />

      {open && b && (
        <Panel title={open.name} onClose={() => setOpen(null)} {...steps}
          picture={<i aria-hidden="true">{open.name.charAt(0)}</i>}
          sub={open.email}
          status={<><Pill tone={ROLE[open.role].tone}>{ROLE[open.role].label}</Pill>{open.status === 'suspended' && <Pill tone="red">Suspended</Pill>}</>}
          contact={open.email && <ContactLink href={`mailto:${open.email}`} Icon={Mail} label="Email" />}>

          <Stats items={[
            { label: 'Orders', value: b.orders.length },
            { label: 'Spent', value: money(b.spent) },
            { label: 'Member for', value: days === undefined ? 'Unknown' : days < 1 ? 'Today' : days < 60 ? `${days} day${days === 1 ? '' : 's'}` : `${Math.round(days / 30)} months` },
          ]} />

          {shop && (
            <PanelSection title="Their shop">
              <div className="ad-mini">
                <button type="button" onClick={() => onOpenSeller(shop.id)}>
                  <Who picture={shop.logo} name={shop.businessName} sub={shop.category} square />
                  <span className="ad-mini-end"><Pill tone={SELLER_STATUS[shop.status].tone}>{SELLER_STATUS[shop.status].label}</Pill></span>
                </button>
              </div>
            </PanelSection>
          )}

          <PanelSection title="Details">
            <Facts items={[
              { Icon: UserRound, label: 'Name', value: open.name },
              { Icon: Mail, label: 'Email', value: open.email },
              { Icon: MapPin, label: 'Location', value: open.city },
              { Icon: Calendar, label: 'Joined', value: open.createdIso ? fmtDate(open.createdIso) : open.createdAt },
              { Icon: open.role === 'admin' ? ShieldCheck : Store, label: 'Account', value: open.role === 'admin' ? 'Admin: can use this dashboard' : open.role === 'seller' ? 'Buys and sells' : 'Buys' },
            ]} />
          </PanelSection>

          <PanelSection title={b.orders.length ? `Orders (${b.orders.length})` : 'Orders'}>
            {b.orders.length ? (
              <div className="ad-mini">
                {[...b.orders].sort((x, y) => y.createdIso.localeCompare(x.createdIso)).slice(0, 6).map(o => (
                  <button key={o.id} type="button" onClick={() => onOpenOrder(o.id)}>
                    {o.productImage && <img src={o.productImage} alt="" />}
                    <Two top={o.product ?? o.id} sub={`${o.seller} · ${o.createdAt}`} />
                    <span className="ad-mini-end">{money(o.amount)}<br /><Pill tone={orderStatus(o.status).tone}>{orderStatus(o.status).label}</Pill></span>
                  </button>
                ))}
              </div>
            ) : <p className="ad-dim">No orders yet.</p>}
          </PanelSection>
        </Panel>
      )}
    </div>
  );
}
