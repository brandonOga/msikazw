import { useEffect, useMemo, useState } from 'react';
import { CreditCard, Loader2, Pencil, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import type { AdminOrder } from '../../../lib/db/admin';
import { fetchZigRate } from '../../../lib/exchange';
import { saveZigRate, useSiteSettings } from '../../../lib/siteSettings';
import { Dialog, Empty, SectionHead } from './ui';
import { type Column, DataTable, Two, money } from './table';

const HELD = ['payment_confirmed', 'funds_held', 'in_transit', 'delivery_confirmed'];
const rateLabel = (r: number) => r.toLocaleString('en-US', { maximumFractionDigits: 4 });

type Row = { seller: string; sellerId?: string; held: number; heldCount: number; paid: number; paidMonth: number };

export function AdminPayouts({ orders, onOpenSeller }: { orders: AdminOrder[]; onOpenSeller: (sellerId: string | undefined, name: string) => void }) {
  const settings = useSiteSettings();
  const [market, setMarket] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  useEffect(() => { fetchZigRate().then(setMarket); }, []);
  const rate = settings.zigRate ?? market;

  // What each shop is owed (held until delivery) and has been paid
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const rows = useMemo(() => {
    const by = new Map<string, Row>();
    for (const o of orders) {
      if (o.status === 'cancelled') continue;
      const r = by.get(o.seller) ?? { seller: o.seller, sellerId: o.sellerId, held: 0, heldCount: 0, paid: 0, paidMonth: 0 };
      if (HELD.includes(o.escrowStatus)) { r.held += o.amount; r.heldCount++; }
      if (o.escrowStatus === 'released') { r.paid += o.amount; if (new Date(o.createdIso) >= monthStart) r.paidMonth += o.amount; }
      by.set(o.seller, r);
    }
    return [...by.values()].filter(r => r.held || r.paid).sort((a, b) => b.held - a.held);
  }, [orders]); // eslint-disable-line react-hooks/exhaustive-deps

  const held = rows.reduce((s, r) => s + r.held, 0);
  const paidMonth = rows.reduce((s, r) => s + r.paidMonth, 0);

  const columns: Column<Row>[] = [
    { id: 'seller', label: 'Seller', primary: true, sort: r => r.seller.toLowerCase(), cell: r => <b className="text-brand-black">{r.seller}</b> },
    { id: 'held', label: 'Held for them', align: 'end', sort: r => r.held, cell: r => r.held ? <Two top={money(r.held)} sub={`${r.heldCount} order${r.heldCount === 1 ? '' : 's'} on the way`} /> : <span className="ad-dim">None</span> },
    { id: 'month', label: 'Paid this month', align: 'end', hideSm: true, sort: r => r.paidMonth, cell: r => r.paidMonth ? money(r.paidMonth) : <span className="ad-dim">None</span> },
    { id: 'paid', label: 'Paid in total', align: 'end', sort: r => r.paid, cell: r => money(r.paid) },
  ];

  return (
    <div>
      <SectionHead title="Payouts" sub="Money Msika is holding for sellers until their orders arrive, what they've been paid, and the ZiG rate shoppers see." />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="pg-card p-5">
          <p className="text-xs text-gray-600 mb-2 font-semibold">Held for sellers</p>
          <p className="pg-num">{money(held)}</p>
          <p className="text-xs text-gray-500 mt-1">Paid out when buyers get their orders</p>
        </div>
        <div className="pg-card p-5">
          <p className="text-xs text-gray-600 mb-2 font-semibold">Paid to sellers this month</p>
          <p className="pg-num">{money(paidMonth)}</p>
          <p className="text-xs text-gray-500 mt-1">Since {monthStart.toLocaleDateString('en-ZW', { day: 'numeric', month: 'long' })}</p>
        </div>
        <div className="pg-card p-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="text-xs text-gray-600 font-semibold">USD → ZiG rate</p>
            <button className="pg-btn pg-btn-line pg-btn-sm" onClick={() => setEditing(true)}><Pencil aria-hidden="true" /> Edit</button>
          </div>
          <p className="pg-num">{rate ? `1 : ${rateLabel(rate)}` : '…'}</p>
          <p className="text-xs text-gray-500 mt-1">{settings.zigRate ? 'Set by you' : 'Market rate, checked every hour'}</p>
        </div>
      </div>

      <DataTable label="Payouts by seller" rows={rows} columns={columns} rowKey={r => r.seller} onOpen={r => onOpenSeller(r.sellerId, r.seller)}
        empty={<Empty icon={CreditCard} title="Nothing to pay out yet">When buyers pay for orders, the money held for each seller shows here.</Empty>} />

      {editing && <RateDialog current={settings.zigRate} market={market} onClose={() => setEditing(false)} />}
    </div>
  );
}

function RateDialog({ current, market, onClose }: { current: number | null; market: number | null; onClose: () => void }) {
  const [value, setValue] = useState(String(current ?? market ?? ''));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const n = Number(value);
  const sample = 10;

  const save = async (rate: number | null) => {
    if (rate !== null && (!Number.isFinite(rate) || rate <= 0)) { setError('Enter how many ZiG one US dollar buys, for example 26.8.'); return; }
    setBusy(true);
    const err = await saveZigRate(rate);
    setBusy(false);
    if (err) { setError(err); return; }
    toast.success(rate === null ? 'Back to the market rate' : `Rate set to 1 : ${rateLabel(rate)}`, { description: 'Shoppers see ZiG prices at this rate.' });
    onClose();
  };

  return (
    <Dialog title="USD → ZiG rate" onClose={onClose}
      footer={<>
        {current !== null && <button className="pg-btn pg-btn-line" disabled={busy} onClick={() => save(null)}><RefreshCw aria-hidden="true" /> Use the market rate</button>}
        <button className="pg-btn" disabled={busy || !value} onClick={() => save(n)}>{busy && <Loader2 className="animate-spin" aria-hidden="true" />}Save rate</button>
      </>}>
      <p className="text-sm text-gray-600 mb-4">Shoppers who pick ZiG see prices at this rate. Leave it on the market rate unless it's wrong or out of date.</p>
      <label className="block">
        <span className="ad-strong block mb-2">ZiG for one US dollar</span>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-gray-600 whitespace-nowrap">$1 =</span>
          <input className="pg-input" inputMode="decimal" autoFocus value={value} aria-invalid={!!error}
            onChange={e => { setValue(e.target.value.replace(/[^\d.]/g, '')); setError(''); }}
            onKeyDown={e => { if (e.key === 'Enter') save(n); }} />
          <span className="text-sm font-semibold text-gray-600">ZiG</span>
        </div>
      </label>
      {error && <p className="text-sm text-brand-red mt-2" role="alert">{error}</p>}
      <p className="text-xs text-gray-500 mt-3">
        {market ? <>Market rate now: 1 : {rateLabel(market)}. </> : null}
        {n > 0 && <>A ${sample} item shows as ZiG {Math.round(sample * n).toLocaleString('en-US')}.</>}
      </p>
    </Dialog>
  );
}
