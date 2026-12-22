import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { SearchField } from '../components/page';
import { useStore } from '../context/StoreContext';
import {
  LayoutDashboard, Package, ShoppingBag, Wallet, TrendingUp,
  UserCircle, Plus, Edit2, Bell, ChevronRight,
  ArrowUpRight, Zap, Check, ShieldCheck, X, RefreshCw, Loader2,
  Trash2, Truck, DollarSign, Menu,
  AlertCircle, ArrowRight, ExternalLink,
  LayoutGrid, List, CheckCircle2,
  MoreVertical, Eye, Camera, MapPin, Phone, MessageCircle,
  Globe, Store, Star, BadgeCheck, ImageIcon, Upload,
XCircle, } from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { useCategories } from '../../lib/categories';
import { Product } from '../data/mockData';
import { EscrowStatus, QuotationRequest } from '../context/StoreContext';
import { toast } from 'sonner';
import { SellerFulfillmentModal, TrackOrderData } from '../components/OrderTracker';
import { uploadProductImage, uploadSellerImage } from '../../lib/storage';
import { isSupabaseConfigured } from '../../lib/supabase';
import { notify } from '../../lib/api';
import { fetchSellerOrders, type SellerOrderItem } from '../../lib/db/orders';
import * as ordersDb from '../../lib/db/orders';
import * as quotationsDb from '../../lib/db/quotations';
import { fetchSellerById, fetchSellerPrivate, saveSellerPrivate, updateSeller } from '../../lib/db/sellers';
import { SELLER_HEADER_H } from '../DashboardLayout';
import { AFRICAN_CODES, joinPhone, splitPhone } from '../components/PhoneInput';

// ─── Types ────────────────────────────────────────────────────────────────────
type Tab = 'overview' | 'products' | 'orders' | 'payments' | 'analytics' | 'profile' | 'notifications' | 'quotations';
type Order = SellerOrderItem;

// ─── Constants ────────────────────────────────────────────────────────────────
const ESCROW_META: Record<string, { bg: string; text: string; label: string; step: number }> = {
  awaiting_payment:  { bg: '#FFF3CD', text: 'var(--color-brand-black)', label: 'Awaiting Payment', step: 0 },
  payment_confirmed: { bg: '#CCE5FF', text: '#004085', label: 'Payment Confirmed', step: 1 },
  funds_held:        { bg: 'color-mix(in srgb, var(--color-brand-yellow) 15%, transparent)', text: 'var(--color-brand-black)', label: 'Pack & Ship', step: 2 },
  in_transit:        { bg: '#CCE5FF', text: '#004085', label: 'In Transit', step: 3 },
  delivery_confirmed:{ bg: 'color-mix(in srgb, var(--color-brand-green) 12%, transparent)', text: 'var(--color-brand-green)', label: 'Delivered', step: 4 },
  released:          { bg: 'color-mix(in srgb, var(--color-brand-green) 15%, transparent)', text: 'var(--color-brand-green-dark)', label: 'Paid Out', step: 5 },
  disputed:          { bg: '#F8D7DA', text: '#842029', label: 'Disputed', step: -1 },
};

const STATUS_FLOW = [
  'awaiting_payment', 'payment_confirmed', 'funds_held',
  'in_transit', 'delivery_confirmed', 'released',
];


// Revenue and category data are computed from real orders below (inside the component)

// ─── Shared atoms ─────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const m = ESCROW_META[status] ?? ESCROW_META.awaiting_payment;
  return (
    <span className="inline-flex items-center px-2.5 py-1 rounded-full whitespace-nowrap"
      style={{ background: m.bg, color: m.text, fontSize: 'var(--text-xs)', fontWeight: 700 }}>
      {m.label}
    </span>
  );
}

// ─── Product Modal ────────────────────────────────────────────────────────────
// Hoisted to module scope: defining these inside ProductModal made them a
// fresh component type on every render (e.g. every keystroke elsewhere in
// the form), so React unmounted/remounted their DOM on each change.
function MediaUploader({
  images, dragOver, setDragOver, handleDrop, galleryUploading, handleGalleryUpload, removeGalleryImage, moveImage,
}: {
  images: string[]; dragOver: boolean; setDragOver: (v: boolean) => void;
  handleDrop: (e: React.DragEvent) => void; galleryUploading: boolean;
  handleGalleryUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  removeGalleryImage: (idx: number) => void; moveImage: (from: number, to: number) => void;
}) {
  return (
    <div
      onDragOver={e => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      className="rounded-xl border-2 border-dashed transition-colors overflow-hidden"
      style={{ borderColor: dragOver ? 'var(--color-brand-green)' : 'var(--color-gray-300)', background: dragOver ? 'color-mix(in srgb, var(--color-brand-green) 3%, transparent)' : '#FAFAFA' }}
    >
      {images.length === 0 ? (
        <label className="flex flex-col items-center justify-center gap-3 py-10 cursor-pointer">
          <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
            {galleryUploading ? <Loader2 className="w-6 h-6 text-brand-green animate-spin" /> : <ImageIcon className="w-6 h-6 text-gray-500" />}
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-gray-700">{galleryUploading ? 'Uploading…' : 'Add media'}</p>
            <p className="text-xs text-gray-600 mt-0.5">or drop files to upload</p>
          </div>
          {!galleryUploading && (
            <span className="px-4 py-1.5 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-gray-700 hover:border-brand-green hover:text-brand-green transition-colors">
              Add files
            </span>
          )}
          <input type="file" accept="image/*" multiple className="hidden" onChange={handleGalleryUpload} disabled={galleryUploading} />
        </label>
      ) : (
        <div className="p-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
            {images.map((url, idx) => (
              <div key={idx} className="relative rounded-lg overflow-hidden bg-gray-100 group" style={{ aspectRatio: '1' }}>
                <img src={url} alt="" className="w-full h-full object-cover" onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                {idx === 0 && <span className="absolute top-1 left-1 bg-gray-900/70 text-white rounded px-1.5 py-0.5 text-xs font-bold leading-none">Featured</span>}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center gap-1.5 opacity-0 group-hover:opacity-100">
                  {idx > 0 && <button type="button" onClick={() => moveImage(idx, idx - 1)} className="w-6 h-6 rounded-full bg-white/90 text-gray-700 flex items-center justify-center border-none text-xs font-bold">‹</button>}
                  <button type="button" onClick={() => removeGalleryImage(idx)} className="w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center border-none"><X className="w-3 h-3" /></button>
                  {idx < images.length - 1 && <button type="button" onClick={() => moveImage(idx, idx + 1)} className="w-6 h-6 rounded-full bg-white/90 text-gray-700 flex items-center justify-center border-none text-xs font-bold">›</button>}
                </div>
              </div>
            ))}
          </div>
          {images.length < 8 ? (
            <label className="pg-btn pg-btn-line pg-btn-sm w-full">
              {galleryUploading ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Uploading…</> : <><Upload className="w-3.5 h-3.5" />Add more</>}
              <input type="file" accept="image/*" multiple className="hidden" onChange={handleGalleryUpload} disabled={galleryUploading} />
            </label>
          ) : <p className="text-xs text-gray-600 text-center">Maximum 8 images reached</p>}
        </div>
      )}
    </div>
  );
}

function Toggle({ checked, label, onToggle }: { checked: boolean; label: string; onToggle: () => void }) {
  return (
    <div
      className="flex items-center justify-between py-2.5 border-b border-gray-100 last:border-0 cursor-pointer select-none"
      onClick={onToggle}
    >
      <span className="text-sm text-gray-700">{label}</span>
      <div className="w-10 h-5 rounded-full transition-colors relative shrink-0" style={{ background: checked ? 'var(--color-brand-green)' : 'var(--color-gray-300)' }}>
        <div className="w-4 h-4 rounded-full bg-white absolute top-0.5 shadow-sm transition-all duration-200" style={{ left: checked ? '22px' : '2px' }} />
      </div>
    </div>
  );
}

function ProductModal({ product, onSave, onClose, userId }: {
  product?: Product; onSave: (d: Omit<Product, 'id'>) => void; onClose: () => void; userId?: string;
}) {
  const categories = useCategories();
  const isEdit = !!product;
  const [form, setForm] = useState({
    name: product?.name || '', description: product?.description || '',
    price: product?.price?.toString() || '', originalPrice: product?.originalPrice?.toString() || '',
    category: product?.category || '',
    inStock: product?.inStock ?? true, isDeal: product?.isDeal ?? false, isNew: product?.isNew ?? true,
    deliveryBadge: product?.deliveryBadge || 'Same-Day Delivery',
    paymentMethods: product?.paymentMethods || ['EcoCash'],
    sellerId: '', sellerName: '',
    rating: product?.rating || 0, reviewCount: product?.reviewCount || 0,
    reviews: product?.reviews || [], images: product?.images || [],
    tags: product?.tags?.join(', ') || '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = 'Product name is required';
    if (!form.price || isNaN(+form.price) || +form.price <= 0) e.price = 'Valid price required';
    if (!form.category) e.category = 'Select a category';
    if (!form.description.trim()) e.description = 'Description is required';
    setErrors(e); return Object.keys(e).length === 0;
  };

  const uploadFiles = async (files: File[]) => {
    if (!files.length) return;
    const remaining = 8 - form.images.length;
    const toUpload = files.slice(0, remaining);
    if (!isSupabaseConfigured || !userId) {
      const urls = toUpload.map(f => URL.createObjectURL(f));
      setForm(f => ({ ...f, images: [...f.images, ...urls] }));
      return;
    }
    setGalleryUploading(true);
    const results = await Promise.all(toUpload.map(file => uploadProductImage(userId, file)));
    setGalleryUploading(false);
    const uploaded = results.filter(r => r.url).map(r => r.url as string);
    const failed = results.filter(r => r.error);
    if (failed.length) toast.error(`${failed.length} image(s) failed to upload`);
    if (uploaded.length) setForm(f => ({ ...f, images: [...f.images, ...uploaded] }));
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    await uploadFiles(files);
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
    await uploadFiles(files);
  };

  const removeGalleryImage = (idx: number) => {
    setForm(f => ({ ...f, images: f.images.filter((_, i) => i !== idx) }));
  };

  const moveImage = (from: number, to: number) => {
    setForm(f => {
      const imgs = [...f.images];
      const [item] = imgs.splice(from, 1);
      imgs.splice(to, 0, item);
      return { ...f, images: imgs };
    });
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    await new Promise(r => setTimeout(r, 900));
    const img = form.images[0] || 'https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?w=600&q=80';
    onSave({
      name: form.name.trim(), description: form.description.trim(),
      price: +form.price, originalPrice: form.originalPrice ? +form.originalPrice : undefined,
      category: form.category, image: img, images: form.images,
      inStock: form.inStock, isDeal: form.isDeal, isNew: form.isNew,
      deliveryBadge: form.deliveryBadge, paymentMethods: form.paymentMethods,
      sellerId: form.sellerId, sellerName: form.sellerName,
      rating: form.rating, reviewCount: form.reviewCount, reviews: form.reviews,
      tags: form.tags.split(',').map(t => t.trim()).filter(Boolean),
    });
    setSaving(false);
    toast.success(isEdit ? 'Product updated!' : 'Product added to your store!');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(2px)' }}>
      <div className="bg-[#F6F6F7] rounded-2xl w-full shadow-2xl flex flex-col" style={{ maxWidth: '900px', maxHeight: '94vh' }}>

        {/* ── Header ── */}
        <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-gray-200 rounded-t-2xl shrink-0">
          <h2 className="pg-h3">{isEdit ? 'Edit product' : 'Add product'}</h2>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="pg-btn pg-btn-line pg-btn-sm">
              Discard
            </button>
            <button onClick={handleSave} disabled={saving}
              className="pg-btn pg-btn-sm">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {saving ? 'Saving…' : isEdit ? 'Save' : 'Save'}
            </button>
          </div>
        </div>

        {/* ── Two-column body ── */}
        <div className="flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_280px] gap-4 p-4">

            {/* ── Left column ── */}
            <div className="space-y-4">

              {/* Title & Description */}
              <div className="pg-card p-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                    Title<span className="text-red-500 ml-0.5">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={e => { setForm(f => ({ ...f, name: e.target.value })); setErrors(er => ({ ...er, name: '' })); }}
                    placeholder="e.g. Wireless Earbuds Pro"
                    className={`w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:border-brand-green transition-colors bg-white ${errors.name ? 'border-red-400' : 'border-gray-200'}`}
                  />
                  {errors.name && <p className="text-xs text-red-500 mt-1 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{errors.name}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                    Description<span className="text-red-500 ml-0.5">*</span>
                  </label>
                  <textarea
                    value={form.description}
                    onChange={e => { setForm(f => ({ ...f, description: e.target.value })); setErrors(er => ({ ...er, description: '' })); }}
                    placeholder="Describe your product…"
                    rows={4}
                    className={`w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:border-brand-green bg-white resize-none transition-colors ${errors.description ? 'border-red-400' : 'border-gray-200'}`}
                  />
                  {errors.description && <p className="text-xs text-red-500 mt-1 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{errors.description}</p>}
                </div>
              </div>

              {/* Media */}
              <div className="pg-card p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="pg-h3">Media</h3>
                  {form.images.length > 0 && <span className="text-xs text-gray-600">{form.images.length}/8 · first is featured</span>}
                </div>
                <MediaUploader
                  images={form.images} dragOver={dragOver} setDragOver={setDragOver} handleDrop={handleDrop}
                  galleryUploading={galleryUploading} handleGalleryUpload={handleGalleryUpload}
                  removeGalleryImage={removeGalleryImage} moveImage={moveImage}
                />
                <p className="text-xs text-gray-600 mt-2">JPG, PNG, WebP · Max 5 MB each</p>
              </div>

              {/* Pricing */}
              <div className="pg-card p-5">
                <h3 className="pg-h3 mb-4">Pricing</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Price (USD)<span className="text-red-500 ml-0.5">*</span></label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-600">$</span>
                      <input type="number" value={form.price} min="0" step="0.01"
                        onChange={e => { setForm(f => ({ ...f, price: e.target.value })); setErrors(er => ({ ...er, price: '' })); }}
                        placeholder="0.00"
                        className={`w-full pl-7 pr-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:border-brand-green bg-white transition-colors ${errors.price ? 'border-red-400' : 'border-gray-200'}`}
                      />
                    </div>
                    {errors.price && <p className="text-xs text-red-500 mt-1">{errors.price}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Compare-at price</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-600">$</span>
                      <input type="number" value={form.originalPrice} min="0" step="0.01"
                        onChange={e => setForm(f => ({ ...f, originalPrice: e.target.value }))}
                        placeholder="0.00"
                        className="w-full pl-7 pr-3 py-2.5 border-2 border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand-black bg-white transition-colors"
                      />
                    </div>
                    <p className="text-xs text-gray-600 mt-1">Shows a strikethrough original price</p>
                  </div>
                </div>
              </div>

              {/* Shipping */}
              <div className="pg-card p-5">
                <h3 className="pg-h3 mb-4">Shipping</h3>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Delivery option</label>
                  <select value={form.deliveryBadge} onChange={e => setForm(f => ({ ...f, deliveryBadge: e.target.value }))}
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand-black bg-white">
                    {['Same-Day Delivery', 'Free Delivery', 'Home Delivery', 'Standard Delivery'].map(d => <option key={d}>{d}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {/* ── Right sidebar ── */}
            <div className="space-y-4">

              {/* Status */}
              <div className="pg-card p-4">
                <h3 className="pg-h3 mb-3">Status</h3>
                <div>
                  <div
                    className="flex items-center gap-2 cursor-pointer"
                    onClick={() => setForm(f => ({ ...f, inStock: !f.inStock }))}
                  >
                    <div className="w-10 h-5 rounded-full transition-colors relative shrink-0" style={{ background: form.inStock ? 'var(--color-brand-green)' : 'var(--color-gray-300)' }}>
                      <div className="w-4 h-4 rounded-full bg-white absolute top-0.5 shadow-sm transition-all duration-200" style={{ left: form.inStock ? '22px' : '2px' }} />
                    </div>
                    <span className="text-sm font-medium" style={{ color: form.inStock ? '#fff' : 'var(--color-gray-600)' }}>
                      {form.inStock ? 'Active' : 'Draft'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 mt-1.5 ml-12">
                    {form.inStock ? 'Visible to customers' : 'Hidden from store'}
                  </p>
                </div>
              </div>

              {/* Organization */}
              <div className="pg-card p-4 space-y-3">
                <h3 className="pg-h3">Organization</h3>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Category<span className="text-red-500 ml-0.5">*</span></label>
                  <select value={form.category}
                    onChange={e => { setForm(f => ({ ...f, category: e.target.value })); setErrors(er => ({ ...er, category: '' })); }}
                    className={`w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:border-brand-green bg-white ${errors.category ? 'border-red-400' : 'border-gray-200'}`}>
                    <option value="">Select category…</option>
                    {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                  </select>
                  {errors.category && <p className="text-xs text-red-500 mt-1">{errors.category}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Tags</label>
                  <input type="text" value={form.tags}
                    onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
                    placeholder="wireless, electronics…"
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand-black bg-white transition-colors"
                  />
                  <p className="text-xs text-gray-600 mt-1">Comma-separated</p>
                </div>
              </div>

              {/* Product badges */}
              <div className="pg-card p-4">
                <h3 className="pg-h3 mb-1">Badges</h3>
                <p className="text-xs text-gray-600">Added automatically. New products show "New" for 30 days, an original price above the price shows the discount, and reviews earn Trending, Best seller and Top rated.</p>
              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Order Update Modal ───────────────────────────────────────────────────────
function OrderUpdateModal({ order, currentStatus, onUpdate, onClose }: {
  order: Order; currentStatus: string; onUpdate: (id: string, status: string) => void; onClose: () => void;
}) {
  const [status, setStatus] = useState(currentStatus);
  const [saving, setSaving] = useState(false);

  const STEPS = [
    { value: 'awaiting_payment', label: 'Awaiting Payment', sub: 'Buyer has not paid yet' },
    { value: 'payment_confirmed', label: 'Payment Confirmed', sub: 'Funds received in escrow — prepare order' },
    { value: 'funds_held', label: 'Pack & Ship', sub: 'Order is packed, ready for dispatch' },
    { value: 'in_transit', label: 'In Transit / Dispatched', sub: 'Shipped via DHL or InDrive' },
    { value: 'delivery_confirmed', label: 'Delivered', sub: 'Buyer confirmed receipt' },
    { value: 'released', label: 'Paid Out', sub: 'Funds released to your EcoCash' },
  ];

  const save = async () => {
    setSaving(true);
    await new Promise(r => setTimeout(r, 800));
    onUpdate(order.orderId, status);
    const stepLabel = STEPS.find(s => s.value === status)?.label ?? status;
    toast.success(`Order #${order.orderId} → ${stepLabel}`);
    setSaving(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)' }}>
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <div>
            <h3 className="pg-h3">Update Order Status</h3>
            <p className="text-xs text-gray-600 mt-0.5">#{order.orderId}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 cursor-pointer border-none bg-transparent"><X className="w-4 h-4 text-gray-500" /></button>
        </div>

        {/* Product row */}
        <div className="mx-5 mt-4 flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
          <img src={order.productImage} alt={order.productName} className="w-10 h-10 rounded-lg object-cover shrink-0" />
          <div className="min-w-0">
            <p className="text-sm text-gray-900 truncate" style={{ fontWeight: 600 }}>{order.productName}</p>
            <p className="text-xs text-gray-600">Qty {order.quantity} · {order.deliveryMethod}</p>
          </div>
          <StatusBadge status={currentStatus} />
        </div>

        {/* Status selection */}
        <div className="px-5 py-4 space-y-2">
          {STEPS.map((step) => {
            const isSelected = status === step.value;
            const isCurrent = currentStatus === step.value;
            const isPast = STATUS_FLOW.indexOf(step.value) < STATUS_FLOW.indexOf(currentStatus);
            return (
              <button key={step.value} onClick={() => setStatus(step.value)}
                className="w-full flex items-center gap-3 p-3 rounded-xl transition-all text-left cursor-pointer border"
                style={{
                  borderColor: isSelected ? 'var(--color-brand-green)' : 'var(--color-gray-200)',
                  background: isSelected ? '#f0faf4' : isPast ? '#fafafa' : '#fff',
                }}>
                <div className="w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all"
                  style={{ borderColor: isSelected ? 'var(--color-brand-green)' : isPast ? 'var(--color-brand-green)' : 'var(--color-gray-300)', background: isPast ? 'var(--color-brand-green)' : 'transparent' }}>
                  {isPast ? <Check className="w-3 h-3 text-white" />
                    : isSelected ? <div className="w-2 h-2 rounded-full bg-brand-green" /> : null}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm" style={{ fontWeight: isSelected || isCurrent ? 700 : 500, color: isPast ? 'var(--color-gray-500)' : 'var(--color-brand-black)' }}>
                    {step.label}
                  </p>
                  <p className="text-xs text-gray-600">{step.sub}</p>
                </div>
                {isCurrent && !isSelected && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-600" style={{ fontWeight: 700 }}>Current</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="px-5 pb-5 flex gap-2">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-600 text-sm cursor-pointer bg-white" style={{ fontWeight: 600 }}>Cancel</button>
          <button onClick={save} disabled={saving || status === currentStatus}
            className="pg-btn flex-1">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {saving ? 'Updating…' : 'Save status'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Withdrawal Modal ──────────────────────────────────────────────────────────
function WithdrawalModal({ balance, onClose, formatPrice }: { balance: number; onClose: () => void; formatPrice: (n: number) => string }) {
  const [amount, setAmount] = useState('');
  const [step, setStep] = useState<'form' | 'confirm' | 'done'>('form');
  const [loading, setLoading] = useState(false);

  const confirm = async () => {
    setLoading(true);
    await new Promise(r => setTimeout(r, 1500));
    setLoading(false); setStep('done');
    toast.success('Withdrawal sent!', { description: `${formatPrice(+amount)} sent to your EcoCash.` });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)' }}>
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h3 className="pg-h3">Withdraw to EcoCash</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 cursor-pointer border-none bg-transparent"><X className="w-4 h-4 text-gray-500" /></button>
        </div>
        <div className="px-5 py-5">
          {step === 'done' ? (
            <div className="text-center py-4">
              <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-7 h-7 text-brand-green" />
              </div>
              <h3 className="pg-h3 mb-1">Withdrawal sent!</h3>
              <p className="text-sm text-gray-600 mb-4">Funds arrive in your EcoCash within 2 minutes.</p>
              <button onClick={onClose} className="pg-btn pg-btn-sm">Done</button>
            </div>
          ) : step === 'confirm' ? (
            <div className="space-y-4">
              <div className="bg-green-50 border border-green-200 rounded-xl p-4 space-y-2">
                {[['Amount', formatPrice(+amount), 'var(--color-brand-green)'], ['To', '+263 77x xxx xxx', 'var(--color-brand-black)'], ['Via', 'EcoCash Mobile Money', 'var(--color-brand-black)'], ['Arrives', 'Within 2 minutes', 'var(--color-brand-black)']].map(([k, v, c]) => (
                  <div key={k} className="flex justify-between text-xs">
                    <span className="text-gray-600">{k}</span>
                    <span style={{ fontWeight: 600, color: c }}>{v}</span>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <button onClick={() => setStep('form')} className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-600 text-sm cursor-pointer" style={{ fontWeight: 600 }}>Back</button>
                <button onClick={confirm} disabled={loading}
                  className="pg-btn flex-1">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}{loading ? 'Sending…' : 'Confirm'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-xl p-4 text-center">
                <p className="text-xs text-gray-600 mb-1">Available balance</p>
                <p style={{ fontSize: 'var(--text-number)', fontWeight: 900, color: 'var(--color-brand-green)' }}>{formatPrice(balance)}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-600 mb-1.5" style={{ fontWeight: 600 }}>Amount to withdraw (USD)</label>
                <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" max={balance}
                  className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand-black bg-white" />
                <div className="flex gap-2 mt-2">
                  {[25, 50, 100].map(v => (
                    <button key={v} onClick={() => setAmount(String(Math.min(v, balance)))}
                      className="flex-1 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs border-none cursor-pointer transition-colors" style={{ fontWeight: 600 }}>
                      ${v}
                    </button>
                  ))}
                  <button onClick={() => setAmount(String(balance))} className="flex-1 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs border-none cursor-pointer transition-colors" style={{ fontWeight: 600 }}>All</button>
                </div>
              </div>
              <button onClick={() => { if (!amount || +amount <= 0 || +amount > balance) { toast.error('Enter a valid amount'); return; } setStep('confirm'); }}
                className="pg-btn w-full">
                Continue
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Custom recharts tooltip ──────────────────────────────────────────────────
function ChartTooltip({ active, payload, label, prefix = '$' }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-xl px-3 py-2.5 shadow-lg">
      <p className="text-xs text-gray-600 mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} className="text-sm" style={{ fontWeight: 700, color: p.color }}>
          {prefix}{typeof p.value === 'number' ? p.value.toLocaleString() : p.value}
        </p>
      ))}
    </div>
  );
}

// ─── Main SellerDashboard ─────────────────────────────────────────────────────
export function SellerDashboard() {
  const categories = useCategories();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    user, formatPrice, currency, toggleCurrency, sellerDbId,
    sellerProducts, addSellerProduct, updateSellerProduct, toggleProductStock, removeSellerProduct,
    notifications, unreadCount, markAllRead, markNotificationRead, addNotification,
    onboardingStatus, updateProfile, sellerApplication,
  } = useStore();

  const VALID_TABS: Tab[] = ['overview', 'products', 'orders', 'payments', 'analytics', 'profile', 'notifications', 'quotations'];
  const initialTab: Tab = VALID_TABS.includes(searchParams.get('tab') as Tab) ? (searchParams.get('tab') as Tab) : 'overview';
  const [tab, setTab] = useState<Tab>(initialTab);

  // React to ?tab= changes even when this page is already mounted (e.g.
  // clicking a notification in the header bell while already on this page).
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && VALID_TABS.includes(tabParam as Tab)) setTab(tabParam as Tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()]);

  const [sellerOrders, setSellerOrders] = useState<SellerOrderItem[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [sellerQuotations, setSellerQuotations] = useState<QuotationRequest[]>([]);
  const [quotationsLoading, setQuotationsLoading] = useState(true);
  const [notifFilter, setNotifFilter] = useState<'all' | 'order' | 'system' | 'promo' | 'quotation' | 'unread'>('all');
  const [quotationFilter, setQuotationFilter] = useState<'all' | 'pending' | 'replied' | 'accepted' | 'declined'>('all');

  // Settings tab state
  const [settingsName, setSettingsName] = useState('');
  const [settingsEcocash, setSettingsEcocash] = useState('');
  const [settingsWhatsapp, setSettingsWhatsapp] = useState('');
  const [whatsappCode, setWhatsappCode] = useState('+263');
  const [ecocashCode, setEcocashCode] = useState('+263');
  const [settingsLocation, setSettingsLocation] = useState('');
  const [settingsDescription, setSettingsDescription] = useState('');
  const [settingsCategory, setSettingsCategory] = useState<string[]>([]);
  const [catDropOpen, setCatDropOpen] = useState(false);
  const [settingsWebsite, setSettingsWebsite] = useState('');
  const [settingsLogo, setSettingsLogo] = useState('');
  const [settingsBanner, setSettingsBanner] = useState('');
  const [settingsAddress, setSettingsAddress] = useState('');
  const [settingsBankName, setSettingsBankName] = useState('');
  const [settingsBankAccount, setSettingsBankAccount] = useState('');
  const [settingsSaving, setSettingsSaving] = useState(false);
  // What the shop still needs, from what is saved rather than what is being typed. Null until loaded.
  const [todo, setTodo] = useState<string[] | null>(null);
  const missing = (v: { payout: string; description: string; address: string; logo: string }) => [
    !v.payout && 'Where to send your money',
    !v.description && 'A description of your shop',
    !v.address && 'Your address',
    !v.logo && 'A logo',
  ].filter((x): x is string => !!x);

  // Load seller profile for settings
  useEffect(() => {
    if (!isSupabaseConfigured && sellerApplication) {
      // Local preview: show what was just typed at sign-up
      const [code, number] = splitPhone(sellerApplication.whatsapp);
      setSettingsName(sellerApplication.businessName);
      setWhatsappCode(code);
      setSettingsWhatsapp(number);
      setSettingsLocation(sellerApplication.city);
      setSettingsCategory([sellerApplication.category]);
      setTodo(missing({ payout: '', description: '', address: '', logo: '' }));
      return;
    }
    if (!sellerDbId) return;
    Promise.all([fetchSellerById(sellerDbId), fetchSellerPrivate(sellerDbId)]).then(([seller, payout]) => {
      if (!seller) return;
      if (payout) {
        const [code, number] = splitPhone(payout.payoutPhone);
        setEcocashCode(code);
        setSettingsEcocash(number);
        setSettingsBankName(payout.bankName);
        setSettingsBankAccount(payout.bankAccount);
        setSettingsAddress(payout.address);
        setTodo(missing({ payout: payout.payoutPhone, description: seller.description, address: payout.address, logo: seller.logo }));
      }
      setSettingsName(seller.name ?? '');
      const wa = seller.whatsapp ?? '';
      const waMatch = wa.match(/^(\+\d{1,4})\s*(.*)/);
      if (waMatch) { setWhatsappCode(waMatch[1]); setSettingsWhatsapp(waMatch[2]); }
      else setSettingsWhatsapp(wa);
      setSettingsLocation(seller.location ?? '');
      setSettingsDescription(seller.description ?? '');
      setSettingsCategory(seller.category ? seller.category.split(',').map((s: string) => s.trim()).filter(Boolean) : []);
      setSettingsLogo(seller.logo ?? '');
      setSettingsBanner(seller.banner ?? '');
    });
  }, [sellerDbId]);

  const saveSettings = async () => {
    if (!sellerDbId) return;
    setSettingsSaving(true);
    const payout = joinPhone(ecocashCode, settingsEcocash);
    const saved = await updateSeller(sellerDbId, {
      name: settingsName,
      whatsapp: settingsWhatsapp ? `${whatsappCode} ${settingsWhatsapp}` : '',
      location: settingsLocation,
      description: settingsDescription,
      category: settingsCategory.join(', '),
      logo: settingsLogo,
      banner: settingsBanner,
    });
    // Left alone if they never loaded, so a failed load can't wipe them
    const savedPrivate = !!saved && !!todo && await saveSellerPrivate(sellerDbId, {
      payoutPhone: payout, bankName: settingsBankName.trim(), bankAccount: settingsBankAccount.trim(), address: settingsAddress.trim(),
    });
    setSettingsSaving(false);
    if (!saved) { toast.error("Your changes weren't saved", { description: 'Check your connection and try again.' }); return; }
    if (!savedPrivate) { toast.error("Your address and payment details weren't saved", { description: 'The rest was. Reload the page and try again.' }); return; }
    setTodo(missing({ payout, description: settingsDescription.trim(), address: settingsAddress.trim(), logo: settingsLogo }));
    // Keep header avatar in sync with the store logo
    if (settingsLogo) updateProfile({ avatar: settingsLogo });
    toast.success('Profile saved!');
  };

  // Load seller orders from DB
  useEffect(() => {
    if (!sellerDbId) { setOrdersLoading(false); return; }
    setOrdersLoading(true);
    fetchSellerOrders(sellerDbId)
      .then(orders => { setSellerOrders(orders); setOrdersLoading(false); })
      .catch(() => setOrdersLoading(false));
  }, [sellerDbId]);

  // Load quotation requests for this seller's products
  useEffect(() => {
    if (!sellerDbId) { setQuotationsLoading(false); return; }
    setQuotationsLoading(true);
    quotationsDb.fetchSellerQuotations(sellerDbId)
      .then(qs => { setSellerQuotations(qs); setQuotationsLoading(false); })
      .catch(() => setQuotationsLoading(false));
  }, [sellerDbId]);

  const refreshQuotations = () => {
    if (!sellerDbId) return;
    quotationsDb.fetchSellerQuotations(sellerDbId).then(setSellerQuotations);
  };

  const respondToQuotation = async (id: string, status: QuotationRequest['status']) => {
    setSellerQuotations(prev => prev.map(q => (q.id === id ? { ...q, status } : q)));
    await quotationsDb.updateQuotationStatus(id, status);
    notify('/api/notify-email', { event: 'quote_answered', id });
  };

  // Show a bottom toast once when seller lands on dashboard with pending status
  useEffect(() => {
    if (onboardingStatus === 'pending') {
      toast('⏳ Application under review', {
        description: 'Our team usually reviews within 1–2 business days. You\'ll be notified here when approved.',
        duration: 6000,
        position: 'bottom-center',
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [showWithdrawal, setShowWithdrawal] = useState(false);
  const [updatingOrder, setUpdatingOrder] = useState<Order | null>(null);
  const [fulfillmentOrder, setFulfillmentOrder] = useState<TrackOrderData | null>(null);
  const [showMobileSidebar, setShowMobileSidebar] = useState(false);
  const sellerPending = onboardingStatus === 'pending';
  const sellerRejected = onboardingStatus === 'rejected';
  const sellerApproved = onboardingStatus === 'approved';

  // Persistent order status overrides (Pending → Processing → Delivered flow)
  const [orderStatuses, setOrderStatuses] = useState<Record<string, string>>({});
  const getStatus = (id: string, def: string) => orderStatuses[id] ?? def;
  const updateOrderStatus = (orderId: string, status: string) => {
    setOrderStatuses(prev => ({ ...prev, [orderId]: status }));
    const label = ESCROW_META[status]?.label ?? status;
    addNotification({ type: 'order', title: 'Order Updated', body: `Order #${orderId} moved to "${label}"` });
    ordersDb.updateOrderStatus(orderId, { escrow_status: status as SellerOrderItem['escrowStatus'] });
  };

  const openFulfillment = (order: Order) => {
    setFulfillmentOrder({
      id: order.orderId,
      productName: order.productName,
      productImage: order.productImage,
      sellerName: user?.name ?? '',
      total: order.price * order.quantity,
      escrowStatus: getStatus(order.orderId, order.escrowStatus) as EscrowStatus,
      deliveryMethod: order.deliveryMethod,
      trackingNumber: order.trackingNumber,
      deliveryPartner: order.deliveryPartner,
      date: order.date,
      address: order.address,
      buyerName: order.buyerName,
      buyerPhone: order.buyerPhone,
    });
  };

  // Product search & view
  const [productSearch, setProductSearch] = useState('');
  const [productView, setProductView] = useState<'list' | 'grid'>('list');
  const [productFilter, setProductFilter] = useState<'all' | 'inStock' | 'outOfStock'>('all');
  const [orderFilter, setOrderFilter] = useState('all');

  const allOrders = sellerOrders;
  const totalSales = allOrders.reduce((s, o) => s + o.price * o.quantity, 0);
  // Average across the seller's reviewed products; null until someone leaves a review.
  const reviewTotal = sellerProducts.reduce((n, p) => n + p.reviewCount, 0);
  const storeRating = reviewTotal > 0
    ? (sellerProducts.reduce((n, p) => n + p.rating * p.reviewCount, 0) / reviewTotal).toFixed(1)
    : null;
  const platformFee = totalSales * 0.02;
  const netEarnings = totalSales - platformFee;
  // Available balance is only funds actually released (escrow cleared) —
  // netEarnings above includes orders still held in escrow.
  const releasedOrders = allOrders.filter(o => getStatus(o.orderId, o.escrowStatus) === 'released');
  const releasedNet = releasedOrders.reduce((s, o) => s + o.price * o.quantity * 0.98, 0);
  const pendingPayoutNet = netEarnings - releasedNet;

  // ── Real chart data computed from orders ────────────────────────────────
  const REVENUE_DATA = useMemo(() => {
    const months: Record<string, { month: string; revenue: number; orders: number }> = {};
    allOrders.forEach(o => {
      const d = new Date(o.date);
      const key = isNaN(d.getTime())
        ? o.date.slice(0, 7)
        : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = isNaN(d.getTime())
        ? o.date.slice(0, 7)
        : d.toLocaleString('en', { month: 'short' });
      if (!months[key]) months[key] = { month: label, revenue: 0, orders: 0 };
      months[key].revenue += o.price * o.quantity;
      months[key].orders += 1;
    });
    const sorted = Object.entries(months).sort(([a], [b]) => a.localeCompare(b));
    return sorted.length > 0
      ? sorted.map(([, v]) => v)
      : [{ month: 'No data', revenue: 0, orders: 0 }];
  }, [allOrders]);

  const WEEKLY_SALES_DATA = useMemo(() => {
    const days: { key: string; label: string; sales: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push({ key: d.toISOString().slice(0, 10), label: d.toLocaleString('en', { weekday: 'short' }), sales: 0 });
    }
    allOrders.forEach(o => {
      const d = new Date(o.date);
      if (isNaN(d.getTime())) return;
      const key = d.toISOString().slice(0, 10);
      const day = days.find(x => x.key === key);
      if (day) day.sales += 1;
    });
    return days;
  }, [allOrders]);

  const filteredProducts = sellerProducts
    .filter(p => productFilter === 'all' || (productFilter === 'inStock' ? p.inStock : !p.inStock))
    .filter(p =>
      !productSearch || p.name.toLowerCase().includes(productSearch.toLowerCase()) || p.category.toLowerCase().includes(productSearch.toLowerCase())
    );

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return allOrders;
    return allOrders.filter(o => getStatus(o.orderId, o.escrowStatus) === orderFilter);
  }, [orderFilter, allOrders, orderStatuses]);

  // Sidebar badge counts
  const needsActionCount = allOrders.filter(o => {
    const s = getStatus(o.orderId, o.escrowStatus);
    return s === 'payment_confirmed' || s === 'funds_held';
  }).length;
  const paymentsBadge = allOrders.filter(o => getStatus(o.orderId, o.escrowStatus) === 'delivery_confirmed').length;

  const inStockCount = sellerProducts.filter(p => p.inStock).length;
  const outOfStockCount = sellerProducts.filter(p => !p.inStock).length;

  // Quick action helpers
  const quickAction = (order: Order) => {
    const s = getStatus(order.orderId, order.escrowStatus);
    const next = STATUS_FLOW[STATUS_FLOW.indexOf(s) + 1];
    if (!next || s === 'released' || s === 'awaiting_payment') return null;
    const LABELS: Record<string, string> = {
      payment_confirmed: 'Accept Order',
      funds_held: 'Mark Dispatched',
      delivery_confirmed: 'Release Funds',
    };
    return { label: LABELS[s], next };
  };

  const pendingQuotationsCount = sellerQuotations.filter(q => q.status === 'pending').length;

  const NAV: { id: Tab; icon: React.ElementType; label: string; badge?: number; badgeColor?: string }[] = [
    { id: 'overview',  icon: LayoutDashboard, label: 'Overview' },
    { id: 'products',  icon: Package,         label: 'Products', badge: outOfStockCount > 0 ? outOfStockCount : undefined, badgeColor: 'var(--color-brand-black)' },
    { id: 'orders',    icon: ShoppingBag,     label: 'Orders',   badge: needsActionCount > 0 ? needsActionCount : undefined, badgeColor: 'var(--color-brand-red)' },
    { id: 'quotations', icon: MessageCircle,  label: 'Quotations', badge: pendingQuotationsCount > 0 ? pendingQuotationsCount : undefined, badgeColor: 'var(--color-brand-green-dark)' },
    { id: 'payments',  icon: Wallet,          label: 'Payments', badge: paymentsBadge > 0 ? paymentsBadge : undefined, badgeColor: 'var(--color-brand-green)' },
    { id: 'analytics',     icon: TrendingUp,      label: 'Analytics' },
    { id: 'notifications', icon: Bell,            label: 'Notifications', badge: unreadCount > 0 ? unreadCount : undefined, badgeColor: 'var(--color-brand-red)' },
  ];

  const TAB_LABELS: Record<Tab, string> = {
    overview: 'Overview', products: 'Products', orders: 'Orders', quotations: 'Quotations',
    payments: 'Payments', analytics: 'Analytics', profile: 'Profile', notifications: 'Notifications',
  };

  // Matches the admin dashboard's filter-pill styling exactly, for visual
  // consistency between the two dashboards' tab content.
  const filterTabCls = (active: boolean) =>
    `px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
      active ? 'bg-brand-black text-white' : 'text-gray-600 hover:text-brand-black'
    }`;

  return (
    <div className="flex min-h-screen bg-white overflow-x-hidden">

      {showWithdrawal && <WithdrawalModal balance={netEarnings} onClose={() => setShowWithdrawal(false)} formatPrice={formatPrice} />}
      {fulfillmentOrder && (
        <SellerFulfillmentModal
          order={fulfillmentOrder}
          onClose={() => setFulfillmentOrder(null)}
          onUpdateStatus={(status) => {
            updateOrderStatus(fulfillmentOrder.id, status);
            setFulfillmentOrder(prev => prev ? { ...prev, escrowStatus: status } : null);
          }}
        />
      )}
      {updatingOrder && (
        <OrderUpdateModal
          order={updatingOrder}
          currentStatus={getStatus(updatingOrder.id, updatingOrder.escrowStatus)}
          onUpdate={updateOrderStatus}
          onClose={() => setUpdatingOrder(null)}
        />
      )}

      {/* ─────────────── Sidebar ─────────────────────────────────────────────── */}
      {/* Mobile overlay */}
      {showMobileSidebar && (
        <div className="fixed inset-0 z-20 bg-black/50 md:hidden" onClick={() => setShowMobileSidebar(false)} />
      )}
      <style>{`
        @media (min-width: 768px) { .seller-sidebar { transform: translateX(0) !important; } }
      `}</style>
      <aside
        className="seller-sidebar fixed left-0 flex flex-col z-30 border-r border-gray-200 transition-transform duration-300 bg-white"
        style={{
          top: SELLER_HEADER_H,
          height: `calc(100vh - ${SELLER_HEADER_H}px)`,
          width: 256,
          transform: showMobileSidebar ? 'translateX(0)' : 'translateX(-100%)',
        }}
      >
        {/* Close button for mobile */}
        <button
          onClick={() => setShowMobileSidebar(false)}
          className="md:hidden absolute top-4 right-3 p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 border-none bg-transparent cursor-pointer"
          aria-label="Close sidebar"
        >
          <X style={{ width: 16, height: 16 }} />
        </button>

        {/* Seller profile */}
        <div className="px-5 py-5 border-b border-gray-200">
          <p className="text-gray-900 truncate" style={{ fontSize: 'var(--text-sm)', fontWeight: 800 }}>{user?.name ?? 'My Store'}</p>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-brand-green)', fontWeight: 600 }} className="mt-0.5">Seller</p>
        </div>

        {/* Nav items */}
        <nav className="flex-1 px-3 py-4 flex flex-col gap-0.5 overflow-y-auto">
          {NAV.map(({ id, icon: Icon, label, badge, badgeColor }) => {
            const active = tab === id;
            return (
              <button key={id} onClick={() => { setTab(id); setShowMobileSidebar(false); }}
                className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all w-full text-left cursor-pointer border-none text-sm"
                style={{
                  background: active ? 'var(--color-brand-black)' : 'transparent',
                  color: active ? '#fff' : 'var(--color-gray-600)',
                  fontWeight: active ? 700 : 500,
                }}>
                <Icon style={{ width: 16, height: 16 }} className="shrink-0" />
                {label}
                {badge != null && (
                  <span className="ml-auto px-2 py-0.5 rounded-full text-white min-w-[20px] text-center"
                    style={{ background: badgeColor, fontSize: 'var(--text-xs)', fontWeight: 700 }}>
                    {badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="mt-2 pt-2 border-t border-gray-200">
            <button onClick={() => setTab('profile')}
              className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all w-full text-left cursor-pointer border-none text-sm"
              style={{
                background: tab === 'profile' ? 'var(--color-brand-black)' : 'transparent',
                color: tab === 'profile' ? '#fff' : 'var(--color-gray-600)',
                fontWeight: tab === 'profile' ? 700 : 500,
              }}>
              <UserCircle style={{ width: 16, height: 16 }} className="shrink-0" />
              Profile
            </button>
            <button onClick={() => navigate(sellerDbId ? `/store/${sellerDbId}` : '/shop')}
              className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all w-full text-left cursor-pointer border-none text-sm"
              style={{ color: 'var(--color-gray-400)', fontWeight: 500 }}>
              <ExternalLink style={{ width: 16, height: 16 }} className="shrink-0" />
              Visit storefront
            </button>
          </div>
        </nav>

        {/* Currency toggle */}
        <div className="px-4 py-4 border-t border-gray-200">
          <button onClick={toggleCurrency}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer border-none transition-all"
            style={{ background: 'var(--color-gray-50)', border: '1px solid var(--color-gray-200)' }}>
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-gray-400)', fontWeight: 500 }}>Currency</span>
            <span className="flex items-center gap-1.5" style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: 'var(--color-brand-green)' }}>
              {currency} <RefreshCw className="w-3 h-3" />
            </span>
          </button>
        </div>
      </aside>

      {/* ─────────────── Main Content ─────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 bg-white md:ml-64 ml-0">

        {/* Mobile sidebar toggle — the only thing that lived in the removed header with no other access point */}
        <div className="md:hidden px-4 py-3 border-b border-gray-200">
          <button
            onClick={() => setShowMobileSidebar(true)}
            className="p-2 rounded-lg text-gray-600 hover:bg-gray-50 border border-gray-200 bg-white cursor-pointer"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>

        {/* ─ Tab content ─ */}
        <main className="flex-1 px-4 md:px-8 py-6 md:py-8 min-w-0">
          {sellerPending && (
            <div className="mb-5 rounded-2xl border border-[#FDE68A] bg-[#FEF9C3] p-4 text-sm text-[#92400E] flex items-start gap-3">
              <span className="text-h4 leading-none">⏳</span>
              <div>
                <p className="font-semibold">Seller application under review</p>
                <p className="mt-1 text-sm text-[#78350F]">Your store is not live yet. You can manage your profile, but product listings will only be available after approval.</p>
              </div>
            </div>
          )}

          {sellerRejected && (
            <div role="status" className="mb-5 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B] flex items-start gap-3">
              <XCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold">Your seller application wasn't approved</p>
                <p className="mt-1 text-[#7F1D1D]">
                  {sellerApplication?.reviewNotes
                    ? <>Our team said: <q>{sellerApplication.reviewNotes}</q></>
                    : 'Our team couldn’t approve your shop this time.'}
                  {' '}Your shop isn't live, and you can't list products. You can still shop on Msika as usual.
                </p>
                <button type="button" onClick={() => navigate('/contact')} className="mt-3 font-semibold underline underline-offset-2">Talk to us about applying again</button>
              </div>
            </div>
          )}

          {!sellerRejected && !!todo?.length && (tab === 'overview' || tab === 'profile') && (
            <div className="pg-card mb-6 p-6">
              <h2 className="pg-h3">Finish setting up your shop</h2>
              <p className="text-sm text-gray-600 mt-1 mb-4">Shops with these filled in are easier for buyers to trust.</p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-gray-900">
                {todo.map(t => <li key={t} className="flex items-center gap-3"><span className="w-5 h-5 shrink-0 rounded-full border-2 border-gray-300" aria-hidden="true" />{t}</li>)}
              </ul>
              {tab === 'overview' && <button onClick={() => setTab('profile')} className="pg-btn pg-btn-sm mt-5">Add these now</button>}
            </div>
          )}

          {/* ══════════════════════════════════════════════════
              OVERVIEW
          ══════════════════════════════════════════════════ */}
          {tab === 'overview' && (
            <div className="flex flex-col gap-6">
              <h2 className="pg-h2">{TAB_LABELS.overview}</h2>

              {/* KPI cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Revenue', value: formatPrice(totalSales) },
                  { label: 'Net Earnings', value: formatPrice(netEarnings) },
                  { label: 'Active Orders', value: String(needsActionCount) },
                  { label: 'Products Listed', value: String(sellerProducts.length) },
                ].map(stat => {
                  return (
                    <div key={stat.label} className="pg-card p-5 min-w-0">
                      <p className="pg-num">{stat.value}</p>
                      <p className="text-gray-600 mt-0.5" style={{ fontSize: 'var(--text-xs)' }}>{stat.label}</p>
                    </div>
                  );
                })}
              </div>

              {/* Revenue sparkline + quick actions */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-full">
                {/* Sparkline */}
                <div className="pg-card md:col-span-2 p-6 min-w-0">
                  <div className="flex items-center justify-between mb-5">
                    <div>
                      <h3 className="pg-h3">Revenue Trend</h3>
                      <p className="text-gray-600 text-xs mt-0.5">Last 6 months</p>
                    </div>
                    <button onClick={() => setTab('analytics')} className="flex items-center gap-1 text-brand-green bg-transparent border-none cursor-pointer p-0" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>
                      Full report <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <ResponsiveContainer width="100%" height={160}>
                    <AreaChart data={REVENUE_DATA} margin={{ top: 0, right: 0, bottom: 0, left: -30 }}>
                      <defs>
                        <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--color-brand-green)" stopOpacity={0.15} />
                          <stop offset="95%" stopColor="var(--color-brand-green)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-gray-100)" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 13, fill: 'var(--color-gray-400)' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 13, fill: 'var(--color-gray-400)' }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTooltip />} />
                      <Area type="monotone" dataKey="revenue" stroke="var(--color-brand-green)" strokeWidth={2.5} fill="url(#revGrad)" dot={{ fill: 'var(--color-brand-green)', r: 3, strokeWidth: 0 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                {/* Quick actions */}
                <div className="pg-card p-5 flex flex-col gap-3">
                  <h3 className="pg-h3">Quick Actions</h3>
                  {[
                    { label: sellerApproved ? 'Add Product' : sellerRejected ? 'Not approved' : 'Awaiting approval', icon: Plus, action: () => {
                      if (!sellerApproved) {
                        toast.error(sellerRejected ? "Your seller application wasn't approved, so you can't add products." : 'You can only add products after your seller application is approved.');
                      } else {
                        navigate('/seller/products/new');
                      }
                    } },
                    { label: 'Withdraw Funds', icon: Zap, action: () => setShowWithdrawal(true) },
                    { label: 'View Orders', icon: ShoppingBag, action: () => setTab('orders') },
                    { label: 'Analytics', icon: TrendingUp, action: () => setTab('analytics') },
                  ].map(({ label, icon: Icon, action }) => (
                    <button key={label} onClick={action}
                      className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors text-left cursor-pointer border-none bg-transparent w-full">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-gray-100">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-gray-700 text-sm" style={{ fontWeight: 600 }}>{label}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-gray-300 ml-auto" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Recent orders */}
              <div className="pg-card overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
                  <h3 className="pg-h3">Recent Orders</h3>
                  <button onClick={() => setTab('orders')} className="flex items-center gap-1 text-brand-green bg-transparent border-none cursor-pointer p-0" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>
                    View all <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="divide-y divide-gray-50">
                  {allOrders.map(order => {
                    const status = getStatus(order.orderId, order.escrowStatus);
                    const qa = quickAction(order);
                    return (
                      <div key={order.id} className="px-6 py-4 flex items-center gap-4">
                        <img src={order.productImage || ''} alt={order.productName || ''} className="w-10 h-10 rounded-xl object-cover shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-gray-900 truncate" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>{order.productName || `Order #${order.orderId}`}</p>
                          <p className="text-gray-600" style={{ fontSize: 'var(--text-xs)' }}>#{order.orderId} · {order.date}</p>
                        </div>
                        <StatusBadge status={status} />
                        <span className="text-gray-900 shrink-0" style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>{formatPrice(order.price * order.quantity)}</span>
                        {qa ? (
                          <button onClick={() => { updateOrderStatus(order.orderId, qa.next); toast.success(`Order #${order.orderId} → ${ESCROW_META[qa.next]?.label}`); }}
                            className="pg-btn pg-btn-sm shrink-0">
                            {qa.label}
                          </button>
                        ) : (
                          <button onClick={() => openFulfillment(order)}
                            className="pg-btn pg-btn-sm shrink-0">
                            Track
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════
              PRODUCTS
          ══════════════════════════════════════════════════ */}
          {tab === 'products' && (
            <div className="flex flex-col gap-5">
              <h2 className="pg-h2">{TAB_LABELS.products}</h2>

              {/* Stats strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 min-w-0 max-w-full">
                {[
                  { label: 'Total', value: sellerProducts.length, color: 'var(--color-brand-black)' },
                  { label: 'In Stock', value: inStockCount, color: 'var(--color-brand-green)' },
                  { label: 'Out of Stock', value: outOfStockCount, color: 'var(--color-brand-red)' },
                  { label: 'Active Deals', value: sellerProducts.filter(p => p.isDeal).length, color: 'var(--color-brand-black)' },
                ].map(s => (
                  <div key={s.label} className="pg-card px-5 py-4 flex items-center gap-3 min-w-0">
                    <div className="flex-1">
                      <p className="pg-num" style={{ color: s.color }}>{s.value}</p>
                      <p className="text-gray-600" style={{ fontSize: 'var(--text-xs)' }}>{s.label}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Filter pills + search — matches the admin dashboard's Stores/Users header row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1 overflow-x-auto">
                  {([
                    { id: 'all' as const, label: `All (${sellerProducts.length})` },
                    { id: 'inStock' as const, label: `In Stock (${inStockCount})` },
                    { id: 'outOfStock' as const, label: `Out of Stock (${outOfStockCount})` },
                  ]).map(f => (
                    <button key={f.id} onClick={() => setProductFilter(f.id)} className={`${filterTabCls(productFilter === f.id)} whitespace-nowrap`} style={{ fontWeight: productFilter === f.id ? 700 : 500 }}>
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                  <div className="flex-1 min-w-0 sm:w-64"><SearchField small value={productSearch} onChange={setProductSearch} placeholder="Search products" /></div>
                  <div className="flex rounded-lg border border-gray-200 overflow-hidden shrink-0">
                    {(['list', 'grid'] as const).map(v => (
                      <button key={v} onClick={() => setProductView(v)}
                        className="p-2 transition-colors cursor-pointer border-none"
                        style={{ background: productView === v ? 'var(--color-gray-100)' : '#fff', color: productView === v ? 'var(--color-brand-black)' : 'var(--color-gray-400)' }}>
                        {v === 'list' ? <List className="w-3.5 h-3.5" /> : <LayoutGrid className="w-3.5 h-3.5" />}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => navigate('/seller/products/new')}
                    className="pg-btn pg-btn-sm shrink-0">
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </div>

              {/* Table */}
              <div className="pg-card overflow-hidden">
                {filteredProducts.length === 0 ? (
                  <div className="px-6 py-16 text-center">
                    <Package className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                    <p className="text-gray-600 text-sm mb-3">No products found.</p>
                    <button onClick={() => { setProductSearch(''); navigate('/seller/products/new'); }}
                      className="pg-btn pg-btn-sm">
                      Add Product
                    </button>
                  </div>
                ) : productView === 'grid' ? (
                  <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredProducts.map(p => (
                      <div key={p.id} className="pg-card overflow-hidden hover:shadow-md transition-shadow">
                        <div className="relative" style={{ height: 140 }}>
                          <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                          <div className="absolute top-2 right-2 flex gap-1">
                            {!p.inStock && <span className="px-1.5 py-0.5 rounded-full bg-red-100 text-red-600 text-xs" style={{ fontWeight: 700 }}>Out</span>}
                            {p.isDeal && <span className="px-1.5 py-0.5 rounded-full bg-red-500 text-white text-xs" style={{ fontWeight: 700 }}>Deal</span>}
                          </div>
                        </div>
                        <div className="p-3">
                          <p className="text-gray-900 truncate" style={{ fontSize: 'var(--text-xs)', fontWeight: 700 }}>{p.name}</p>
                          <p className="text-gray-600" style={{ fontSize: 'var(--text-xs)' }}>{p.category}</p>
                          <div className="flex items-center justify-between mt-2">
                            <span style={{ color: 'var(--color-brand-green)', fontWeight: 800, fontSize: 'var(--text-sm)' }}>{formatPrice(p.price)}</span>
                            <div className="flex gap-1">
                              <button onClick={() => navigate(`/seller/products/${p.id}/edit`)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 cursor-pointer border-none bg-transparent"><Edit2 className="w-3.5 h-3.5" /></button>
                              <button onClick={() => { removeSellerProduct(p.id); toast.success('Product removed'); }} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-500 hover:text-red-500 cursor-pointer border-none bg-transparent"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {filteredProducts.map(p => (
                      <div key={p.id} className="px-5 py-3.5 flex items-center gap-4 hover:bg-gray-50/50 transition-colors">
                        <img src={p.image} alt={p.name} className="w-12 h-12 rounded-xl object-cover shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-gray-900 truncate" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>{p.name}</p>
                            {p.isDeal && <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-red-100 text-red-600 text-xs" style={{ fontWeight: 700 }}>Deal</span>}
                            {p.isNew && <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-600 text-xs" style={{ fontWeight: 700 }}>New</span>}
                          </div>
                          <p className="text-gray-600" style={{ fontSize: 'var(--text-xs)' }}>{p.category}</p>
                        </div>
                        <button onClick={() => { toggleProductStock(p.id); toast.success(`${p.name} marked ${p.inStock ? 'out of stock' : 'in stock'}`); }}
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full cursor-pointer border-none transition-colors"
                          style={{ background: p.inStock ? 'color-mix(in srgb, var(--color-brand-green) 8%, transparent)' : 'var(--color-gray-100)', color: p.inStock ? '#fff' : 'var(--color-gray-600)', fontSize: 'var(--text-xs)', fontWeight: 600 }}>
                          <span className={`w-1.5 h-1.5 rounded-full ${p.inStock ? 'bg-brand-green' : 'bg-gray-400'}`} />
                          {p.inStock ? 'In stock' : 'Out of stock'}
                        </button>
                        <span style={{ fontWeight: 800, color: 'var(--color-brand-green)', fontSize: 'var(--text-sm)', minWidth: 72, textAlign: 'right' }}>{formatPrice(p.price)}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button onClick={() => navigate(`/seller/products/${p.id}/edit`)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors cursor-pointer border-none bg-transparent"><Edit2 className="w-4 h-4" /></button>
                          <button onClick={() => { removeSellerProduct(p.id); toast.success('Product removed'); }} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-500 hover:text-red-500 transition-colors cursor-pointer border-none bg-transparent"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════
              ORDERS
          ══════════════════════════════════════════════════ */}
          {tab === 'orders' && (
            <div className="flex flex-col gap-5">
              <h2 className="pg-h2">{TAB_LABELS.orders}</h2>
              {ordersLoading && (
                <div className="flex items-center justify-center py-12 gap-2 text-gray-500">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span style={{ fontSize: 'var(--text-sm)' }}>Loading orders…</span>
                </div>
              )}
              {/* Filter tabs — matches the admin dashboard's Orders tab styling */}
              <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1 overflow-x-auto">
                {[
                  { value: 'all', label: `All (${allOrders.length})` },
                  { value: 'payment_confirmed', label: `Accept (${allOrders.filter(o => getStatus(o.orderId, o.escrowStatus) === 'payment_confirmed').length})` },
                  { value: 'funds_held', label: `Pack & Ship (${allOrders.filter(o => getStatus(o.orderId, o.escrowStatus) === 'funds_held').length})` },
                  { value: 'in_transit', label: `In Transit (${allOrders.filter(o => getStatus(o.orderId, o.escrowStatus) === 'in_transit').length})` },
                  { value: 'delivery_confirmed', label: `Delivered (${allOrders.filter(o => getStatus(o.orderId, o.escrowStatus) === 'delivery_confirmed').length})` },
                  { value: 'released', label: `Paid Out (${allOrders.filter(o => getStatus(o.orderId, o.escrowStatus) === 'released').length})` },
                ].map(f => (
                  <button key={f.value} onClick={() => setOrderFilter(f.value)} className={`${filterTabCls(orderFilter === f.value)} whitespace-nowrap`} style={{ fontWeight: orderFilter === f.value ? 700 : 500 }}>
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Order list */}
              <div className="pg-card overflow-hidden">
                {filteredOrders.length === 0 ? (
                  <div className="py-16 text-center">
                    <ShoppingBag className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                    <p className="text-gray-600 text-sm">No orders in this stage.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {filteredOrders.map(order => {
                      const status = getStatus(order.orderId, order.escrowStatus);
                      const qa = quickAction(order);
                      return (
                        <div key={order.id} className="px-6 py-5">
                          <div className="flex items-start gap-4">
                            <img src={order.productImage} alt={order.productName} className="w-14 h-14 rounded-xl object-cover shrink-0" />

                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-3 flex-wrap">
                                <div>
                                  <p className="text-gray-900" style={{ fontSize: 'var(--text-sm)', fontWeight: 700 }}>{order.productName}</p>
                                  <p className="text-gray-600 mt-0.5" style={{ fontSize: 'var(--text-xs)' }}>
                                    #{order.orderId} &nbsp;·&nbsp; Qty {order.quantity} &nbsp;·&nbsp; {order.deliveryMethod} &nbsp;·&nbsp; {order.date}
                                  </p>
                                  {order.trackingNumber && (
                                    <p className="mt-1 flex items-center gap-1" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-brand-green)', fontWeight: 600 }}>
                                      <Truck className="w-3 h-3" /> {order.trackingNumber}
                                    </p>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <StatusBadge status={status} />
                                  <span className="text-gray-900" style={{ fontWeight: 800, fontSize: 'var(--text-base)' }}>{formatPrice(order.price * order.quantity)}</span>
                                </div>
                              </div>

                              {/* Status progress bar */}
                              <div className="mt-3 flex items-center gap-1">
                                {STATUS_FLOW.map((s, idx) => {
                                  const currentIdx = STATUS_FLOW.indexOf(status);
                                  const filled = idx <= currentIdx;
                                  return (
                                    <React.Fragment key={s}>
                                      <div className="w-2 h-2 rounded-full shrink-0 transition-all" style={{ background: filled ? 'var(--color-brand-green)' : 'var(--color-gray-200)' }} />
                                      {idx < STATUS_FLOW.length - 1 && (
                                        <div className="h-0.5 flex-1 transition-all" style={{ background: idx < currentIdx ? 'var(--color-brand-green)' : 'var(--color-gray-200)' }} />
                                      )}
                                    </React.Fragment>
                                  );
                                })}
                              </div>
                              <div className="flex items-center justify-between mt-1">
                                <span className="text-xs text-gray-600">Awaiting Payment</span>
                                <span className="text-xs text-gray-600">Paid Out</span>
                              </div>
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-2 mt-4 pl-[72px]">
                            {qa && (
                              <button onClick={() => { updateOrderStatus(order.orderId, qa.next); }}
                                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs border-none cursor-pointer transition-colors"
                                style={{ background: 'var(--color-brand-green)', fontWeight: 700 }}>
                                <ArrowRight className="w-3 h-3" /> {qa.label}
                              </button>
                            )}
                            <button onClick={() => openFulfillment(order)}
                              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs border-none cursor-pointer transition-colors"
                              style={{ background: 'color-mix(in srgb, var(--color-brand-green) 8%, transparent)', color: 'var(--color-brand-green)', fontWeight: 700 }}>
                              <Eye className="w-3 h-3" /> Fulfillment
                            </button>
                            <button onClick={() => setUpdatingOrder(order)}
                              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs border-none cursor-pointer transition-colors"
                              style={{ fontWeight: 600 }}>
                              <MoreVertical className="w-3 h-3" /> Update Status
                            </button>
                            {status === 'released' && (
                              <span className="flex items-center gap-1 text-xs text-brand-green" style={{ fontWeight: 600 }}>
                                <CheckCircle2 className="w-3.5 h-3.5" /> Funds paid to your EcoCash
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════
              PAYMENTS
          ══════════════════════════════════════════════════ */}
          {tab === 'payments' && (
            <div className="flex flex-col gap-5">
              <h2 className="pg-h2">{TAB_LABELS.payments}</h2>
              {/* Wallet card */}
              <div className="rounded-[20px] p-7 text-white overflow-hidden relative bg-brand-green-dark">
                <div className="relative z-10">
                  <p className="text-white mb-2" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>Available Balance</p>
                  <p className="pg-h1 mb-2">{formatPrice(releasedNet)}</p>
                  <p className="text-white" style={{ fontSize: 'var(--text-xs)' }}>EcoCash · {joinPhone(ecocashCode, settingsEcocash) || 'add your number in your profile'}</p>
                  <div className="flex gap-3 mt-5">
                    <button onClick={() => setShowWithdrawal(true)}
                      className="pg-btn">
                      <Zap className="w-4 h-4" /> Withdraw to EcoCash
                    </button>
                  </div>
                </div>
              </div>

              {/* Earnings breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 min-w-0 max-w-full">
                {[
                  { label: 'Total earnings', value: formatPrice(netEarnings), sub: 'Lifetime, after platform fee', color: 'var(--color-brand-black)' },
                  { label: 'Pending payout', value: formatPrice(pendingPayoutNet), sub: 'Still held in escrow', color: 'var(--color-brand-black)' },
                  { label: 'Available balance', value: formatPrice(releasedNet), sub: 'Ready to withdraw', color: 'var(--color-brand-green)' },
                ].map(s => (
                  <div key={s.label} className="pg-card p-5">
                    <p className="pg-num" style={{ color: s.color }}>{s.value}</p>
                    <p className="text-gray-900 mt-0.5" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>{s.label}</p>
                    <p className="text-gray-600" style={{ fontSize: 'var(--text-xs)' }}>{s.sub}</p>
                  </div>
                ))}
              </div>

              <p className="text-gray-600" style={{ fontSize: 'var(--text-xs)' }}>
                Payout method: EcoCash {joinPhone(ecocashCode, settingsEcocash)}
              </p>

              {/* Payout history */}
              <div className="pg-card overflow-hidden">
                <div className="grid grid-cols-3 px-6 py-3 bg-gray-50 border-b border-gray-200">
                  {['Date', 'Amount', 'Status'].map(h => (
                    <p key={h} className="text-gray-600" style={{ fontSize: 'var(--text-xs)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</p>
                  ))}
                </div>
                {releasedOrders.length === 0 ? (
                  <p className="px-6 py-8 text-center text-gray-600" style={{ fontSize: 'var(--text-sm)' }}>No payouts yet.</p>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {releasedOrders.map(order => (
                      <div key={order.id} className="grid grid-cols-3 px-6 py-3.5 items-center">
                        <p className="text-gray-600" style={{ fontSize: 'var(--text-xs)' }}>{order.date}</p>
                        <p className="text-gray-900" style={{ fontSize: 'var(--text-sm)', fontWeight: 700 }}>{formatPrice(order.price * order.quantity * 0.98)}</p>
                        <p style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--color-brand-green)' }}>Paid</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════
              ANALYTICS
          ══════════════════════════════════════════════════ */}
          {tab === 'analytics' && (
            <div className="flex flex-col gap-5">
              <h2 className="pg-h2">{TAB_LABELS.analytics}</h2>
              {/* KPI row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 min-w-0 max-w-full">
                {[
                  { label: 'Total sales', value: String(allOrders.length), icon: ShoppingBag, color: 'var(--color-brand-green)', bg: 'color-mix(in srgb, var(--color-brand-green) 8%, transparent)' },
                  { label: 'Orders completed', value: String(allOrders.filter(o => getStatus(o.orderId, o.escrowStatus) === 'released').length), icon: CheckCircle2, color: 'var(--color-brand-green)', bg: 'color-mix(in srgb, var(--color-brand-green) 8%, transparent)' },
                  { label: 'Avg. order value', value: formatPrice(totalSales / Math.max(allOrders.length, 1)), icon: DollarSign, color: '#4f46e5', bg: 'rgba(79,70,229,0.08)' },
                ].map(({ label, value, icon: Icon, color, bg }) => (
                  <div key={label} className="pg-card p-5 min-w-0">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-4" style={{ background: bg }}>
                      <Icon className="w-4 h-4" style={{ color }} />
                    </div>
                    <p className="text-gray-900" style={{ fontWeight: 900, fontSize: 'var(--text-h4)' }}>{value}</p>
                    <p className="text-gray-600" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>{label}</p>
                  </div>
                ))}
              </div>

              {/* Weekly sales chart */}
              <div className="pg-card p-6">
                <h3 className="pg-h3 mb-5">Sales, last 7 days</h3>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={WEEKLY_SALES_DATA} margin={{ top: 5, right: 5, bottom: 0, left: -25 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 13, fill: 'var(--color-gray-400)' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 13, fill: 'var(--color-gray-400)' }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="sales" radius={[6, 6, 0, 0]} fill="var(--color-brand-green)" maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════
              PROFILE
          ══════════════════════════════════════════════════ */}
          {tab === 'profile' && (
            <div className="max-w-3xl flex flex-col gap-6">
              <h2 className="pg-h2">{TAB_LABELS.profile}</h2>

              {/* ── Cover + Avatar card ── */}
              <div className="pg-card overflow-hidden">
                {/* Cover image */}
                <div className="relative h-44 bg-gradient-to-br from-brand-green/20 to-brand-green/5 overflow-hidden group">
                  {settingsBanner ? (
                    <img src={settingsBanner} alt="Cover" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Store className="w-12 h-12 text-brand-green/20" />
                    </div>
                  )}
                  <label className="absolute inset-0 flex items-center justify-center gap-2 bg-black/0 group-hover:bg-black/30 transition-all cursor-pointer">
                    <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={async e => {
                      const file = e.target.files?.[0];
                      if (!file || !sellerDbId) return;
                      const toastId = toast.loading('Uploading cover photo…');
                      const { url, error } = await uploadSellerImage(user!.id, 'banner', file);
                      toast.dismiss(toastId);
                      if (error || !url) { toast.error(error ?? 'Failed to upload cover photo'); return; }
                      setSettingsBanner(url);
                      toast.success('Cover photo ready — click Save Profile to apply');
                    }} />
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1.5 px-3 py-1.5 bg-white/90 rounded-lg text-gray-800 text-xs" style={{ fontWeight: 600 }}>
                      <Camera className="w-3.5 h-3.5" /> Change cover
                    </span>
                  </label>
                </div>

                {/* Avatar row */}
                <div className="px-6 pb-6">
                  <div className="flex items-end justify-between -mt-10 mb-4">
                    <div className="relative group">
                      <div className="w-20 h-20 rounded-2xl border-4 border-white shadow-md overflow-hidden bg-brand-green flex items-center justify-center shrink-0">
                        {settingsLogo ? (
                          <img src={settingsLogo} alt="Logo" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-white text-h3" style={{ fontWeight: 800 }}>
                            {settingsName.charAt(0) || user?.name.charAt(0) || 'S'}
                          </span>
                        )}
                      </div>
                      <label className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/40 rounded-2xl transition-all cursor-pointer">
                        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={async e => {
                          const file = e.target.files?.[0];
                          if (!file || !sellerDbId) return;
                          const toastId = toast.loading('Uploading logo…');
                          const { url, error } = await uploadSellerImage(user!.id, 'logo', file);
                          toast.dismiss(toastId);
                          if (error || !url) { toast.error(error ?? 'Failed to upload logo'); return; }
                          setSettingsLogo(url);
                          toast.success('Logo ready — click Save Profile to apply');
                        }} />
                        <Camera className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                      </label>
                    </div>

                    <a
                      href={`/store/${sellerDbId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-4 py-2 border border-brand-green text-brand-green rounded-xl text-xs no-underline hover:bg-brand-green hover:text-white transition-colors"
                      style={{ fontWeight: 600 }}
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> View store
                    </a>
                  </div>

                  {/* Quick stats strip */}
                  <div className="flex items-center gap-6 mb-1">
                    <div>
                      <p className="text-gray-900" style={{ fontWeight: 800, fontSize: 'var(--text-lg)' }}>{settingsName || user?.name}</p>
                      <p className="text-gray-600 flex items-center gap-1" style={{ fontSize: 'var(--text-xs)' }}>
                        {sellerPending ? 'Waiting for approval' : sellerRejected ? 'Not approved' : <><BadgeCheck className="w-3.5 h-3.5 text-brand-green" /> Verified seller</>}
                      </p>
                    </div>
                    <div className="ml-auto flex items-center gap-4 text-center">
                      <div>
                        <p className="text-gray-900" style={{ fontWeight: 800, fontSize: 'var(--text-base)' }}>{sellerProducts.length}</p>
                        <p className="text-gray-600" style={{ fontSize: 'var(--text-xs)' }}>Products</p>
                      </div>
                      <div>
                        <p className="text-gray-900" style={{ fontWeight: 800, fontSize: 'var(--text-base)' }}>{allOrders.length}</p>
                        <p className="text-gray-600" style={{ fontSize: 'var(--text-xs)' }}>Orders</p>
                      </div>
                      {storeRating && (
                        <div className="flex items-center gap-0.5">
                        <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                        <p className="text-gray-900" style={{ fontWeight: 800, fontSize: 'var(--text-base)' }}>{storeRating}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* ── Store info ── */}
              <div className="pg-card p-6">
                <h3 className="pg-h3 mb-5">Store Information</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-gray-600 mb-1.5" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>Store Name</label>
                    <div className="relative">
                      <Store className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                      <input type="text" value={settingsName} onChange={e => setSettingsName(e.target.value)}
                        placeholder="e.g. TechHaven ZW"
                        className="w-full pl-9 pr-3 py-2.5 border-2 border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:border-brand-black transition-colors bg-white"
                        style={{ fontSize: 'var(--text-sm)' }} />
                    </div>
                  </div>
                  <div>
                    <label className="block text-gray-600 mb-1.5" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>Categories</label>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setCatDropOpen(o => !o)}
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-xl bg-gray-50 text-left flex items-center justify-between cursor-pointer"
                        style={{ fontSize: 'var(--text-sm)' }}
                      >
                        <span className={settingsCategory.length ? 'text-gray-900' : 'text-gray-600'}>
                          {settingsCategory.length ? settingsCategory.join(', ') : 'Select categories…'}
                        </span>
                        <svg className={`w-4 h-4 text-gray-500 transition-transform ${catDropOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                      </button>
                      {catDropOpen && (
                        <div className="pg-card absolute z-30 left-0 right-0 mt-1 shadow-lg overflow-y-auto" style={{ maxHeight: 220 }}>
                          {categories.map(c => {
                            const selected = settingsCategory.includes(c.name);
                            return (
                              <label key={c.name} className="flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={() => setSettingsCategory(prev =>
                                    selected ? prev.filter(x => x !== c.name) : [...prev, c.name]
                                  )}
                                  className="w-4 h-4 rounded accent-brand-green cursor-pointer"
                                />
                                <span className="flex items-center gap-1.5" style={{ fontSize: 'var(--text-sm)', color: 'var(--color-gray-700)' }}>
                                  <c.Icon className="w-3.5 h-3.5 text-gray-500" /> {c.name}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block text-gray-600 mb-1.5" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>Location</label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                      <input type="text" value={settingsLocation} onChange={e => setSettingsLocation(e.target.value)}
                        placeholder="e.g. Harare CBD, Zimbabwe"
                        className="w-full pl-9 pr-3 py-2.5 border-2 border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:border-brand-black transition-colors bg-white"
                        style={{ fontSize: 'var(--text-sm)' }} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="set-address" className="block text-gray-600 mb-1.5" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>Shop or pick-up address (only Msika sees this)</label>
                    <input id="set-address" type="text" value={settingsAddress} onChange={e => setSettingsAddress(e.target.value)}
                      placeholder="12 Samora Machel Ave, Harare"
                      className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:border-brand-black transition-colors bg-white"
                      style={{ fontSize: 'var(--text-sm)' }} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-gray-600 mb-1.5" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>Store Description</label>
                    <textarea value={settingsDescription} onChange={e => setSettingsDescription(e.target.value)}
                      rows={3}
                      placeholder="Tell buyers what makes your store unique…"
                      className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:border-brand-black transition-colors bg-white resize-none"
                      style={{ fontSize: 'var(--text-sm)' }} />
                  </div>
                </div>
              </div>

              {/* ── Contact & payments ── */}
              <div className="pg-card p-6">
                <h3 className="pg-h3 mb-5">Contact & Payments</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-gray-600 mb-1.5" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>EcoCash Number</label>
                    <div className="flex gap-2">
                      <select value={ecocashCode} onChange={e => setEcocashCode(e.target.value)}
                        className="border-2 border-gray-200 rounded-xl bg-white text-gray-900 focus:outline-none focus:border-brand-black transition-colors px-2"
                        style={{ fontSize: 'var(--text-sm)', width: 90, flexShrink: 0 }}>
                        {AFRICAN_CODES.map(c => <option key={c.code} value={c.code}>{c.flag} {c.code}</option>)}
                      </select>
                      <input type="tel" value={settingsEcocash} onChange={e => setSettingsEcocash(e.target.value)}
                        placeholder="77 123 4567"
                        className="flex-1 px-3 py-2.5 border-2 border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:border-brand-black transition-colors bg-white"
                        style={{ fontSize: 'var(--text-sm)' }} />
                    </div>
                  </div>
                  <div>
                    <label className="block text-gray-600 mb-1.5" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>WhatsApp Number</label>
                    <div className="flex gap-2">
                      <select value={whatsappCode} onChange={e => setWhatsappCode(e.target.value)}
                        className="border-2 border-gray-200 rounded-xl bg-white text-gray-900 focus:outline-none focus:border-brand-black transition-colors px-2"
                        style={{ fontSize: 'var(--text-sm)', width: 90, flexShrink: 0 }}>
                        {AFRICAN_CODES.map(c => <option key={c.code} value={c.code}>{c.flag} {c.code}</option>)}
                      </select>
                      <input type="tel" value={settingsWhatsapp} onChange={e => setSettingsWhatsapp(e.target.value)}
                        placeholder="77 123 4567"
                        className="flex-1 px-3 py-2.5 border-2 border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:border-brand-black transition-colors bg-white"
                        style={{ fontSize: 'var(--text-sm)' }} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="set-bank" className="block text-gray-600 mb-1.5" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>Bank name (optional)</label>
                    <input id="set-bank" type="text" value={settingsBankName} onChange={e => setSettingsBankName(e.target.value)}
                      placeholder="CBZ"
                      className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:border-brand-black transition-colors bg-white"
                      style={{ fontSize: 'var(--text-sm)' }} />
                  </div>
                  <div>
                    <label htmlFor="set-account" className="block text-gray-600 mb-1.5" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>Bank account number (optional)</label>
                    <input id="set-account" type="text" value={settingsBankAccount} onChange={e => setSettingsBankAccount(e.target.value)}
                      inputMode="numeric" autoComplete="off"
                      placeholder=""
                      className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:border-brand-black transition-colors bg-white"
                      style={{ fontSize: 'var(--text-sm)' }} />
                  </div>
                </div>
              </div>

              {/* ── Save button ── */}
              <div className="pg-card flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                <p className="text-gray-600" style={{ fontSize: 'var(--text-xs)' }}>Buyers see these changes on your store page, except your address and payment details.</p>
                <button onClick={saveSettings} disabled={settingsSaving}
                  className="pg-btn shrink-0">
                  {settingsSaving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</> : 'Save Profile'}
                </button>
              </div>

            </div>
          )}

          {/* ══════════════════════════════════════════════════
              NOTIFICATIONS
          ══════════════════════════════════════════════════ */}
          {tab === 'notifications' && (() => {
            const filtered = notifications.filter(n => {
              if (notifFilter === 'unread') return !n.read;
              if (notifFilter === 'all') return true;
              return n.type === notifFilter;
            });
            const typeBadge = (type: string) => {
              switch (type) {
                case 'order':     return { bg: 'color-mix(in srgb, var(--color-brand-green) 10%, transparent)',  color: 'var(--color-brand-green)', label: 'Order' };
                case 'system':    return { bg: 'rgba(59,130,246,0.1)', color: '#2563eb', label: 'System' };
                case 'promo':     return { bg: 'rgba(245,158,11,0.1)', color: '#d97706', label: 'Promo' };
                case 'quotation': return { bg: 'rgba(147,51,234,0.1)', color: 'var(--color-brand-green-dark)', label: 'Quotation' };
                default:          return { bg: 'var(--color-gray-100)', color: 'var(--color-gray-500)', label: type };
              }
            };
            return (
              <div>
                <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
                  <h2 className="pg-h2">{TAB_LABELS.notifications}</h2>
                  <button onClick={markAllRead}
                    className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 cursor-pointer bg-white transition-colors"
                    style={{ fontWeight: 600 }}>
                    Mark all read
                  </button>
                </div>
                <div className="flex gap-2 mb-6 flex-wrap">
                  {([
                    { id: 'all',    label: 'All' },
                    { id: 'unread', label: `Unread${unreadCount > 0 ? ` (${unreadCount})` : ''}` },
                    { id: 'order',     label: 'Orders' },
                    { id: 'quotation', label: 'Quotations' },
                    { id: 'system',    label: 'System' },
                    { id: 'promo',     label: 'Promos' },
                  ] as const).map(f => (
                    <button key={f.id} onClick={() => setNotifFilter(f.id)}
                      className="px-3 py-1.5 rounded-full text-xs transition-colors cursor-pointer border-none"
                      style={{ background: notifFilter === f.id ? 'var(--color-brand-green)' : 'var(--color-gray-100)', color: notifFilter === f.id ? '#fff' : 'var(--color-gray-500)', fontWeight: notifFilter === f.id ? 700 : 500 }}>
                      {f.label}
                    </button>
                  ))}
                </div>
                {filtered.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <Bell className="w-10 h-10 text-gray-300 mb-3" />
                    <h3 className="pg-h3">No notifications</h3>
                    <p className="text-sm text-gray-600 mt-1">{notifFilter === 'unread' ? "You're all caught up." : "Nothing here yet."}</p>
                  </div>
                ) : (
                  <div className="pg-card overflow-hidden">
                    {filtered.map((n, idx) => {
                      const badge = typeBadge(n.type);
                      const goesTo: Tab | null = n.type === 'quotation' ? 'quotations' : n.type === 'order' ? 'orders' : null;
                      return (
                        <button key={n.id}
                          onClick={() => {
                            if (!n.read) markNotificationRead(n.id);
                            if (goesTo) setTab(goesTo);
                          }}
                          className="w-full flex items-start gap-4 px-5 py-4 text-left cursor-pointer bg-transparent border-none hover:bg-gray-50 transition-colors"
                          style={{ background: n.read ? '#fff' : 'color-mix(in srgb, var(--color-brand-green) 3%, transparent)', borderBottom: idx < filtered.length - 1 ? '1px solid var(--color-gray-100)' : 'none' }}>
                          <div className="w-2 h-2 rounded-full shrink-0" style={{ background: n.read ? 'var(--color-gray-300)' : 'var(--color-brand-green)', marginTop: 6 }} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                              <p className="text-sm text-gray-900 truncate" style={{ fontWeight: n.read ? 500 : 700 }}>{n.title}</p>
                              <span className="px-2 py-0.5 rounded-full shrink-0" style={{ fontSize: 'var(--text-xs)', fontWeight: 700, background: badge.bg, color: badge.color }}>{badge.label}</span>
                            </div>
                            <p className="text-sm text-gray-600 leading-relaxed">{n.body}</p>
                            <p className="text-xs text-gray-600 mt-1">{n.time}</p>
                          </div>
                          {goesTo && <ChevronRight className="w-4 h-4 text-gray-300 shrink-0 mt-1" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* ══════════════════════════════════════════════════
              QUOTATIONS
          ══════════════════════════════════════════════════ */}
          {tab === 'quotations' && (() => {
            const QUOTE_STATUS_META: Record<string, { bg: string; color: string; label: string }> = {
              pending:  { bg: 'rgba(217,119,6,0.1)',  color: '#d97706', label: 'Pending' },
              replied:  { bg: 'rgba(37,99,235,0.1)',  color: '#2563eb', label: 'Replied' },
              accepted: { bg: 'color-mix(in srgb, var(--color-brand-green) 10%, transparent)',   color: 'var(--color-brand-green)', label: 'Accepted' },
              declined: { bg: 'var(--color-gray-100)',              color: 'var(--color-gray-500)', label: 'Declined' },
            };
            const waLink = (phone: string, productName: string) =>
              `https://wa.me/${phone.replace(/[^\d]/g, '')}?text=${encodeURIComponent(`Hi! Following up on your quote request for "${productName}".`)}`;
            const filteredQuotations = quotationFilter === 'all' ? sellerQuotations : sellerQuotations.filter(q => q.status === quotationFilter);

            return (
              <div>
                <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
                  <h2 className="pg-h2">{TAB_LABELS.quotations}</h2>
                  <button onClick={refreshQuotations}
                    className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 cursor-pointer bg-white transition-colors"
                    style={{ fontWeight: 600 }}>
                    <RefreshCw className="w-3.5 h-3.5" /> Refresh
                  </button>
                </div>

                {/* Filters — matches the seller dashboard's Notifications tab styling */}
                <div className="flex gap-2 mb-6 flex-wrap">
                  {([
                    { id: 'all' as const, label: `All (${sellerQuotations.length})` },
                    { id: 'pending' as const, label: `Pending (${sellerQuotations.filter(q => q.status === 'pending').length})` },
                    { id: 'replied' as const, label: `Replied (${sellerQuotations.filter(q => q.status === 'replied').length})` },
                    { id: 'accepted' as const, label: `Accepted (${sellerQuotations.filter(q => q.status === 'accepted').length})` },
                    { id: 'declined' as const, label: `Declined (${sellerQuotations.filter(q => q.status === 'declined').length})` },
                  ]).map(f => (
                    <button key={f.id} onClick={() => setQuotationFilter(f.id)}
                      className="px-3 py-1.5 rounded-full text-xs transition-colors cursor-pointer border-none"
                      style={{ background: quotationFilter === f.id ? 'var(--color-brand-green)' : 'var(--color-gray-100)', color: quotationFilter === f.id ? '#fff' : 'var(--color-gray-500)', fontWeight: quotationFilter === f.id ? 700 : 500 }}>
                      {f.label}
                    </button>
                  ))}
                </div>

                {quotationsLoading ? (
                  <div className="flex items-center justify-center py-20">
                    <Loader2 className="w-6 h-6 text-gray-300 animate-spin" />
                  </div>
                ) : filteredQuotations.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <MessageCircle className="w-10 h-10 text-gray-300 mb-3" />
                    <p className="text-gray-900" style={{ fontWeight: 700 }}>{quotationFilter === 'all' ? 'No quotation requests yet' : 'No quotations match this filter'}</p>
                    <p className="text-sm text-gray-600 mt-1">{quotationFilter === 'all' ? 'Buyers who request a custom quote on your products will show up here.' : 'Try a different filter.'}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredQuotations.map(q => {
                      const meta = QUOTE_STATUS_META[q.status] || QUOTE_STATUS_META.pending;
                      return (
                        <div key={q.id} className="pg-card p-5">
                          <div className="flex items-start justify-between gap-3 flex-wrap mb-3">
                            <div className="flex items-center gap-3 min-w-0">
                              {q.productImage && <img src={q.productImage} alt={q.productName} className="w-12 h-12 rounded-lg object-cover shrink-0 bg-gray-100" />}
                              <div className="min-w-0">
                                <p className="text-sm text-gray-900 truncate" style={{ fontWeight: 700 }}>{q.productName}</p>
                                <p className="text-xs text-gray-600">Qty: {q.quantity} · {q.date}</p>
                              </div>
                            </div>
                            <span className="px-2.5 py-1 rounded-full shrink-0" style={{ fontSize: 'var(--text-xs)', fontWeight: 700, background: meta.bg, color: meta.color }}>{meta.label}</span>
                          </div>

                          <div className="mb-3">
                            <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>{q.buyerName}</p>
                            {q.message && <p className="text-sm text-gray-600 mt-0.5 leading-relaxed">"{q.message}"</p>}
                          </div>

                          <div className="flex items-center gap-2 flex-wrap">
                            {q.buyerPhone && (
                              <>
                                <a href={`tel:${q.buyerPhone}`}
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors no-underline"
                                  style={{ fontWeight: 600 }}>
                                  <Phone className="w-3.5 h-3.5" /> Call
                                </a>
                                <a href={waLink(q.buyerPhone, q.productName)} target="_blank" rel="noopener noreferrer"
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors no-underline"
                                  style={{ fontWeight: 600 }}>
                                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                                </a>
                              </>
                            )}
                            {q.status === 'pending' && (
                              <>
                                <button onClick={() => respondToQuotation(q.id, 'replied')}
                                  className="pg-btn pg-btn-sm">
                                  Mark as Replied
                                </button>
                                <button onClick={() => respondToQuotation(q.id, 'declined')}
                                  className="px-3 py-1.5 rounded-lg text-xs text-gray-500 hover:bg-gray-50 transition-colors cursor-pointer border-none bg-transparent"
                                  style={{ fontWeight: 600 }}>
                                  Decline
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

        </main>
      </div>
    </div>
  );
}
