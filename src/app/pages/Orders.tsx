import React, { useState } from 'react';
import {
  Package, ShieldCheck, Star, X, Loader2,
  CheckCircle2, Truck, RotateCcw,
} from 'lucide-react';
import { useStore, PlacedOrder, EscrowStatus } from '../context/StoreContext';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import {
  MiniTracker, BuyerTrackingModal, TrackOrderData,
} from '../components/OrderTracker';
import { PageTitle } from '../components/page';

// ─── Step label for mini display ──────────────────────────────────────────────
const STEP_LABEL: Record<EscrowStatus, string> = {
  awaiting_payment:   'Awaiting Payment',
  payment_confirmed:  'Payment Secured',
  funds_held:         'Seller Processing',
  in_transit:         'Out for Delivery',
  delivery_confirmed: 'Delivered',
  released:           'Complete',
  disputed:           'Under Dispute',
};

const STEP_COLOR: Record<EscrowStatus, { text: string; bg: string }> = {
  awaiting_payment:   { text: '#856404', bg: 'color-mix(in srgb, var(--color-brand-yellow) 12%, transparent)' },
  payment_confirmed:  { text: '#1e40af', bg: 'rgba(30,64,175,0.08)' },
  funds_held:         { text: '#856404', bg: 'color-mix(in srgb, var(--color-brand-yellow) 12%, transparent)' },
  in_transit:         { text: '#0369a1', bg: 'rgba(3,105,161,0.08)' },
  delivery_confirmed: { text: 'var(--color-brand-green)', bg: 'color-mix(in srgb, var(--color-brand-green) 10%, transparent)' },
  released:           { text: 'var(--color-brand-green)', bg: 'color-mix(in srgb, var(--color-brand-green) 10%, transparent)' },
  disputed:           { text: 'var(--color-brand-red)', bg: 'color-mix(in srgb, var(--color-brand-red) 8%, transparent)' },
};

// ─── Rate & Review Modal ──────────────────────────────────────────────────────
function ReviewModal({ productName, onClose }: { productName: string; onClose: () => void }) {
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async () => {
    if (!rating) { toast.error('Please select a star rating'); return; }
    setLoading(true);
    await new Promise(r => setTimeout(r, 1000));
    setLoading(false);
    setDone(true);
    toast.success('Review submitted! Thank you.');
    setTimeout(onClose, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.48)', backdropFilter: 'blur(2px)' }}>
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-yellow-50 flex items-center justify-center">
              <Star className="w-3.5 h-3.5 text-yellow-500" fill="none" />
            </div>
            <p className="text-gray-900" style={{ fontWeight: 700 }}>Rate & Review</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-gray-100 transition-colors cursor-pointer border-none bg-transparent">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        <div className="px-5 py-5">
          {done ? (
            <div className="text-center py-4">
              <div className="w-14 h-14 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-7 h-7 text-brand-green" />
              </div>
              <p className="text-gray-900" style={{ fontWeight: 700 }}>Review submitted!</p>
              <p className="text-sm text-gray-600 mt-1">Thank you for your feedback.</p>
            </div>
          ) : (
            <>
              <p className="text-sm text-gray-600 mb-4 truncate">{productName}</p>
              <div className="flex gap-2 justify-center mb-5">
                {[1, 2, 3, 4, 5].map(i => (
                  <button key={i} type="button"
                    onMouseEnter={() => setHovered(i)}
                    onMouseLeave={() => setHovered(0)}
                    onClick={() => setRating(i)}
                    className="p-0 bg-transparent border-none cursor-pointer transition-transform hover:scale-110">
                    <Star className="w-9 h-9 transition-colors"
                      fill={(hovered || rating) >= i ? 'var(--color-brand-yellow)' : 'none'}
                      color={(hovered || rating) >= i ? 'var(--color-brand-yellow)' : 'var(--color-gray-300)'} />
                  </button>
                ))}
              </div>
              <textarea value={comment} onChange={e => setComment(e.target.value)}
                placeholder="Share your experience with other shoppers…" rows={3}
                className="w-full border-2 border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 resize-none focus:outline-none focus:border-brand-black transition-colors bg-white" />
              <button onClick={submit} disabled={loading}
                className="pg-btn w-full mt-3">
                {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Submitting…</> : 'Submit Review'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Placed Order Card (from StoreContext) ────────────────────────────────────
export type OrderAction = { id: string; label: string; Icon: React.ElementType; onClick: () => void; busy?: boolean };

/** Everything a buyer can do with an order, shared by the order card and the dashboard table. */
export function useOrderActions(order: PlacedOrder) {
  const { confirmDelivery, cancelOrder, reorder } = useStore();
  const [showTracker, setShowTracker] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const firstItem = order.items[0];
  const stepLabel = order.status === 'cancelled' ? 'Cancelled' : STEP_LABEL[order.escrowStatus] ?? 'Processing';
  const stepColor = STEP_COLOR[order.escrowStatus] ?? STEP_COLOR.awaiting_payment;

  const handleConfirmDelivery = async () => {
    setConfirmLoading(true);
    await new Promise(r => setTimeout(r, 1200));
    confirmDelivery(order.id);
    toast.success('Delivery confirmed!', { description: 'Funds released to seller.' });
    setConfirmLoading(false);
  };

  const trackData: TrackOrderData = {
    id: order.id,
    productName: firstItem?.product.name ?? 'Order',
    productImage: firstItem?.product.image ?? '',
    sellerName: firstItem?.product.sellerName ?? 'Seller',
    total: order.total,
    escrowStatus: order.escrowStatus,
    deliveryMethod: order.deliveryMethod,
    trackingNumber: order.trackingNumber,
    deliveryPartner: order.deliveryPartner,
    date: order.date,
    address: order.address,
    buyerName: order.name,
    buyerPhone: order.phone,
    paymentMethod: order.paymentMethod,
  };

  // Besides tracking, which is always there
  const actions: OrderAction[] = [];
  if (order.status === 'in_transit') actions.push({ id: 'confirm', label: 'Confirm delivery', Icon: CheckCircle2, onClick: handleConfirmDelivery, busy: confirmLoading });
  if (order.status === 'delivered') {
    actions.push({ id: 'rate', label: 'Rate order', Icon: Star, onClick: () => setShowReview(true) });
    actions.push({ id: 'reorder', label: 'Reorder', Icon: RotateCcw, onClick: () => { reorder(order.id); toast.info('Reorder requested'); } });
  }
  if (order.status === 'pending' || order.status === 'confirmed') {
    actions.push({ id: 'cancel', label: 'Cancel', Icon: X, onClick: () => { cancelOrder(order.id); toast.info('Cancellation requested'); } });
  }

  const modals = (
    <>
      {showTracker && (
        <BuyerTrackingModal
          order={trackData}
          onClose={() => setShowTracker(false)}
          onConfirmDelivery={handleConfirmDelivery}
          onReview={() => setShowReview(true)}
        />
      )}
      {showReview && firstItem && (
        <ReviewModal productName={firstItem.product.name} onClose={() => setShowReview(false)} />
      )}
    </>
  );

  return { modals, actions, track: () => setShowTracker(true), stepLabel, stepColor };
}

export function PlacedOrderCard({ order }: { order: PlacedOrder }) {
  const navigate = useNavigate();
  const { modals, actions, track, stepLabel, stepColor: sc } = useOrderActions(order);
  const firstItem = order.items[0];

  return (
    <>
      {modals}
      <div className="pg-card overflow-hidden">
        <div className="p-5 flex flex-wrap sm:flex-nowrap items-center gap-4">
          <div className="w-20 h-20 rounded-2xl overflow-hidden bg-gray-100 shrink-0 cursor-pointer"
            onClick={() => firstItem && navigate(`/product/${firstItem.product.id}`)}>
            {firstItem && (
              <img src={firstItem.product.image} alt={firstItem.product.name}
                className="w-full h-full object-cover" />
            )}
          </div>
          <div className="flex-1 min-w-0 max-sm:basis-[60%]">
            <p className="text-gray-900 sm:truncate" style={{ fontWeight: 700, fontSize: 'var(--text-base)' }}>
              {firstItem?.product.name}
              {order.items.length > 1 && (
                <span className="text-gray-600 text-sm" style={{ fontWeight: 500 }}>
                  {' '}+{order.items.length - 1} more
                </span>
              )}
            </p>
            <p className="text-gray-600 text-sm mt-0.5">
              {firstItem?.product.sellerName} · {order.date}
            </p>
          </div>
          <p className="pg-num shrink-0 max-sm:mr-auto">
            ${order.total.toFixed(2)}
          </p>
          <span className="shrink-0 px-3 py-1.5 rounded-full text-sm" style={{ background: sc.bg, color: sc.text, fontWeight: 700 }}>
            {stepLabel}
          </span>
        </div>

        <div className="border-t border-gray-100 p-5 flex flex-wrap gap-2 items-center">
          <button onClick={track} className="pg-btn pg-btn-sm">
            <Package className="w-3.5 h-3.5" /> Track Order
          </button>
          <button onClick={() => navigate('/trust-center')} className="pg-btn pg-btn-line pg-btn-sm">
            <ShieldCheck className="w-3.5 h-3.5" /> Buyer protection
          </button>
          {actions.map(a => (
            <button key={a.id} onClick={a.onClick} disabled={a.busy} className="pg-btn pg-btn-line pg-btn-sm">
              {a.busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <a.Icon className="w-3.5 h-3.5" />} {a.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

// ─── Legacy Order Card (kept for backwards compat, no longer used) ────────────
function MockOrderCard({ order }: { order: { id: string; productName: string; productImage: string; sellerName: string; price: number; quantity: number; escrowStatus: string; deliveryMethod: string; trackingNumber?: string; deliveryPartner?: string; date: string } }) {
  const navigate = useNavigate();
  const [showTracker, setShowTracker] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [escrowStatus, setEscrowStatus] = useState<EscrowStatus>(order.escrowStatus as EscrowStatus);

  const sc = STEP_COLOR[escrowStatus] ?? STEP_COLOR.awaiting_payment;
  const stepLabel = STEP_LABEL[escrowStatus] ?? 'Processing';

  const trackData: TrackOrderData = {
    id: order.id,
    productName: order.productName,
    productImage: order.productImage,
    sellerName: order.sellerName,
    total: order.price * order.quantity,
    escrowStatus,
    deliveryMethod: order.deliveryMethod,
    trackingNumber: order.trackingNumber,
    deliveryPartner: order.deliveryPartner,
    date: order.date,
  };

  const handleConfirmDelivery = () => {
    setEscrowStatus('released');
    toast.success('Delivery confirmed!', { description: 'Funds released to seller.' });
  };

  return (
    <>
      {showTracker && (
        <BuyerTrackingModal
          order={trackData}
          onClose={() => setShowTracker(false)}
          onConfirmDelivery={escrowStatus === 'in_transit' ? handleConfirmDelivery : undefined}
          onReview={() => setShowReview(true)}
        />
      )}
      {showReview && (
        <ReviewModal productName={order.productName} onClose={() => setShowReview(false)} />
      )}

      <div className="pg-card overflow-hidden">
        <div className="p-5">
          <div className="flex items-start gap-3.5">
            {/* Image */}
            <div className="w-[72px] h-[72px] rounded-2xl overflow-hidden bg-gray-100 shrink-0 cursor-pointer"
              onClick={() => navigate('/shop')}>
              <img src={order.productImage} alt={order.productName} className="w-full h-full object-cover" />
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-gray-900 truncate" style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>
                    {order.productName}
                  </p>
                  <p className="text-gray-600 text-sm mt-0.5">
                    {order.sellerName} · Qty {order.quantity} · {order.date}
                  </p>
                </div>
                <p style={{ fontWeight: 900, fontSize: 'var(--text-base)', color: 'var(--color-brand-green)', flexShrink: 0 }}>
                  ${(order.price * order.quantity).toFixed(2)}
                </p>
              </div>

              {/* Mini tracker */}
              <div className="mt-3">
                <MiniTracker escrowStatus={escrowStatus} />
                <div className="flex items-center justify-between mt-1.5">
                  <span className="px-2 py-0.5 rounded-full text-sm" style={{ background: sc.bg, color: sc.text, fontWeight: 700 }}>
                    {stepLabel}
                  </span>
                  {order.trackingNumber && (
                    <span className="flex items-center gap-1 text-sm text-blue-600 font-mono" style={{ fontWeight: 500 }}>
                      <Truck className="w-3 h-3" /> {order.trackingNumber}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action bar */}
        <div className="border-t border-gray-100 p-5 flex flex-wrap gap-2 items-center">
          <button onClick={() => setShowTracker(true)}
            className="pg-btn pg-btn-sm">
            <Package className="w-3.5 h-3.5" /> Track Order
          </button>

          <button onClick={() => navigate('/trust-center')}
            className="pg-btn pg-btn-line pg-btn-sm">
            <ShieldCheck className="w-3.5 h-3.5" /> Buyer protection
          </button>

          {(escrowStatus === 'delivery_confirmed' || escrowStatus === 'released') && (
            <button onClick={() => setShowReview(true)}
              className="pg-btn pg-btn-line pg-btn-sm">
              <Star className="w-3.5 h-3.5" /> Rate Order
            </button>
          )}
        </div>
      </div>
    </>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────
function EmptyState({ tab }: { tab: string }) {
  const navigate = useNavigate();
  return (
    <div className="pg-card p-16 text-center">
      <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mx-auto mb-4">
        <Package className="w-8 h-8 text-gray-200" />
      </div>
      <h3 className="pg-h3 mb-2">No orders here</h3>
      <p className="text-sm text-gray-600 mb-5 max-w-xs mx-auto">
        {tab === 'active' ? 'No active orders right now.' : 'Your completed orders will show here.'}
      </p>
      <button onClick={() => navigate('/shop')}
        className="pg-btn">
        Browse products
      </button>
    </div>
  );
}

// ─── Main Orders page ─────────────────────────────────────────────────────────
export function Orders() {
  const { placedOrders } = useStore();
  const allPlaced = [...placedOrders];
  const isEmpty = allPlaced.length === 0;

  return (
    <div className="pg min-h-screen">
      <PageTitle crumbs={[{ label: 'My orders' }]} title="My orders" sub="Follow everything you've bought, from payment to delivery." />
      <div className="pg-wrap pb-24">
        <div className="max-w-4xl">
        {isEmpty ? (
          <EmptyState tab="all" />
        ) : (
          <div className="space-y-3">
            {allPlaced.map(order => (
              <PlacedOrderCard key={order.id} order={order} />
            ))}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}