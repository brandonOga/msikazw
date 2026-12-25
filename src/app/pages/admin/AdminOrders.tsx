import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AlertTriangle, Calendar, CreditCard, MapPin, MessageCircle, Phone, ShoppingBag, Store, Truck, UserRound } from 'lucide-react';
import type { Dispute } from '../../data/mockData';
import type { AdminOrder } from '../../../lib/db/admin';
import { SearchField } from '../../components/page';
import { Empty, Pill, type PillTone, SectionHead, Tabs, fmtDate } from './ui';
import { type Column, ContactLink, DataTable, Facts, Panel, PanelSection, Two, Who, money, useOpenRow, usePanelSteps, whatsappLink } from './table';

type OrderFilter = 'all' | 'held' | 'released' | 'disputed' | 'cancelled';

export const ORDER_STATUS: Record<string, { label: string; tone: PillTone }> = {
  pending:    { label: 'New',        tone: 'grey' },
  confirmed:  { label: 'Confirmed',  tone: 'yellow' },
  in_transit: { label: 'On the way', tone: 'blue' },
  delivered:  { label: 'Delivered',  tone: 'green' },
  cancelled:  { label: 'Cancelled',  tone: 'red' },
};
export const orderStatus = (s: string) => ORDER_STATUS[s] ?? { label: s.replace(/_/g, ' '), tone: 'grey' as PillTone };

const MONEY: Record<string, { label: string; tone: PillTone }> = {
  awaiting_payment:   { label: 'Not paid yet',     tone: 'grey' },
  payment_confirmed:  { label: 'Paid, held',       tone: 'yellow' },
  funds_held:         { label: 'Held by Msika',    tone: 'yellow' },
  in_transit:         { label: 'Held, on the way', tone: 'yellow' },
  delivery_confirmed: { label: 'Releasing',        tone: 'blue' },
  released:           { label: 'Paid to seller',   tone: 'green' },
  disputed:           { label: 'Disputed',         tone: 'red' },
};
const moneyStatus = (s: string) => MONEY[s] ?? { label: s.replace(/_/g, ' '), tone: 'grey' as PillTone };
const HELD = ['payment_confirmed', 'funds_held', 'in_transit', 'delivery_confirmed'];

/** How far the money has got: paid, held, delivered, paid to the seller. */
function MoneySteps({ o, refunded }: { o: AdminOrder; refunded?: boolean }) {
  const order = ['awaiting_payment', 'payment_confirmed', 'funds_held', 'in_transit', 'delivery_confirmed', 'released'];
  const at = o.escrowStatus === 'disputed' ? 2 : order.indexOf(o.escrowStatus);
  const delivered = o.status === 'delivered' || at >= 4;
  const steps = [
    { label: 'Buyer paid', done: at >= 1 },
    { label: 'Msika holds the money', done: at >= 2 },
    { label: 'Order delivered', done: delivered },
    refunded
      ? { label: 'Refunded to the buyer', done: true }
      : o.escrowStatus === 'disputed'
      ? { label: 'Disputed: held until you settle it', bad: true }
      : { label: 'Paid to the seller', done: at >= 5 },
  ];
  return (
    <ol className="ad-steps">
      {steps.map(s => <li key={s.label} className={'bad' in s ? 'is-bad' : s.done ? 'is-done' : ''}>{s.label}</li>)}
    </ol>
  );
}

export function AdminOrders({ orders, disputes, onOpenSeller, onOpenDispute }: {
  orders: AdminOrder[];
  disputes: Dispute[];
  onOpenSeller: (o: AdminOrder) => void;
  onOpenDispute: (id: string) => void;
}) {
  const [params] = useSearchParams();
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [search, setSearch] = useState('');
  const [openId, setOpen] = useOpenRow();
  useEffect(() => { const q = params.get('q'); if (q !== null) { setSearch(q); setFilter('all'); } }, [params.get('q')]); // eslint-disable-line react-hooks/exhaustive-deps

  const is = (o: AdminOrder, f: OrderFilter) =>
    f === 'all' ? true
    : f === 'held' ? HELD.includes(o.escrowStatus)
    : f === 'released' ? o.escrowStatus === 'released'
    : f === 'disputed' ? o.escrowStatus === 'disputed'
    : o.status === 'cancelled';

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter(o => is(o, filter) && (!q || [o.id, o.buyer, o.seller, o.product].some(v => v?.toLowerCase().includes(q))))
      .sort((a, b) => b.createdIso.localeCompare(a.createdIso));
  }, [orders, filter, search]);

  const columns: Column<AdminOrder>[] = [
    { id: 'order', label: 'Order', primary: true,
      cell: o => <Who picture={o.productImage} name={o.product ?? `Order ${o.id.slice(0, 8)}`} sub={o.product ? `${o.id}${o.quantity && o.quantity > 1 ? ` · ${o.quantity} items` : ''}` : undefined} square /> },
    { id: 'buyer', label: 'Buyer', sort: o => o.buyer.toLowerCase(), cell: o => o.buyer },
    { id: 'seller', label: 'Seller', hideSm: true, sort: o => o.seller.toLowerCase(), cell: o => o.seller },
    { id: 'placed', label: 'Placed', hideSm: true, sort: o => o.createdIso, cell: o => o.createdAt },
    { id: 'amount', label: 'Amount', align: 'end', sort: o => o.amount, cell: o => <b className="text-brand-black">{money(o.amount)}</b> },
    { id: 'status', label: 'Delivery', sort: o => o.status, cell: o => <Pill tone={orderStatus(o.status).tone}>{orderStatus(o.status).label}</Pill> },
    { id: 'money', label: 'Money', hideSm: true, sort: o => o.escrowStatus, cell: o => <Pill tone={money_(o).tone}>{money_(o).label}</Pill> },
  ];

  // A dispute settled for the buyer leaves the money "disputed": it went back to them
  const refunded = (o: AdminOrder) => o.escrowStatus === 'disputed' && disputes.some(d => d.orderId === o.id && d.status === 'resolved_buyer');
  const money_ = (o: AdminOrder) => refunded(o) ? { label: 'Refunded to buyer', tone: 'grey' as PillTone } : moneyStatus(o.escrowStatus);

  const open = orders.find(o => o.id === openId) ?? null;
  const steps = usePanelSteps(rows, o => o.id, openId, setOpen);
  const dispute = open && disputes.find(d => d.orderId === open.id);

  return (
    <div>
      <SectionHead title="Orders" sub="Every order and where its money is. Msika holds the payment until the buyer gets their order, then pays the seller. Open an order for its details." />
      <div className="ad-toolbar">
        <Tabs value={filter} onChange={setFilter} items={[
          { id: 'all', label: 'All', count: orders.length },
          { id: 'held', label: 'Money held', count: orders.filter(o => is(o, 'held')).length },
          { id: 'released', label: 'Paid out', count: orders.filter(o => is(o, 'released')).length },
          { id: 'disputed', label: 'Disputed', count: orders.filter(o => is(o, 'disputed')).length },
          { id: 'cancelled', label: 'Cancelled', count: orders.filter(o => is(o, 'cancelled')).length },
        ]} />
        <div className="ad-toolbar-end">
          <div className="w-full sm:w-64"><SearchField small value={search} onChange={setSearch} placeholder="Search orders" /></div>
        </div>
      </div>

      <DataTable label="Orders" rows={rows} columns={columns} rowKey={o => o.id} onOpen={o => setOpen(o.id)} openKey={openId}
        rowTone={o => o.escrowStatus === 'disputed' ? 'attention' : undefined}
        empty={<Empty icon={ShoppingBag} title={orders.length ? 'No orders found' : 'No orders yet'}>{orders.length ? 'Try another search or filter.' : 'Orders appear here as soon as buyers check out.'}</Empty>} />

      {open && (
        <Panel title={open.product ?? `Order ${open.id.slice(0, 8)}`} onClose={() => setOpen(null)} {...steps}
          picture={open.productImage ? <img src={open.productImage} alt="" /> : <i aria-hidden="true"><ShoppingBag /></i>}
          sub={<>Order {open.id} · {open.createdIso ? fmtDate(open.createdIso) : open.createdAt}</>}
          status={<><Pill tone={orderStatus(open.status).tone}>{orderStatus(open.status).label}</Pill><Pill tone={money_(open).tone}>{money_(open).label}</Pill></>}
          contact={open.buyerPhone && <>
            <ContactLink href={`tel:${open.buyerPhone}`} Icon={Phone} label="Call buyer" />
            <ContactLink href={whatsappLink(open.buyerPhone)} Icon={MessageCircle} label="WhatsApp buyer" external />
          </>}>

          {dispute && (
            <div className={`ad-callout ${['open', 'under_review'].includes(dispute.status) ? 'ad-callout-red' : 'ad-callout-grey'}`}><AlertTriangle aria-hidden="true" />
              <span><b>{['open', 'under_review'].includes(dispute.status) ? 'The buyer opened a dispute.' : dispute.status === 'resolved_buyer' ? 'Dispute settled: the buyer was refunded.' : 'Dispute settled.'}</b>
                {['open', 'under_review'].includes(dispute.status) ? 'The money stays held until you settle it.' : dispute.resolution}{' '}
                <button type="button" className="underline font-semibold" onClick={() => onOpenDispute(dispute.id)}>Open the dispute</button></span>
            </div>
          )}

          <PanelSection title="What was bought">
            <div className="ad-mini">
              <div>
                {open.productImage && <img src={open.productImage} alt="" />}
                <Two top={open.productId ? <Link to={`/product/${open.productId}`} target="_blank" className="hover:underline">{open.product}</Link> : (open.product ?? 'Products')}
                  sub={open.price !== undefined ? `${open.quantity ?? 1} × ${money(open.price)}${open.itemCount && open.itemCount > 1 ? ` · and ${open.itemCount - 1} more` : ''}` : undefined} />
                <span className="ad-mini-end">{money(open.amount)}</span>
              </div>
            </div>
          </PanelSection>

          <PanelSection title="Where the money is"><MoneySteps o={open} refunded={refunded(open)} /></PanelSection>

          <PanelSection title="Details">
            <Facts items={[
              { Icon: UserRound, label: 'Buyer', value: open.buyer },
              { Icon: Phone, label: 'Buyer\'s phone', value: open.buyerPhone },
              { Icon: Store, label: 'Seller', value: <button type="button" className="underline" onClick={() => onOpenSeller(open)}>{open.seller}</button> },
              { Icon: Truck, label: 'Delivery', value: open.deliveryMethod },
              { Icon: MapPin, label: 'Deliver to', value: open.address },
              { Icon: CreditCard, label: 'Payment', value: open.paymentMethod },
              { Icon: Calendar, label: 'Placed', value: open.createdIso ? fmtDate(open.createdIso) : open.createdAt },
            ]} />
          </PanelSection>
        </Panel>
      )}
    </div>
  );
}
