import { useMemo, useState } from 'react';
import { AlertTriangle, Calendar, CheckCircle2, DollarSign, Loader2, Package, Store, UserRound } from 'lucide-react';
import type { Dispute, DisputeStatus } from '../../data/mockData';
import type { AdminOrder } from '../../../lib/db/admin';
import { Empty, Pill, type PillTone, SectionHead, Tabs, fmtDate } from './ui';
import { type Column, DataTable, Facts, Panel, PanelSection, Two, daysSince, money, useOpenRow, usePanelSteps } from './table';

export const REASON_LABELS: Record<string, string> = {
  not_received: 'Item not received',
  wrong_item: 'Wrong item sent',
  damaged: 'Item damaged',
  not_as_described: 'Not as described',
  other: 'Something else',
};
const STATUS: Record<DisputeStatus, { label: string; tone: PillTone }> = {
  open:            { label: 'Needs a decision', tone: 'red' },
  under_review:    { label: 'Looking into it',  tone: 'yellow' },
  resolved_buyer:  { label: 'Buyer refunded',   tone: 'green' },
  resolved_seller: { label: 'Seller paid',      tone: 'green' },
  closed:          { label: 'Closed',           tone: 'grey' },
};
const isOpen = (d: Dispute) => d.status === 'open' || d.status === 'under_review';

export function AdminDisputes({ disputes, orders, onStatus, onOpenOrder }: {
  disputes: Dispute[];
  orders: AdminOrder[];
  onStatus: (id: string, status: DisputeStatus, resolution?: string) => Promise<boolean>;
  onOpenOrder: (id: string) => void;
}) {
  const [filter, setFilter] = useState<'open' | 'settled' | 'all'>(disputes.some(isOpen) ? 'open' : 'all');
  const [openId, setOpen] = useOpenRow();

  const rows = useMemo(() => disputes
    .filter(d => filter === 'all' || (filter === 'open') === isOpen(d))
    .sort((a, b) => (isOpen(a) === isOpen(b) ? (b.createdIso ?? '').localeCompare(a.createdIso ?? '') : isOpen(a) ? -1 : 1)),
  [disputes, filter]);

  const columns: Column<Dispute>[] = [
    { id: 'reason', label: 'Problem', primary: true, sort: d => d.reason, cell: d => <Two top={REASON_LABELS[d.reason] ?? d.reason} sub={`Order ${d.orderId}`} /> },
    { id: 'buyer', label: 'Buyer', sort: d => d.buyerName.toLowerCase(), cell: d => d.buyerName },
    { id: 'seller', label: 'Seller', hideSm: true, sort: d => d.sellerName.toLowerCase(), cell: d => d.sellerName },
    { id: 'amount', label: 'At stake', align: 'end', sort: d => d.amount, cell: d => <b className="text-brand-black">{money(d.amount)}</b> },
    { id: 'opened', label: 'Opened', hideSm: true, sort: d => d.createdIso ?? '', cell: d => d.createdAt },
    { id: 'status', label: 'Status', sort: d => d.status, cell: d => <Pill tone={STATUS[d.status].tone}>{STATUS[d.status].label}</Pill> },
  ];

  const open = disputes.find(d => d.id === openId) ?? null;
  const steps = usePanelSteps(rows, d => d.id, openId, setOpen);

  return (
    <div>
      <SectionHead title="Disputes" sub="Problems buyers reported with an order. The money stays held until you decide: open one, read both sides, then refund the buyer or pay the seller." />
      <div className="ad-toolbar">
        <Tabs value={filter} onChange={setFilter} items={[
          { id: 'open', label: 'Needs a decision', count: disputes.filter(isOpen).length },
          { id: 'settled', label: 'Settled', count: disputes.filter(d => !isOpen(d)).length },
          { id: 'all', label: 'All', count: disputes.length },
        ]} />
      </div>

      <DataTable label="Disputes" rows={rows} columns={columns} rowKey={d => d.id} onOpen={d => setOpen(d.id)} openKey={openId}
        rowTone={d => d.status === 'open' ? 'attention' : undefined}
        empty={<Empty icon={CheckCircle2} title={filter === 'open' ? 'Nothing to settle' : 'No disputes'}>{filter === 'open' ? 'When a buyer reports a problem with an order, it shows up here.' : 'Disputes buyers raise appear here.'}</Empty>} />

      {open && <DisputePanel key={open.id} d={open} order={orders.find(o => o.id === open.orderId)} steps={steps}
        onClose={() => setOpen(null)} onStatus={(s, r) => onStatus(open.id, s, r)} onOpenOrder={onOpenOrder} />}
    </div>
  );
}

function DisputePanel({ d, order, steps, onClose, onStatus, onOpenOrder }: {
  d: Dispute; order?: AdminOrder; steps: ReturnType<typeof usePanelSteps>;
  onClose: () => void; onStatus: (s: DisputeStatus, resolution?: string) => Promise<boolean>; onOpenOrder: (id: string) => void;
}) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<DisputeStatus | null>(null);
  // Keeps what you typed if the save fails
  const act = async (s: DisputeStatus, fallback?: string) => { setBusy(s); const ok = await onStatus(s, note.trim() || fallback); setBusy(null); if (ok) setNote(''); };
  const waited = daysSince(d.createdIso);

  return (
    <Panel title={REASON_LABELS[d.reason] ?? d.reason} onClose={onClose} {...steps}
      picture={order?.productImage ? <img src={order.productImage} alt="" /> : <i aria-hidden="true"><AlertTriangle /></i>}
      sub={<>Order {d.orderId} · opened {d.createdIso ? fmtDate(d.createdIso) : d.createdAt}</>}
      status={<Pill tone={STATUS[d.status].tone}>{STATUS[d.status].label}</Pill>}
      footer={isOpen(d) && (
        <>
          <label className="w-full">
            <span className="ad-strong block mb-2">Your decision, in a sentence</span>
            <textarea className="pg-input" rows={2} value={note} onChange={e => setNote(e.target.value)}
              placeholder="For example: the courier confirmed the parcel was lost, so the buyer gets a full refund." />
          </label>
          <p className="ad-foot-note">The buyer and the seller both see this.</p>
          {d.status === 'open' && (
            <button className="pg-btn pg-btn-line" disabled={!!busy} onClick={() => act('under_review')}>{busy === 'under_review' && <Loader2 className="animate-spin" aria-hidden="true" />}Looking into it</button>
          )}
          <button className="pg-btn pg-btn-line" disabled={!!busy} onClick={() => act('resolved_seller', 'Settled for the seller. The payment was released to them.')}>
            {busy === 'resolved_seller' && <Loader2 className="animate-spin" aria-hidden="true" />}Pay the seller
          </button>
          <button className="pg-btn" disabled={!!busy} onClick={() => act('resolved_buyer', 'Settled for the buyer. They get a full refund.')}>
            {busy === 'resolved_buyer' && <Loader2 className="animate-spin" aria-hidden="true" />}Refund {money(d.amount)}
          </button>
        </>
      )}>

      <div className={`ad-callout ${isOpen(d) ? 'ad-callout-yellow' : 'ad-callout-grey'}`}>
        <UserRound aria-hidden="true" />
        <span><b>What {d.buyerName} said</b>{d.description || 'They didn\'t add any details.'}</span>
      </div>
      {d.resolution && (
        <div className="ad-callout ad-callout-green"><CheckCircle2 aria-hidden="true" />
          <span><b>Your decision{d.resolvedAt && `, ${d.resolvedAt}`}</b>{d.resolution}</span>
        </div>
      )}

      <PanelSection title="Details">
        <Facts items={[
          { Icon: UserRound, label: 'Buyer', value: d.buyerName },
          { Icon: Store, label: 'Seller', value: d.sellerName },
          { Icon: DollarSign, label: 'At stake', value: money(d.amount) },
          { Icon: Calendar, label: 'Opened', value: `${d.createdAt}${waited !== undefined && isOpen(d) ? ` (${waited === 0 ? 'today' : `${waited} day${waited === 1 ? '' : 's'} ago`})` : ''}` },
        ]} />
      </PanelSection>

      <PanelSection title="The order">
        {order ? (
          <div className="ad-mini">
            <button type="button" onClick={() => onOpenOrder(order.id)}>
              {order.productImage && <img src={order.productImage} alt="" />}
              <Two top={order.product ?? order.id} sub={`${order.id} · ${order.createdAt}`} />
              <span className="ad-mini-end">{money(order.amount)}</span>
            </button>
          </div>
        ) : <p className="ad-dim"><Package className="inline w-4 h-4 mr-1" aria-hidden="true" />Order {d.orderId}</p>}
      </PanelSection>
    </Panel>
  );
}
