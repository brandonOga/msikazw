import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router';
import { Check, ChevronLeft, Loader2, Mail, ShoppingBag, Store, User } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../context/StoreContext';
import { useCategories } from '../../lib/categories';
import { sendLoginCode } from '../../lib/db/auth';
import { fetchSellerByUserId } from '../../lib/db/sellers';
import { useSiteSettings } from '../../lib/siteSettings';
import { MsikaLogo } from '../components/MsikaLogo';
import { PhoneInput, joinPhone, splitPhone } from '../components/PhoneInput';
import { AuthShell } from '../components/page';
import { CodeStep, TextField, cleanEmail, isEmail } from '../components/CodeStep';

// Buyers:  name and email → code → shopping. Checkout asks for a phone and address.
// Sellers: name and email → code → shop → contact → sent. Everything else (payout,
//          description, address, pictures) is a checklist in their dashboard.
// Someone already logged in starts at the shop questions.
type Role = 'buyer' | 'seller';
type Step = 'role' | 'you' | 'code' | 'shop' | 'contact' | 'done' | 'exists';

const STEPS: Record<Role, Step[]> = { buyer: ['you', 'code'], seller: ['you', 'code', 'shop', 'contact'] };
const ZIM_CITIES = ['Harare', 'Bulawayo', 'Mutare', 'Gweru', 'Masvingo', 'Chitungwiza', 'Other'];

type Form = { name: string; email: string; shop: string; category: string; waCode: string; wa: string; city: string; agreed: boolean };
type Errors = Partial<Record<keyof Form, string>>;

function SelectField({ label, value, onChange, options, placeholder, error }: {
  label: string; value: string; onChange: (v: string) => void; options: string[]; placeholder: string; error?: string;
}) {
  const id = React.useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm text-gray-700 mb-1.5" style={{ fontWeight: 600 }}>{label}</label>
      <select id={id} value={value} onChange={e => onChange(e.target.value)} aria-invalid={!!error}
        className={`w-full px-3 py-3 rounded-xl border-2 outline-none transition-colors bg-white cursor-pointer ${error ? 'border-red-400' : 'border-gray-200 focus:border-brand-black'} ${value ? 'text-gray-900' : 'text-gray-500'}`}>
        <option value="">{placeholder}</option>
        {options.map(o => <option key={o}>{o}</option>)}
      </select>
      {error && <p className="text-sm text-red-600 mt-1">{error}</p>}
    </div>
  );
}

export function Onboarding() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const categories = useCategories();
  const { autoApproveSellers } = useSiteSettings();
  const { user, onboardingStatus, logout, loginWithCode, updateProfile, submitSellerApplication } = useStore();

  // Fixed when the page opens: getting an account partway through mustn't renumber the steps
  const [hadAccount, setHadAccount] = useState(!!user);
  const asked = params.get('role');
  const [role, setRole] = useState<Role>(hadAccount || asked === 'seller' ? 'seller' : 'buyer');
  const [step, setStep] = useState<Step>(() => {
    if (hadAccount) return onboardingStatus !== 'none' || user?.role === 'seller' ? 'exists' : 'shop';
    return asked === 'buyer' || asked === 'seller' ? 'you' : 'role';
  });

  const [form, setForm] = useState<Form>(() => {
    const [waCode, wa] = splitPhone(user?.phone || '');
    return { name: '', email: '', shop: '', category: '', waCode, wa, city: ZIM_CITIES.includes(user?.location || '') ? user!.location! : '', agreed: false };
  });
  const [errors, setErrors] = useState<Errors>({});
  const [existing, setExisting] = useState({ name: '', status: hadAccount ? onboardingStatus as string : '' });
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Form>) => {
    setForm(f => ({ ...f, ...patch }));
    setErrors(e => { const n = { ...e }; for (const k of Object.keys(patch)) delete n[k as keyof Form]; return n; });
  };

  const goTo = (s: Step) => { setErrors({}); setStep(s); window.scrollTo({ top: 0 }); };
  const email = cleanEmail(form.email);

  const problems = (): Errors => {
    const e: Errors = {};
    if (step === 'you') {
      if (!form.name.trim()) e.name = 'Enter your name';
      if (!isEmail(form.email)) e.email = 'Enter a valid email address';
    }
    if (step === 'shop') {
      if (!form.shop.trim()) e.shop = 'Enter your shop name';
      if (!form.category) e.category = 'Choose what you mostly sell';
    }
    if (step === 'contact') {
      if (form.wa.replace(/\D/g, '').length < 7) e.wa = 'Enter your WhatsApp number';
      if (!form.city) e.city = 'Choose your city';
      if (!form.agreed) e.agreed = 'Tick this to send your shop';
    }
    return e;
  };

  const next = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    const e = problems();
    setErrors(e);
    if (Object.keys(e).length) return;
    if (step === 'shop') { goTo('contact'); return; }
    setBusy(true);
    if (step === 'you') {
      const { error } = await sendLoginCode(email);
      setBusy(false);
      if (error) setErrors({ email: error }); else goTo('code');
      return;
    }
    const whatsapp = joinPhone(form.waCode, form.wa);
    const result = await submitSellerApplication({
      businessName: form.shop.trim(), category: form.category, whatsapp, city: form.city,
    });
    if (result.success && !user?.phone) await updateProfile({ phone: whatsapp });
    setBusy(false);
    if (!result.success) { toast.error("Your shop wasn't sent", { description: result.error ?? undefined }); return; }
    goTo('done');
  };

  const onCode = async (code: string) => {
    const res = await loginWithCode({ email, code, name: form.name.trim() });
    if (res.error) return res.error;
    if (role === 'buyer') {
      toast.success(res.isNew ? `Welcome, ${form.name.trim().split(' ')[0]}!` : 'You already have an account, so we logged you in.');
      navigate(params.get('redirect') === 'checkout' ? '/checkout' : '/shop', { replace: true });
      return null;
    }
    // One shop per email: say so, rather than opening the old shop as if it were the new one
    const shop = !res.isNew && res.id ? await fetchSellerByUserId(res.id) as { business_name?: string; status?: string } | null : null;
    if (shop || (!res.isNew && res.role === 'seller')) {
      setExisting({ name: shop?.business_name || '', status: shop?.status || '' });
      goTo('exists');
      return null;
    }
    goTo('shop');
    return null;
  };

  // ── This email already has a shop ────────────────────────────────────────
  const useAnotherEmail = () => {
    logout();
    setHadAccount(false);
    setRole('seller');
    setForm({ name: '', email: '', shop: '', category: '', waCode: '+263', wa: '', city: '', agreed: false });
    goTo('you');
  };
  if (step === 'exists') {
    return (
      <AuthShell title="Join the market">
        <div className="w-14 h-14 rounded-full bg-brand-green-dark flex items-center justify-center mb-6"><Store className="w-7 h-7 text-white" aria-hidden="true" /></div>
        <div role="status">
          <h1 className="pg-h2 mb-3">You already have a shop</h1>
          <p className="text-gray-600 mb-7">
            <strong className="text-gray-900 break-words">{email || user?.email || 'Your account'}</strong> already has {existing.name ? <>the shop <strong className="text-gray-900">{existing.name}</strong></> : 'a shop'}
            {{ pending: ', which is waiting for approval', approved: ', which is live', suspended: ', which is paused', rejected: ", which wasn't approved" }[existing.status] ?? ''}. {email ? "We logged you in and didn't make a new one. " : ''}Each email can have one shop.
          </p>
        </div>
        <button onClick={() => navigate('/seller-dashboard', { replace: true })} className="pg-btn w-full">Go to my shop</button>
        <button onClick={useAnotherEmail} className="pg-btn pg-btn-line w-full mt-3">Use a different email</button>
      </AuthShell>
    );
  }

  // ── Finished ─────────────────────────────────────────
  if (step === 'done') {
    const open = autoApproveSellers;
    return (
      <AuthShell title="Join the market">
        <div className="w-14 h-14 rounded-full bg-brand-green-dark flex items-center justify-center mb-6"><Check className="w-7 h-7 text-white" aria-hidden="true" /></div>
        <div role="status">
          <h1 className="pg-h2 mb-3">{open ? 'Your shop is open' : "We've got your shop"}</h1>
          <p className="text-gray-600 mb-7">
            {open ? 'Next, add your products and tell us where to send your money.'
              : "We check every new shop, usually within 1 to 2 business days, and we'll email you when yours opens. While you wait, add a logo and tell us where to send your money."}
          </p>
        </div>
        <button onClick={() => navigate('/seller-dashboard?tab=profile')} className="pg-btn w-full">Finish setting up</button>
        <p className="text-center mt-5"><Link to="/shop" className="text-sm text-brand-green-dark" style={{ fontWeight: 600 }}>I'll do it later</Link></p>
      </AuthShell>
    );
  }

  const logIn = (
    <p className="text-center text-sm text-gray-600 mt-5">
      Already have an account? <Link to="/login" className="text-brand-green-dark" style={{ fontWeight: 600 }}>Log in</Link>
    </p>
  );

  // ── Buyer or seller ──────────────────────────────────────────────────────
  if (step === 'role') {
    const card = 'pg-card w-full text-left border-2 border-transparent hover:border-brand-black p-6 flex items-center gap-5 cursor-pointer transition-colors';
    return (
      <AuthShell title="Join the market">
        <Link to="/" className="inline-block mb-10 no-underline"><MsikaLogo size="lg" /></Link>
        <h1 className="pg-h2 mb-6">What brings you here?</h1>
        <div className="flex flex-col gap-4">
          <button onClick={() => { setRole('buyer'); goTo('you'); }} className={card}>
            <ShoppingBag className="w-8 h-8 shrink-0 text-brand-green-dark" aria-hidden="true" />
            <span><span className="pg-h3 block">I want to buy</span><span className="text-gray-600 text-sm block mt-1">Takes a few seconds</span></span>
          </button>
          <button onClick={() => { setRole('seller'); goTo('you'); }} className={card}>
            <Store className="w-8 h-8 shrink-0 text-brand-green-dark" aria-hidden="true" />
            <span><span className="pg-h3 block">I want to sell</span><span className="text-gray-600 text-sm block mt-1">Free, and takes about a minute</span></span>
          </button>
        </div>
        {logIn}
      </AuthShell>
    );
  }

  // ── Questions ────────────────────────────────────────────────────────────
  const steps = hadAccount ? STEPS.seller.slice(2) : STEPS[role];
  const at = steps.indexOf(step);
  const back = step === 'you' ? (asked ? null : () => goTo('role'))
    : step === 'code' ? () => goTo('you')
    : step === 'contact' ? () => goTo('shop')
    : null; // the account already exists by the shop step

  return (
    <AuthShell title="Join the market">
      <div className="flex items-center gap-4 mb-8 min-h-11">
        {back && (
          <button type="button" onClick={back} disabled={busy} aria-label="Back" className="w-11 h-11 rounded-xl border-2 border-brand-black bg-white flex items-center justify-center cursor-pointer hover:bg-gray-50 transition-colors shrink-0">
            <ChevronLeft className="w-4 h-4 text-gray-900" />
          </button>
        )}
        <div className="flex gap-1.5" role="img" aria-label={`Step ${at + 1} of ${steps.length}`}>
          {steps.map((s, i) => <div key={s} className={`h-1 rounded-full ${i <= at ? 'bg-brand-green' : 'bg-gray-200'}`} style={{ width: 28 }} />)}
        </div>
      </div>

      {step === 'code' ? <CodeStep email={email} onCode={onCode} onChangeEmail={() => goTo('you')} /> : (
        <form noValidate onSubmit={next} key={step}>
          {step === 'you' && <>
            <h1 className="pg-h2 mb-3">{role === 'seller' ? "Let's open your shop" : 'Create your account'}</h1>
            <p className="text-gray-600 mb-7">No password needed. We'll email you a code.</p>
            <div className="flex flex-col gap-5">
              <TextField label="Your name" autoComplete="name" autoFocus icon={User} value={form.name} error={errors.name} onChange={v => set({ name: v })} />
              <TextField label="Email address" type="email" autoComplete="email" icon={Mail} value={form.email} error={errors.email} onChange={v => set({ email: v })} />
            </div>
          </>}

          {step === 'shop' && <>
            <h1 className="pg-h2 mb-3">About your shop</h1>
            <p className="text-gray-600 mb-7">You can change these later.</p>
            <div className="flex flex-col gap-5">
              <TextField label="Shop name" autoComplete="organization" autoFocus maxLength={60} icon={Store} value={form.shop} error={errors.shop} onChange={v => set({ shop: v })} />
              <SelectField label="What do you mostly sell?" placeholder="Choose a category" options={categories.map(c => c.name)} value={form.category} error={errors.category} onChange={v => set({ category: v })} />
            </div>
          </>}

          {step === 'contact' && <>
            <h1 className="pg-h2 mb-3">How do buyers reach you?</h1>
            <p className="text-gray-600 mb-7">They'll message you on WhatsApp about orders.</p>
            <div className="flex flex-col gap-5">
              <div role="group" aria-labelledby="wa-label">
                <p id="wa-label" className="text-sm text-gray-700 mb-1.5" style={{ fontWeight: 600 }}>WhatsApp number</p>
                <PhoneInput code={form.waCode} onCodeChange={v => set({ waCode: v })} number={form.wa} onNumberChange={v => set({ wa: v })} error={!!errors.wa} inputClassName="py-3" />
                {errors.wa && <p className="text-sm text-red-600 mt-1">{errors.wa}</p>}
              </div>
              <SelectField label="City" placeholder="Choose your city" options={ZIM_CITIES} value={form.city} error={errors.city} onChange={v => set({ city: v })} />
              <div>
                <label className="flex items-start gap-3 text-sm text-gray-700 cursor-pointer">
                  <input type="checkbox" checked={form.agreed} onChange={e => set({ agreed: e.target.checked })} className="w-5 h-5 shrink-0 accent-brand-green-dark" />
                  <span>I'm 18 or older and agree to the <Link to="/terms" target="_blank" className="text-brand-green-dark underline underline-offset-2">Seller Terms and Privacy Policy</Link>.</span>
                </label>
                {errors.agreed && <p className="text-sm text-red-600 mt-1">{errors.agreed}</p>}
              </div>
            </div>
          </>}

          <button type="submit" disabled={busy} className="pg-btn w-full mt-7">
            {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> One moment…</> : step === 'you' ? 'Email me a code' : step === 'shop' ? 'Continue' : 'Send my shop'}
          </button>
          {step === 'you' && logIn}
        </form>
      )}
    </AuthShell>
  );
}
