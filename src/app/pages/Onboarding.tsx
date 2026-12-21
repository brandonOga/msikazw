import React, { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { OTPInput } from 'input-otp';
import {
  AlertCircle, Building2, Check, ImagePlus, Loader2, Search, ShoppingBag, Store, User, Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../context/StoreContext';
import { MsikaLogo } from '../components/MsikaLogo';
import { PhoneInput, joinPhone, splitPhone } from '../components/PhoneInput';
import { useCategories } from '../../lib/categories';
import { sendSignUpCode } from '../../lib/db/auth';
import { useSiteSettings } from '../../lib/siteSettings';
import { uploadSellerImage } from '../../lib/storage';
import { isSupabaseConfigured } from '../../lib/supabase';
import '../../styles/signup.css';

// ─── Steps ────────────────────────────────────────────────────────────────────
// The email is confirmed first, so everything after it belongs to a real account:
// pictures can upload, and a seller who stops halfway can pick up where they left off.
type Role = 'buyer' | 'seller';
type Step = 'account' | 'code' | 'shop' | 'sell' | 'reach' | 'paid' | 'look' | 'check';

const STEP_NAME: Record<Step, string> = {
  account: 'Your account', code: 'Confirm your email', shop: 'Your shop', sell: 'What you sell',
  reach: 'Where to find you', paid: 'Getting paid', look: 'Logo and cover', check: 'Check and send',
};
const SHOP_STEPS: Step[] = ['shop', 'sell', 'reach', 'paid', 'look', 'check'];

const BUSINESS_TYPES = [
  { value: 'Individual Seller', Icon: User, note: 'Just me' },
  { value: 'Small Business', Icon: Store, note: 'A shop or stall' },
  { value: 'Partnership', Icon: Users, note: 'Two or more owners' },
  { value: 'Registered Company', Icon: Building2, note: 'Officially registered' },
];
const ZIM_CITIES = ['Harare', 'Bulawayo', 'Mutare', 'Gweru', 'Masvingo', 'Chitungwiza', 'Other'];
const RESEND_SECONDS = 30;
const DESCRIPTION_MIN = 20;

const EMPTY = {
  name: '', email: '', password: '', city: '', phoneCode: '+263', phone: '',
  businessName: '', businessType: '', category: '', description: '',
  waCode: '+263', wa: '', address: '',
  payCode: '+263', pay: '', bankName: '', bankAccount: '',
};
type Form = typeof EMPTY;
type Errors = Partial<Record<keyof Form, string>>;

// ─── Saved answers ────────────────────────────────────────────────────────────
// Shop answers only: never the password or anything about payments.
const DRAFT_KEY = 'msika_seller_draft';
const DRAFT_FIELDS = ['businessName', 'businessType', 'category', 'description', 'waCode', 'wa', 'address'] as const;

function readDraft(userId?: string): { form: Partial<Form>; step: Step } | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    if (!d || !userId || d.userId !== userId || !SHOP_STEPS.includes(d.step)) return null;
    // Payment details aren't kept, so never resume past that step
    const step = SHOP_STEPS.indexOf(d.step) > SHOP_STEPS.indexOf('paid') ? 'paid' : d.step;
    return { form: d.form, step };
  } catch { return null; }
}

// ─── Pieces ───────────────────────────────────────────────────────────────────
function Field({ label, hint, error, children }: {
  label: string; hint?: string; error?: string;
  children: (p: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="pg-form-row">
      <span><label htmlFor={id}>{label}</label>{hint && <small> {hint}</small>}</span>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-e` : undefined })}
      {error && <em id={`${id}-e`}>{error}</em>}
    </div>
  );
}

function PhoneField({ label, error, code, number, onCode, onNumber }: {
  label: string; error?: string; code: string; number: string; onCode: (v: string) => void; onNumber: (v: string) => void;
}) {
  const id = useId();
  return (
    <div className="pg-form-row" role="group" aria-labelledby={id}>
      <span id={id}>{label}</span>
      <PhoneInput code={code} number={number} onCodeChange={onCode} onNumberChange={onNumber} error={!!error} inputClassName="min-h-12" />
      {error && <em>{error}</em>}
    </div>
  );
}

function Upload({ title, note, url, wide, onFile }: {
  title: string; note: string; url: string; wide?: boolean; onFile: (f: File | null) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const pick = async (f: File | null) => { setBusy(true); await onFile(f); setBusy(false); };
  return (
    <div>
      <label className={`sg-upload${wide ? ' is-wide' : ''}`}>
        <span>{busy ? <Loader2 className="animate-spin" /> : url ? <img src={url} alt="" /> : <ImagePlus aria-hidden="true" />}</span>
        <span><b>{url ? `Change ${title.toLowerCase()}` : `Add a ${title.toLowerCase()}`}</b><small>{busy ? 'Uploading…' : note}</small></span>
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" disabled={busy}
          onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) pick(f); }} />
      </label>
      {url && !busy && <button type="button" className="sg-link mt-2 text-sm" onClick={() => pick(null)}>Remove {title.toLowerCase()}</button>}
    </div>
  );
}

/** The white card, with the logo and progress above it and Back / Continue along the bottom. */
function Card({ stepKey, progress, title, sub, children, onSubmit, onBack, cta, busy, disabled, under }: {
  stepKey: string; progress?: { at: number; of: number; name: string };
  title: string; sub: React.ReactNode; children?: React.ReactNode;
  onSubmit?: () => void; onBack?: () => void; cta?: string; busy?: boolean; disabled?: boolean; under?: React.ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(stepKey);
  // Each new question starts at the top, and screen readers hear it
  useEffect(() => {
    if (shown.current === stepKey) return;
    shown.current = stepKey;
    window.scrollTo({ top: 0 });
    if (stepKey !== 'code') heading.current?.focus({ preventScroll: true });
  }, [stepKey]);
  return (
    <div className="pg sg">
      <Link to="/" className="sg-logo"><MsikaLogo size="lg" /></Link>
      {progress && (
        <div className="sg-progress">
          <p><span>Step {progress.at} of {progress.of}</span><b>{progress.name}</b></p>
          <div className="sg-bar" aria-hidden="true">
            {Array.from({ length: progress.of }, (_, i) => <i key={i} className={i < progress.at ? 'is-done' : ''} />)}
          </div>
        </div>
      )}
      <form className="sg-card" noValidate onSubmit={e => { e.preventDefault(); if (!busy && !disabled) onSubmit?.(); }}>
        <div className="sg-body" key={stepKey}>
          <div>
            <h1 className="sg-title" ref={heading} tabIndex={-1}>{title}</h1>
            <p className="sg-sub">{sub}</p>
          </div>
          {children}
        </div>
        {(onBack || cta) && (
          <div className="sg-foot">
            {onBack && <button type="button" className="pg-btn pg-btn-line pg-btn-sm" onClick={onBack} disabled={busy}>Back</button>}
            {cta && <button type="submit" className="pg-btn pg-btn-sm" disabled={busy || disabled}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}{cta}</button>}
          </div>
        )}
      </form>
      {under && <p className="sg-under">{under}</p>}
    </div>
  );
}

function Done({ title, sub, cta, onClick }: { title: string; sub: string; cta: string; onClick: () => void }) {
  return (
    <div className="pg sg">
      <Link to="/" className="sg-logo"><MsikaLogo size="lg" /></Link>
      <div className="sg-card">
        <div className="sg-body sg-done">
          <Check aria-hidden="true" />
          <div role="status"><h1 className="sg-title">{title}</h1><p className="sg-sub">{sub}</p></div>
          <button className="pg-btn" onClick={onClick}>{cta}</button>
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export function Onboarding() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const categories = useCategories();
  const { autoApproveSellers } = useSiteSettings();
  const { user, onboardingStatus, signUpWithCode, updateProfile, submitSellerApplication } = useStore();

  // Fixed when the page opens: signing up partway through mustn't renumber the steps
  const [hadAccount] = useState(!!user);
  const [draft] = useState(() => readDraft(user?.id));
  const asked = params.get('role');
  const [role, setRole] = useState<Role | null>(hadAccount || asked === 'seller' ? 'seller' : asked === 'buyer' ? 'buyer' : null);
  const [step, setStep] = useState<Step>(hadAccount ? draft?.step ?? 'shop' : 'account');
  const [finished, setFinished] = useState(false);
  const [editing, setEditing] = useState(false); // opened from the last step, so go straight back to it

  const [form, setForm] = useState<Form>(() => {
    const [waCode, wa] = user?.phone ? splitPhone(user.phone) : ['+263', ''];
    return { ...EMPTY, name: user?.name ?? '', waCode, wa, ...draft?.form };
  });
  const [errors, setErrors] = useState<Errors>({});
  const set = (patch: Partial<Form>) => {
    setForm(f => ({ ...f, ...patch }));
    setErrors(e => { const n = { ...e }; for (const k of Object.keys(patch)) delete n[k as keyof Form]; return n; });
  };

  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [find, setFind] = useState('');
  const [logo, setLogo] = useState('');
  const [banner, setBanner] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [adult, setAdult] = useState(false);

  // ── Code ──
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<{ text: string; exists?: boolean } | null>(null);
  const [sent, setSent] = useState<{ email: string; at: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  const wait = sent ? Math.max(0, Math.ceil(RESEND_SECONDS - (now - sent.at) / 1000)) : 0;
  useEffect(() => {
    if (step !== 'code' || wait === 0) return;
    const t = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(t);
  }, [step, wait, now]);

  // ── Keep shop answers on this device until they're sent ──
  useEffect(() => {
    if (role !== 'seller' || !user?.id || finished || !SHOP_STEPS.includes(step)) return;
    const saved = Object.fromEntries(DRAFT_FIELDS.map(k => [k, form[k]]));
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ userId: user.id, step, form: saved }));
  }, [form, step, role, user?.id, finished]);

  const steps: Step[] = role === 'buyer' ? ['account', 'code'] : hadAccount ? SHOP_STEPS : ['account', 'code', ...SHOP_STEPS];
  const at = steps.indexOf(step);
  const move = (by: 1 | -1) => { setErrors({}); setStep(editing ? 'check' : steps[at + by]); setEditing(false); };

  const email = form.email.trim().toLowerCase();

  // ── Checks for each question ──
  const problems = (): Errors => {
    const e: Errors = {};
    const phoneOk = (n: string) => n.replace(/\D/g, '').length >= 7;
    if (step === 'account') {
      if (!form.name.trim()) e.name = 'Enter your full name';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'Enter a valid email address';
      if (form.password.length < 8) e.password = 'Use at least 8 characters';
      else if (form.password.length > 72) e.password = 'Use 72 characters or fewer';
      if (role === 'buyer') {
        if (!phoneOk(form.phone)) e.phone = 'Enter your phone number';
        if (!form.city) e.city = 'Choose your city';
      }
    }
    if (step === 'shop') {
      if (!form.businessName.trim()) e.businessName = 'Enter your shop name';
      if (!form.businessType) e.businessType = 'Choose one';
    }
    if (step === 'sell') {
      if (!form.category) e.category = 'Choose a category from the list';
      if (form.description.trim().length < DESCRIPTION_MIN) e.description = `Write at least ${DESCRIPTION_MIN} characters`;
    }
    if (step === 'reach') {
      if (!phoneOk(form.wa)) e.wa = 'Enter your WhatsApp number';
      if (!form.address.trim()) e.address = 'Enter your address';
    }
    if (step === 'paid') {
      if (!phoneOk(form.pay)) e.pay = 'Enter your mobile money number';
      if (!!form.bankName.trim() !== !!form.bankAccount.trim()) {
        e[form.bankName.trim() ? 'bankAccount' : 'bankName'] = 'Fill in both, or leave both empty';
      }
    }
    return e;
  };

  const sendCode = async () => {
    setBusy(true);
    const { error } = await sendSignUpCode(email);
    setBusy(false);
    if (error) return error;
    setSent({ email, at: Date.now() });
    setNow(Date.now());
    setCode('');
    setCodeError(null);
    return null;
  };

  const onContinue = async () => {
    const e = problems();
    setErrors(e);
    if (Object.keys(e).length) return;
    // Coming back to fix their name shouldn't cost them a new code
    const stillGood = sent?.email === email && Date.now() - sent.at < 9 * 60_000;
    if (step === 'account' && !stillGood) {
      const error = await sendCode();
      if (error) { setErrors({ email: error }); return; }
    }
    move(1);
  };

  const confirmCode = async (value = code) => {
    if (busy) return;
    if (value.length !== 6) { setCodeError({ text: 'Enter all 6 digits.' }); return; }
    setBusy(true);
    setCodeError(null);
    const { error, exists } = await signUpWithCode({
      email, code: value, password: form.password, name: form.name.trim(),
      phone: form.phone ? joinPhone(form.phoneCode, form.phone) : '',
    });
    if (error) { setBusy(false); setCodeError({ text: error, exists }); setCode(''); return; }
    if (role === 'buyer') await updateProfile({ location: form.city });
    setBusy(false);
    set({ password: '' });
    if (role === 'buyer') setFinished(true); else move(1);
  };

  const upload = (kind: 'logo' | 'banner') => async (file: File | null) => {
    const put = kind === 'logo' ? setLogo : setBanner;
    if (!file) { put(''); return; }
    if (!isSupabaseConfigured) { put(URL.createObjectURL(file)); return; }
    const { url, error } = await uploadSellerImage(user!.id, kind, file);
    if (error || !url) toast.error("That picture didn't upload", { description: error ?? undefined }); else put(url);
  };

  const submit = async () => {
    setBusy(true);
    const whatsapp = joinPhone(form.waCode, form.wa);
    const result = await submitSellerApplication({
      businessName: form.businessName.trim(), businessType: form.businessType, category: form.category,
      description: form.description.trim(), phone: joinPhone(form.payCode, form.pay), whatsapp, city: '',
      address: form.address.trim(), documents: [], logoUrl: logo || undefined, bannerUrl: banner || undefined,
      bankName: form.bankName.trim() || undefined, bankAccount: form.bankAccount.trim() || undefined,
    });
    if (result.success && !user?.phone) await updateProfile({ phone: whatsapp });
    setBusy(false);
    if (!result.success) { toast.error("Your shop wasn't sent", { description: result.error ?? undefined }); return; }
    localStorage.removeItem(DRAFT_KEY);
    setFinished(true);
  };

  // ── Finished ──
  if (finished && role === 'buyer') {
    return <Done title={`Welcome, ${form.name.trim().split(' ')[0]}`} sub="Your account is ready. Have a look at what people near you are selling." cta="Start shopping" onClick={() => navigate('/shop')} />;
  }
  if (finished) {
    const toShop = () => navigate('/seller-dashboard?tab=profile');
    return autoApproveSellers
      ? <Done title={`${form.businessName.trim()} is open`} sub="Add your first product so buyers can find you." cta="Go to my shop" onClick={toShop} />
      : <Done title="We've got your shop" sub="We check every new shop before it opens, usually within 1 to 2 business days. We'll let you know as soon as yours is approved." cta="Go to my dashboard" onClick={toShop} />;
  }

  // ── Already applied ──
  if (hadAccount && onboardingStatus === 'approved') {
    return <Done title="Your shop is already open" sub="Add products and see your orders in your dashboard." cta="Go to my dashboard" onClick={() => navigate('/seller-dashboard')} />;
  }
  if (hadAccount && onboardingStatus === 'pending') {
    return <Done title="We're checking your shop" sub="You've already sent us your details. We'll let you know as soon as your shop is approved." cta="Back to my profile" onClick={() => navigate('/profile')} />;
  }

  const logIn = <>Already have an account? <Link to="/login">Log in</Link></>;

  // ── Buyer or seller ──
  if (!role) {
    return (
      <Card stepKey="role" title="What brings you to Msika?" sub="You can open a shop later, even if you start by buying." under={logIn}>
        <div className="sg-options">
          <button type="button" onClick={() => setRole('buyer')}><ShoppingBag aria-hidden="true" /><span><b>I want to buy</b><small>Shop from sellers across Zimbabwe</small></span></button>
          <button type="button" onClick={() => setRole('seller')}><Store aria-hidden="true" /><span><b>I want to sell</b><small>Open a shop for free</small></span></button>
        </div>
      </Card>
    );
  }

  const common = {
    stepKey: step, progress: { at: at + 1, of: steps.length, name: STEP_NAME[step] }, busy, onSubmit: onContinue,
    cta: editing ? 'Save' : 'Continue',
    // Once the account exists there's no going back to creating it
    onBack: editing || (at > 0 && step !== 'shop') ? () => move(-1) : undefined,
  };

  if (step === 'account') {
    return (
      <Card {...common} title={role === 'seller' ? "First, who's selling?" : 'Tell us about you'}
        sub={role === 'seller' ? "This is the owner's login for the shop. We'll email you a code to confirm it's you." : "We'll email you a code to confirm it's you."}
        onBack={asked ? undefined : () => { setErrors({}); setRole(null); }} under={logIn}>
        <Field label="Full name" error={errors.name}>{p => <input {...p} className="pg-input" autoComplete="name" value={form.name} onChange={e => set({ name: e.target.value })} />}</Field>
        <Field label="Email" error={errors.email}>{p => <input {...p} className="pg-input" type="email" autoComplete="email" value={form.email} onChange={e => set({ email: e.target.value })} />}</Field>
        <Field label="Password" hint="at least 8 characters" error={errors.password}>{p => (
          <div className="sg-pass">
            <input {...p} className="pg-input" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={form.password} onChange={e => set({ password: e.target.value })} />
            <button type="button" onClick={() => setShowPassword(s => !s)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button>
          </div>
        )}</Field>
        {role === 'buyer' && <>
          <PhoneField label="Phone number" error={errors.phone} code={form.phoneCode} number={form.phone} onCode={v => set({ phoneCode: v })} onNumber={v => set({ phone: v })} />
          <Field label="City" error={errors.city}>{p => (
            <select {...p} className="pg-input" value={form.city} onChange={e => set({ city: e.target.value })}>
              <option value="">Choose your city</option>
              {ZIM_CITIES.map(c => <option key={c}>{c}</option>)}
            </select>
          )}</Field>
        </>}
      </Card>
    );
  }

  if (step === 'code') {
    return (
      <Card {...common} title="Check your email" onSubmit={() => confirmCode()} cta="Confirm"
        sub={isSupabaseConfigured
          ? <>We sent a 6-digit code to <b>{email}</b>. It works for 10 minutes.</>
          : <>This is a local preview, so no email was sent to <b>{email}</b>. Type any 6 digits.</>}>
        <OTPInput maxLength={6} value={code} onChange={v => { setCode(v); setCodeError(null); }} onComplete={(v: string) => confirmCode(v)}
          disabled={busy} autoFocus pattern="^\d+$" pasteTransformer={t => t.replace(/\D/g, '')} aria-label="6-digit code" aria-invalid={!!codeError}
          render={({ slots }) => (
            <div className={`sg-code${codeError ? ' is-wrong' : ''}`}>
              {slots.map((s, i) => <div key={i} className={s.isActive ? 'is-active' : ''}>{s.char}</div>)}
            </div>
          )} />
        {codeError && <p className="sg-error" role="alert"><AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" /><span>{codeError.text} {codeError.exists && <Link to="/login">Log in</Link>}</span></p>}
        <p className="sg-hint">
          Nothing yet? Check your spam folder, or{' '}
          <button type="button" className="sg-link" disabled={wait > 0 || busy}
            onClick={async () => { const error = await sendCode(); if (error) setCodeError({ text: error }); else toast.success('New code sent'); }}>
            {wait > 0 ? `send a new code in ${wait}s` : 'send a new code'}
          </button>.
        </p>
      </Card>
    );
  }

  if (step === 'shop') {
    return (
      <Card {...common} title="What's your shop called?" sub="Buyers see this name on everything you sell.">
        <Field label="Shop name" error={errors.businessName}>{p => <input {...p} className="pg-input" autoComplete="organization" maxLength={60} value={form.businessName} onChange={e => set({ businessName: e.target.value })} />}</Field>
        <div className="pg-form-row">
          <span id="sg-type">What kind of seller are you?</span>
          <div className="sg-options sg-options-2" role="group" aria-labelledby="sg-type">
            {BUSINESS_TYPES.map(t => (
              <button key={t.value} type="button" aria-pressed={form.businessType === t.value} onClick={() => set({ businessType: t.value })}>
                <t.Icon aria-hidden="true" /><span><b>{t.value}</b><small>{t.note}</small></span>
              </button>
            ))}
          </div>
          {errors.businessType && <em role="alert">{errors.businessType}</em>}
        </div>
      </Card>
    );
  }

  if (step === 'sell') {
    const q = find.trim().toLowerCase();
    const matches = categories.filter(c => c.name.toLowerCase().includes(q));
    // The one they picked stays at the top, whatever they search for next
    const picked = categories.find(c => c.name === form.category);
    const list = picked ? [picked, ...matches.filter(c => c !== picked)] : matches;
    return (
      <Card {...common} title="What do you sell?" sub="Pick the closest match. You can still list products in other categories.">
        <div className="pg-form-row">
          <Field label="Main category" error={errors.category}>{p => (
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-600" aria-hidden="true" />
              <input {...p} className="pg-input" style={{ paddingLeft: 42 }} placeholder="Search categories" autoComplete="off" value={find} onChange={e => setFind(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && q) { e.preventDefault(); if (matches[0]) { set({ category: matches[0].name }); setFind(''); } } }} />
            </div>
          )}</Field>
          <div className="sg-list" role="group" aria-label="Categories">
            {list.map(c => (
              <button key={c.id} type="button" aria-pressed={form.category === c.name} onClick={() => { set({ category: c.name }); setFind(''); }}>
                <c.Icon aria-hidden="true" />{c.name}{form.category === c.name && <Check aria-hidden="true" />}
              </button>
            ))}
            {matches.length === 0 && <p>Nothing called “{find.trim()}”. Try a simpler word, like “clothing” or “food”.</p>}
          </div>
        </div>
        <Field label="Describe your shop" error={errors.description}>{p => (
          <div>
            <textarea {...p} className="pg-input" rows={3} maxLength={300} value={form.description} onChange={e => set({ description: e.target.value })} />
            <p className="sg-hint sg-row-end"><span>What you make or sell, and why people buy from you</span><span>{form.description.length}/300</span></p>
          </div>
        )}</Field>
      </Card>
    );
  }

  if (step === 'reach') {
    return (
      <Card {...common} title="Where can buyers find you?" sub="Buyers message you on WhatsApp about orders and delivery.">
        <PhoneField label="WhatsApp number" error={errors.wa} code={form.waCode} number={form.wa} onCode={v => set({ waCode: v })} onNumber={v => set({ wa: v })} />
        <Field label="Shop or pick-up address" error={errors.address}>{p => <input {...p} className="pg-input" autoComplete="street-address" value={form.address} onChange={e => set({ address: e.target.value })} />}</Field>
      </Card>
    );
  }

  if (step === 'paid') {
    return (
      <Card {...common} title="How should we pay you?" sub="We send your money here once a buyer has their order.">
        <PhoneField label="Mobile money number" error={errors.pay} code={form.payCode} number={form.pay} onCode={v => set({ payCode: v })} onNumber={v => set({ pay: v })} />
        {form.wa && !form.pay && <button type="button" className="sg-link self-start text-sm" onClick={() => set({ payCode: form.waCode, pay: form.wa })}>Use my WhatsApp number</button>}
        <Field label="Bank name" hint="optional" error={errors.bankName}>{p => <input {...p} className="pg-input" value={form.bankName} onChange={e => set({ bankName: e.target.value })} />}</Field>
        <Field label="Account number" hint="optional" error={errors.bankAccount}>{p => <input {...p} className="pg-input" inputMode="numeric" autoComplete="off" value={form.bankAccount} onChange={e => set({ bankAccount: e.target.value })} />}</Field>
      </Card>
    );
  }

  if (step === 'look') {
    return (
      <Card {...common} title="Make it yours" sub="Shops with a logo are easier to remember. You can add these later too."
        cta={editing ? 'Save' : logo || banner ? 'Continue' : 'Skip for now'}>
        <Upload title="Logo" note="A square picture works best" url={logo} onFile={upload('logo')} />
        <Upload title="Cover photo" note="A wide picture of your shop or products" url={banner} wide onFile={upload('banner')} />
      </Card>
    );
  }

  // ── Check and send ──
  const answers: [string, string, Step][] = [
    ['Shop', `${form.businessName} (${form.businessType.toLowerCase()})`, 'shop'],
    ['Sells', form.category, 'sell'],
    ['About', form.description, 'sell'],
    ['WhatsApp', joinPhone(form.waCode, form.wa), 'reach'],
    ['Address', form.address, 'reach'],
    ['Paid to', [joinPhone(form.payCode, form.pay), form.bankName && `${form.bankName} ${form.bankAccount}`].filter(Boolean).join(', '), 'paid'],
    ['Pictures', [logo && 'Logo', banner && 'Cover photo'].filter(Boolean).join(' and ') || 'None yet', 'look'],
  ];
  return (
    <Card {...common} title="Does this look right?" onSubmit={submit} cta="Send my shop" disabled={!agreed || !adult}
      sub={autoApproveSellers ? 'Your shop opens as soon as you send it.' : "We'll check your shop, then let you know when it's open."}>
      <dl className="sg-answers">
        {answers.map(([label, value, to]) => (
          <div key={label}>
            <dt>{label}</dt><dd>{value}</dd>
            <button type="button" className="sg-link" aria-label={`Change ${label.toLowerCase()}`} onClick={() => { setEditing(true); setStep(to); }}>Change</button>
          </div>
        ))}
      </dl>
      <label className="sg-check"><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} /><span>I agree to the <Link to="/terms" target="_blank">Seller Terms and Privacy Policy</Link>.</span></label>
      <label className="sg-check"><input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)} /><span>I'm 18 or older, and these details are true.</span></label>
    </Card>
  );
}
