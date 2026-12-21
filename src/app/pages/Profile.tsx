import React, { useEffect, useState } from 'react';
import {
  User, MapPin, Phone, ChevronRight, Package, Heart, Bell,
  Shield, HelpCircle, LogOut, Store, Edit3, X, Loader2, CheckCircle2,
  Mail, Plus, Trash2,
} from 'lucide-react';
import { useNavigate } from 'react-router';
import { useStore } from '../context/StoreContext';
import { toast } from 'sonner';
import { PhoneInput, joinPhone, splitPhone } from '../components/PhoneInput';
import { PageTitle } from '../components/page';

// ── Edit Profile Modal ────────────────────────────────────────────────────────
function EditProfileModal({ onClose }: { onClose: () => void }) {
  const { user, updateProfile } = useStore();
  const [phoneCode, setPhoneCode] = useState(() => splitPhone(user?.phone || '')[0]);
  const [phoneNumber, setPhoneNumber] = useState(() => splitPhone(user?.phone || '')[1]);
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    email: user?.email || '',
    location: user?.location || '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (!form.phone.trim()) e.phone = 'Phone is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (!validate()) return;
    setLoading(true);
    await new Promise(r => setTimeout(r, 900));
    updateProfile({ name: form.name, phone: joinPhone(phoneCode, phoneNumber), email: form.email, location: form.location });
    setLoading(false);
    setDone(true);
    toast.success('Profile updated!');
    setTimeout(onClose, 1000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.45)' }}>
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <p className="text-gray-900" style={{ fontWeight: 700 }}>Edit Profile</p>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 cursor-pointer border-none bg-transparent">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
        <div className="px-5 py-5">
          {done ? (
            <div className="text-center py-6">
              <CheckCircle2 className="w-10 h-10 text-brand-green mx-auto mb-3" />
              <p className="text-gray-900" style={{ fontWeight: 700 }}>Profile saved!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {[
                { field: 'name', label: 'Full name', placeholder: 'Tatenda Moyo', icon: User, type: 'text' },
                { field: 'email', label: 'Email', placeholder: 'tatenda@example.com', icon: Mail, type: 'email' },
                { field: 'location', label: 'Location', placeholder: 'Harare, Zimbabwe', icon: MapPin, type: 'text' },
              ].map(({ field, label, placeholder, icon: Icon, type }) => (
                <div key={field}>
                  <label className="block text-sm text-gray-600 mb-1" style={{ fontWeight: 600 }}>{label}</label>
                  <div className={`flex items-center gap-2 bg-white rounded-xl px-3 py-2.5 border-2 transition-colors ${(errors as any)[field] ? 'border-red-400' : 'border-gray-200 focus-within:border-brand-black'}`}>
                    <Icon className="w-4 h-4 text-gray-500 shrink-0" />
                    <input
                      type={type}
                      disabled={field === 'email'}
                      value={(form as any)[field]}
                      onChange={e => { setForm(f => ({ ...f, [field]: e.target.value })); setErrors(er => ({ ...er, [field]: '' })); }}
                      placeholder={placeholder}
                      className="flex-1 bg-transparent border-none outline-none text-sm text-gray-900"
                    />
                  </div>
                  {field === 'email' && <p className="text-sm text-gray-600 mt-1">You log in with this email.</p>}
                  {(errors as any)[field] && <p className="text-sm text-red-500 mt-1">{(errors as any)[field]}</p>}
                </div>
              ))}
              <div>
                <label className="block text-sm text-gray-600 mb-1" style={{ fontWeight: 600 }}>Phone</label>
                <PhoneInput
                  code={phoneCode} onCodeChange={setPhoneCode}
                  number={phoneNumber} onNumberChange={v => { setPhoneNumber(v); setErrors(er => ({ ...er, phone: '' })); }}
                  error={!!errors.phone}
                />
                {errors.phone && <p className="text-sm text-red-500 mt-1">{errors.phone}</p>}
              </div>
              <button
                onClick={save}
                disabled={loading}
                className="pg-btn w-full mt-2"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {loading ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Saved Addresses Panel ──────────────────────────────────────────────────────
interface Address { id: string; label: string; address: string }

function loadAddresses(): Address[] {
  try { return JSON.parse(localStorage.getItem('msika_addresses') || '[]'); } catch { return []; }
}

function AddressManager({ addresses, setAddresses, onClose }: {
  addresses: Address[]; setAddresses: React.Dispatch<React.SetStateAction<Address[]>>; onClose: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [newAddr, setNewAddr] = useState({ label: '', address: '' });

  const add = () => {
    if (!newAddr.label.trim() || !newAddr.address.trim()) return;
    setAddresses(prev => [...prev, { id: `a${Date.now()}`, ...newAddr }]);
    setNewAddr({ label: '', address: '' });
    setAdding(false);
    toast.success('Address saved');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.45)' }}>
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <p className="text-gray-900" style={{ fontWeight: 700 }}>Delivery Addresses</p>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 cursor-pointer border-none bg-transparent">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
        <div className="px-5 py-4 space-y-3 max-h-[60vh] overflow-y-auto">
          {addresses.length === 0 && !adding && <p className="text-sm text-gray-600">No addresses saved yet.</p>}
          {addresses.map(a => (
            <div key={a.id} className="pg-card flex items-start gap-3 p-3">
              <MapPin className="w-4 h-4 text-brand-green shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>{a.label}</p>
                <p className="text-sm text-gray-600">{a.address}</p>
              </div>
              <button
                onClick={() => { setAddresses(p => p.filter(x => x.id !== a.id)); toast.success('Address removed'); }}
                className="p-1 bg-transparent border-none cursor-pointer text-gray-500 hover:text-red-500 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}

          {adding ? (
            <div className="space-y-2 p-3 bg-green-50 rounded-xl border border-green-100">
              <input value={newAddr.label} onChange={e => setNewAddr(p => ({ ...p, label: e.target.value }))} placeholder="Label (e.g. Home)" className="w-full text-sm border-2 border-gray-200 rounded-xl px-3 py-2 outline-none focus:border-brand-black" />
              <input value={newAddr.address} onChange={e => setNewAddr(p => ({ ...p, address: e.target.value }))} placeholder="Full address" className="w-full text-sm border-2 border-gray-200 rounded-xl px-3 py-2 outline-none focus:border-brand-black" />
              <div className="flex gap-2">
                <button onClick={add} className="pg-btn pg-btn-sm flex-1">Add</button>
                <button onClick={() => setAdding(false)} className="flex-1 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm border-none cursor-pointer" style={{ fontWeight: 600 }}>Cancel</button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setAdding(true)}
              className="pg-btn pg-btn-line w-full"
            >
              <Plus className="w-4 h-4" /> Add new address
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Notifications Panel ────────────────────────────────────────────────────────
function NotifsPanel({ onClose }: { onClose: () => void }) {
  const { notifications, markAllRead } = useStore();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.45)' }}>
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <p className="text-gray-900" style={{ fontWeight: 700 }}>Notifications</p>
          <div className="flex items-center gap-3">
            <button onClick={markAllRead} className="text-sm text-brand-green bg-transparent border-none cursor-pointer p-0" style={{ fontWeight: 600 }}>Mark all read</button>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 cursor-pointer border-none bg-transparent">
              <X className="w-4 h-4 text-gray-500" />
            </button>
          </div>
        </div>
        <div className="max-h-96 overflow-y-auto divide-y divide-gray-50">
          {notifications.map(n => (
            <div key={n.id} className="px-5 py-3.5" style={{ background: n.read ? '#fff' : 'color-mix(in srgb, var(--color-brand-green) 4%, transparent)' }}>
              <div className="flex items-start gap-2.5">
                <div className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ background: n.read ? 'var(--color-gray-300)' : 'var(--color-brand-green)' }} />
                <div>
                  <p className="text-sm text-gray-900" style={{ fontWeight: 600 }}>{n.title}</p>
                  <p className="text-sm text-gray-600 mt-0.5">{n.body}</p>
                  <p className="text-xs text-gray-600 mt-1">{n.time}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Main Profile Page ─────────────────────────────────────────────────────────
export function Profile() {
  const navigate = useNavigate();
  const { user, logout, wishlist, placedOrders, unreadCount, onboardingStatus } = useStore();
  const isSeller = user?.role === 'seller';
  const isPendingSeller = !isSeller && onboardingStatus === 'pending';
  const [showEdit, setShowEdit] = useState(false);
  const [showAddresses, setShowAddresses] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [addresses, setAddresses] = useState(loadAddresses);
  useEffect(() => { localStorage.setItem('msika_addresses', JSON.stringify(addresses)); }, [addresses]);

  const totalOrders = placedOrders.length;

  const menuSections = [
    {
      title: 'Shopping',
      items: [
        { icon: Package, label: 'My Orders', sub: `${totalOrders} orders`, path: '/orders' },
        { icon: Heart, label: 'Wishlist', sub: `${wishlist.length} saved`, path: '/shop' },
        { icon: Store, label: 'Browse Shops', sub: 'Discover sellers', path: '/shop' },
      ],
    },
    {
      title: 'Account',
      items: [
        {
          icon: Bell, label: 'Notifications',
          sub: unreadCount > 0 ? `${unreadCount} unread` : 'All read',
          action: () => setShowNotifs(true),
        },
        { icon: MapPin, label: 'Delivery Addresses', sub: addresses.length ? `${addresses.length} saved` : 'None saved yet', action: () => setShowAddresses(true) },
        { icon: Shield, label: 'Privacy & Security', action: () => toast.info('Privacy settings', { description: 'Coming soon.' }) },
      ],
    },
    {
      title: 'Support',
      items: [
        { icon: HelpCircle, label: 'Help & FAQ', action: () => toast.info('Help centre', { description: 'Visit help.msika.co.zw' }) },
        {
          icon: Store,
          label: isSeller ? 'Seller Dashboard' : isPendingSeller ? 'Application under review' : 'Become a Seller',
          sub: isSeller ? 'Manage your shop' : isPendingSeller ? "We'll notify you once reviewed" : 'Open your shop free',
          path: isSeller || isPendingSeller ? '/seller-dashboard' : '/seller-onboarding',
        },
      ],
    },
  ];

  const handleSignOut = () => {
    logout();
    navigate('/');
    toast.success('Signed out successfully');
  };

  return (
    <div className="pg min-h-screen">
      {showEdit && <EditProfileModal onClose={() => setShowEdit(false)} />}
      {showAddresses && <AddressManager addresses={addresses} setAddresses={setAddresses} onClose={() => setShowAddresses(false)} />}
      {showNotifs && <NotifsPanel onClose={() => setShowNotifs(false)} />}

      <PageTitle crumbs={[{ label: 'My account' }]} title={`Hi, ${(user?.name || 'there').split(' ')[0]}`} />
      <div className="pg-wrap pb-24">

        <div className="grid grid-cols-1 md:grid-cols-[320px_minmax(0,1fr)] gap-10 items-start">
          {/* Profile card */}
          <div>
            <div className="pg-card p-5 mb-4">
              <div className="flex items-start justify-between mb-4">
                <div className="w-14 h-14 rounded-2xl bg-brand-green-dark flex items-center justify-center text-white text-h4" style={{ fontWeight: 800 }}>
                  {(user?.name || 'T').charAt(0)}
                </div>
                <button
                  onClick={() => setShowEdit(true)}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-gray-100 border border-gray-200 rounded-md text-sm text-gray-600 cursor-pointer hover:bg-gray-200 transition-colors"
                  style={{ fontWeight: 600 }}
                >
                  <Edit3 className="w-3 h-3" /> Edit
                </button>
              </div>
              <h2 className="pg-h3 mb-1">{user?.name || 'Your name'}</h2>
              <div className="space-y-1.5 mb-4">
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3 h-3 text-gray-500" />
                  <span className="text-sm text-gray-600">{user?.phone || 'No phone number yet'}</span>
                </div>
                {user?.email && (
                  <div className="flex items-center gap-1.5">
                    <Mail className="w-3 h-3 text-gray-500" />
                    <span className="text-sm text-gray-600">{user.email}</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3 h-3 text-gray-500" />
                  <span className="text-sm text-gray-600">{user?.location || 'No location yet'}</span>
                </div>
              </div>
            </div>

            {/* Stats */}
            <div className="pg-card p-4 grid grid-cols-2">
              {[
                { label: 'Orders', value: totalOrders },
                { label: 'Saved', value: wishlist.length },
              ].map((stat, idx) => (
                <div key={stat.label} className="text-center" style={{ borderRight: idx < 1 ? '1px solid #f0f0f0' : 'none' }}>
                  <p className="pg-num">{stat.value}</p>
                  <p className="text-sm text-gray-600">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Menu sections */}
          <div className="space-y-10">
            {menuSections.map(section => (
              <div key={section.title}>
                <h2 className="pg-h3 mb-4">{section.title}</h2>
                <div className="pg-card overflow-hidden">
                  {section.items.map((item, idx) => {
                    const ItemIcon = item.icon;
                    return (
                      <button
                        key={item.label}
                        onClick={() => {
                          if ((item as any).path) navigate((item as any).path);
                          else if ((item as any).action) (item as any).action();
                        }}
                        className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-gray-50 transition-colors border-none cursor-pointer bg-transparent"
                        style={{ borderBottom: idx < section.items.length - 1 ? '1px solid #f5f5f5' : 'none' }}
                      >
                        <span className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center shrink-0">
                          <ItemIcon className="w-4 h-4 text-gray-500" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold">{item.label}</p>
                          {item.sub && <p className="text-sm text-gray-600">{item.sub}</p>}
                        </div>
                        <ChevronRight className="w-4 h-4 text-gray-500" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Become seller CTA */}
            {!isSeller && !isPendingSeller && (
              <div className="bg-brand-yellow rounded-[20px] p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="pg-h2">Open your stall</h2>
                  <p className="mt-2">Free for your first 6 months.</p>
                </div>
                <button
                  onClick={() => navigate('/seller-onboarding')}
                  className="pg-btn"
                >
                  Start now
                </button>
              </div>
            )}

            {/* Sign out */}
            <button
              onClick={handleSignOut}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-white border border-gray-200 rounded-xl text-red-600 text-sm cursor-pointer hover:bg-red-50 transition-colors"
              style={{ fontWeight: 600 }}
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}