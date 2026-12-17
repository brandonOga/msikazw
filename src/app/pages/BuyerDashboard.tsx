import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router';
import { Package, Bell, User, Mail, MapPin, Wallet, ChevronDown, LogOut, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Orders } from './Orders';
import { NotificationsPage } from './NotificationsPage';
import { PhoneInput, joinPhone, splitPhone } from '../components/PhoneInput';
import { ZIM_CITIES } from '../data/mockData';
import { MsikaLogo } from '../components/MsikaLogo';
import { PageTitle } from '../components/page';

type Tab = 'orders' | 'notifications' | 'profile';

// ─── Simple buyer profile form ─────────────────────────────────────────────
function BuyerProfileForm() {
  const { user, updateProfile } = useStore();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phoneCode, setPhoneCode] = useState(() => splitPhone(user?.phone || '')[0]);
  const [phoneNumber, setPhoneNumber] = useState(() => splitPhone(user?.phone || '')[1]);
  const [location, setLocation] = useState(user?.location || '');
  const [payCode, setPayCode] = useState(() => splitPhone(user?.preferredPayment || '')[0]);
  const [payNumber, setPayNumber] = useState(() => splitPhone(user?.preferredPayment || '')[1]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    await updateProfile({
      name,
      phone: joinPhone(phoneCode, phoneNumber),
      location,
      preferredPayment: joinPhone(payCode, payNumber),
    });
    setSaving(false);
    setSaved(true);
  };

  return (
    <>
      <PageTitle title="Profile" sub="Your details and payment preferences." />
      <div className="pg-wrap pb-24">

      <div className="pg-card max-w-3xl p-6 sm:p-8 flex flex-col gap-5">
        <div>
          <label className="block text-sm text-gray-600 mb-1.5" style={{ fontWeight: 600 }}>Full name</label>
          <div className="flex items-center gap-2 bg-white rounded-xl px-3 py-2.5 border-2 border-gray-200 focus-within:border-brand-black transition-colors">
            <User className="w-4 h-4 text-gray-500 shrink-0" />
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Your full name"
              className="flex-1 bg-transparent border-none outline-none text-sm text-gray-900" />
          </div>
        </div>

        <div>
          <label className="block text-sm text-gray-600 mb-1.5" style={{ fontWeight: 600 }}>Email address</label>
          <div className="flex items-center gap-2 bg-white rounded-xl px-3 py-2.5 border-2 border-gray-200 focus-within:border-brand-black transition-colors">
            <Mail className="w-4 h-4 text-gray-500 shrink-0" />
            <input value={email} onChange={e => setEmail(e.target.value)} type="email" placeholder="you@example.com"
              className="flex-1 bg-transparent border-none outline-none text-sm text-gray-900" />
          </div>
        </div>

        <div>
          <label className="block text-sm text-gray-600 mb-1.5" style={{ fontWeight: 600 }}>Phone number</label>
          <PhoneInput
            code={phoneCode}
            onCodeChange={setPhoneCode}
            number={phoneNumber}
            onNumberChange={setPhoneNumber}
            inputClassName="rounded-xl py-2.5"
            selectClassName="rounded-xl py-2.5"
          />
        </div>

        <div>
          <label className="block text-sm text-gray-600 mb-1.5" style={{ fontWeight: 600 }}>Location</label>
          <div className="flex items-center gap-2 bg-white rounded-xl px-3 py-2.5 border-2 border-gray-200 focus-within:border-brand-black transition-colors">
            <MapPin className="w-4 h-4 text-gray-500 shrink-0" />
            <select value={location} onChange={e => setLocation(e.target.value)}
              className="flex-1 bg-transparent border-none outline-none text-sm text-gray-900 cursor-pointer">
              <option value="">Select your city</option>
              {ZIM_CITIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm text-gray-600 mb-1.5" style={{ fontWeight: 600 }}>Preferred mobile money number</label>
          <PhoneInput
            code={payCode}
            onCodeChange={setPayCode}
            number={payNumber}
            onNumberChange={setPayNumber}
            inputClassName="rounded-xl py-2.5"
            selectClassName="rounded-xl py-2.5"
          />
          <p className="text-xs text-gray-600 mt-1 flex items-center gap-1"><Wallet className="w-3 h-3" />Used to pre-fill EcoCash/OneMoney at checkout</p>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button
            onClick={handleSave}
            disabled={saving}
            className="pg-btn"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          {saved && !saving && <span className="text-sm text-brand-green" style={{ fontWeight: 600 }}>Saved.</span>}
        </div>
      </div>
      </div>
    </>
  );
}

const TABS: { id: Tab; icon: React.ElementType; label: string }[] = [
  { id: 'orders',        icon: Package, label: 'My Orders' },
  { id: 'notifications', icon: Bell,    label: 'Notifications' },
  { id: 'profile',       icon: User,    label: 'Profile' },
];

// ─── Compact profile menu (avatar + logout, folded into the single header row) ──
function ProfileMenu() {
  const { user, logout } = useStore();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const initials = user?.name
    ? user.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
    : '??';

  const handleLogout = () => {
    logout();
    localStorage.removeItem('msika_user');
    navigate('/login', { replace: true });
  };

  return (
    <div className="relative shrink-0" ref={ref}>
      <button onClick={() => setOpen(!open)} className="flex items-center gap-1.5 cursor-pointer bg-transparent border-none p-1">
        <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: 'var(--color-brand-green)' }}>
          <span className="text-white text-sm" style={{ fontWeight: 700 }}>{initials}</span>
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-gray-500 hidden sm:block" />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg py-1 z-50" style={{ border: '1px solid var(--color-gray-200)' }}>
          <button
            onClick={() => { navigate('/shop'); setOpen(false); }}
            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer border-none bg-transparent text-left"
          >
            <ShoppingBag className="w-4 h-4 text-gray-500" /> Continue Shopping
          </button>
          <div className="border-t border-gray-50 mt-1">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors cursor-pointer border-none bg-transparent text-left"
            >
              <LogOut className="w-4 h-4" /> Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function BuyerDashboard() {
  const { unreadCount } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = TABS.some(t => t.id === searchParams.get('tab'))
    ? (searchParams.get('tab') as Tab)
    : 'orders';
  const [tab, setTab] = useState<Tab>(initialTab);

  // React to ?tab= changes even when this page is already mounted (e.g.
  // clicking a notification in the header bell while already on this page).
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (TABS.some(t => t.id === tabParam)) setTab(tabParam as Tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()]);

  const selectTab = (id: Tab) => {
    setTab(id);
    setSearchParams(id === 'orders' ? {} : { tab: id }, { replace: true });
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Single-row header: logo + tabs + profile menu, matching the mockup */}
      <div className="sticky top-0 z-30 bg-white border-b border-gray-100">
        <div className="pg-wrap flex items-center gap-1">
          <Link to="/" className="flex items-center pr-5 shrink-0 no-underline">
            <MsikaLogo size="md" />
          </Link>
          <div className="flex gap-1 overflow-x-auto">
            {TABS.map(t => {
              const active = tab === t.id;
              const badge = t.id === 'notifications' && unreadCount > 0 ? unreadCount : undefined;
              return (
                <button
                  key={t.id}
                  onClick={() => selectTab(t.id)}
                  className="flex items-center gap-2 px-4 py-3.5 text-sm whitespace-nowrap cursor-pointer bg-transparent border-none"
                  style={{
                    color: active ? 'var(--color-brand-green)' : 'var(--color-gray-500)',
                    fontWeight: active ? 700 : 500,
                    borderBottom: active ? '2px solid var(--color-brand-green)' : '2px solid transparent',
                  }}
                >
                  <t.icon className="w-4 h-4" />
                  {t.label}
                  {badge != null && (
                    <span className="px-1.5 py-0 rounded-full text-white min-w-[18px] text-center"
                      style={{ background: 'var(--color-brand-red)', fontSize: 'var(--text-xs)', fontWeight: 700 }}>
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex-1" />
          <ProfileMenu />
        </div>
      </div>

      {tab === 'orders' && <Orders />}
      {tab === 'notifications' && <NotificationsPage />}
      {tab === 'profile' && <BuyerProfileForm />}
    </div>
  );
}
