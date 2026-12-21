import React, { useState, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router';
import {
  User, Store, ShoppingBag, ChevronRight, ChevronLeft, Loader2,
  Mail, Lock, MapPin, AlertCircle, Upload, X, Check, MailCheck, RefreshCw,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useCategories } from '../../lib/categories';
import { toast } from 'sonner';
import { uploadSellerImage } from '../../lib/storage';
import { sendSignUpCode } from '../../lib/db/auth';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { PhoneInput, joinPhone } from '../components/PhoneInput';
import { MsikaLogo } from '../components/MsikaLogo';
import { AuthShell } from '../components/page';

// ─── Types ────────────────────────────────────────────────────────────────────
type Role = 'buyer' | 'seller';
type Step = 'splash' | 'role' | 'form' | 'branding' | 'review' | 'otp' | 'success' | 'pending';

interface BuyerFormData {
  name: string; email: string; password: string; confirmPassword: string;
  phone: string; location: string;
}
interface SellerFormData {
  name: string; email: string; password: string; confirmPassword: string;
  businessName: string; businessType: string; category: string; description: string;
  ecocashPhone: string; whatsapp: string; address: string;
  bankName: string; bankAccount: string;
}

const BUSINESS_TYPES = ['Individual Seller', 'Small Business', 'Partnership', 'Registered Company'];
const ZIM_CITIES = ['Harare', 'Bulawayo', 'Mutare', 'Gweru', 'Masvingo', 'Chitungwiza', 'Other'];

// Buyer flow: role → form → otp. Seller flow: role → form → branding → review → otp.
const BUYER_DOTS: Record<Step, number> = { splash: -1, role: 0, form: 1, branding: -1, review: -1, otp: 2, success: -1, pending: -1 };
const SELLER_DOTS: Record<Step, number> = { splash: -1, role: 0, form: 1, branding: 2, review: 3, otp: 4, success: -1, pending: -1 };

// ─── Shared field atoms ─────────────────────────────────────────────────────
function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="flex items-center gap-1 text-sm text-red-500 mt-1"><AlertCircle className="w-3 h-3 shrink-0" /> {msg}</p>;
}

function InputField({
  label, value, onChange, placeholder, type = 'text', icon: Icon, error, required, disabled, full,
}: {
  label: string; value: string; onChange: (v: string) => void; placeholder: string; type?: string;
  icon?: React.ElementType; error?: string; required?: boolean; disabled?: boolean; full?: boolean;
}) {
  return (
    <div className={full ? 'sm:col-span-2' : undefined}>
      <label className="block text-sm text-gray-700 mb-1.5" style={{ fontWeight: 600 }}>
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <div className={`flex items-center gap-2 bg-white rounded-xl px-3 py-3 border-2 transition-all ${
        error ? 'border-red-400 bg-red-50/30' : 'border-gray-200 focus-within:border-brand-black focus-within:bg-white'
      }`}>
        {Icon && <Icon className="w-4 h-4 text-gray-500 shrink-0" />}
        <input
          type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
          disabled={disabled}
          className="flex-1 bg-transparent border-none outline-none text-sm text-gray-900 placeholder-gray-400 disabled:text-gray-500"
        />
      </div>
      <FieldError msg={error} />
    </div>
  );
}

function PasswordField({
  label, value, onChange, placeholder, error,
}: { label: string; value: string; onChange: (v: string) => void; placeholder: string; error?: string }) {
  return (
    <div>
      <label className="block text-sm text-gray-700 mb-1.5" style={{ fontWeight: 600 }}>{label} *</label>
      <div className={`flex items-center gap-2 bg-white rounded-xl px-3 py-3 border-2 transition-all ${error ? 'border-red-400' : 'border-gray-200 focus-within:border-brand-black'}`}>
        <Lock className="w-4 h-4 text-gray-500 shrink-0" />
        <input type="password" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className="flex-1 bg-transparent border-none outline-none text-sm text-gray-900" />
      </div>
      <FieldError msg={error} />
    </div>
  );
}

function SelectField({
  label, value, onChange, options, error, required, placeholder, full,
}: {
  label: string; value: string; onChange: (v: string) => void; options: string[];
  error?: string; required?: boolean; placeholder?: string; full?: boolean;
}) {
  return (
    <div className={full ? 'sm:col-span-2' : undefined}>
      <label className="block text-sm text-gray-700 mb-1.5" style={{ fontWeight: 600 }}>
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <select
        value={value} onChange={e => onChange(e.target.value)}
        className={`w-full px-3 py-3 rounded-xl border-2 text-sm outline-none transition-all appearance-none bg-white cursor-pointer ${
          error ? 'border-red-400' : 'border-gray-200 focus:border-brand-black'
        } ${value ? 'text-gray-900' : 'text-gray-500'}`}
      >
        <option value="">{placeholder || 'Select…'}</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
      <FieldError msg={error} />
    </div>
  );
}

// ─── Section label (groups fields for quick scanning) ──────────────────────
function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="pg-h3 mb-5">{children}</h3>
  );
}

// ─── Back button + progress dots ────────────────────────────────────────────
function StepHeader({ onBack, activeDot, totalDots }: { onBack: () => void; activeDot: number; totalDots: number }) {
  return (
    <div className="flex items-center gap-4 mb-6">
      <button onClick={onBack} aria-label="Back" className="w-11 h-11 rounded-xl border-2 border-brand-black bg-white flex items-center justify-center cursor-pointer hover:bg-gray-50 transition-colors shrink-0">
        <ChevronLeft className="w-4 h-4 text-gray-900" />
      </button>
      <div className="flex gap-1.5">
        {Array.from({ length: totalDots }, (_, i) => (
          <div key={i} className="h-1 rounded-full" style={{ width: 28, background: i <= activeDot ? 'var(--color-brand-green)' : 'var(--color-gray-200)' }} />
        ))}
      </div>
    </div>
  );
}

// ─── Logo/banner upload box ─────────────────────────────────────────────────
function BrandingUploadBox({
  label, hint, url, uploading, onUpload,
}: {
  label: string; hint: string; url: string | null; uploading: boolean;
  onUpload: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) onUpload(file);
  }, [onUpload]);

  return (
    <div>
      <label className="block text-sm text-gray-700 mb-1.5" style={{ fontWeight: 600 }}>{label}</label>
      {url ? (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-brand-green bg-green-50">
          <div className="w-8 h-8 rounded-lg bg-brand-green flex items-center justify-center shrink-0">
            <Check className="w-4 h-4 text-white" />
          </div>
          <p className="flex-1 text-sm text-brand-green truncate" style={{ fontWeight: 600 }}>Added — tap to remove</p>
          <button onClick={() => onUpload(null as unknown as File)} className="p-1 rounded-lg hover:bg-red-50 text-gray-500 hover:text-red-500 transition-colors border-none bg-transparent cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : uploading ? (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-gray-200 bg-gray-50">
          <Loader2 className="w-4 h-4 text-gray-600 animate-spin" />
          <p className="text-sm text-gray-600">Uploading…</p>
        </div>
      ) : (
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className="flex flex-col items-center justify-center gap-2 px-4 py-6 rounded-xl border-2 border-dashed cursor-pointer transition-all"
          style={{ borderColor: dragging ? 'var(--color-brand-green)' : 'var(--color-gray-200)', background: dragging ? 'color-mix(in srgb, var(--color-brand-green) 4%, transparent)' : '#fafafa' }}
        >
          <Upload className="w-5 h-5 text-gray-500" />
          <p className="text-sm text-gray-600">{hint}</p>
        </div>
      )}
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={e => {
        const file = e.target.files?.[0];
        if (file) onUpload(file);
      }} />
    </div>
  );
}

// ─── Shell ──────────────────────────────────────────────────────────────────
function Shell({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <AuthShell title="Join the market" wide={wide}>{children}</AuthShell>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export function Onboarding() {
  const categories = useCategories();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, onboardingStatus, signUpWithCode, updateProfile, submitSellerApplication } = useStore();

  const alreadyAuthed = !!user;
  const [role, setRole] = useState<Role>(searchParams.get('role') === 'seller' ? 'seller' : 'buyer');
  const [step, setStep] = useState<Step>(() => {
    if (alreadyAuthed) {
      if (onboardingStatus === 'pending' || onboardingStatus === 'approved') return 'pending';
      return 'form'; // existing buyer upgrading to seller — straight to the business form
    }
    return searchParams.get('role') ? 'form' : 'splash';
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [buyerForm, setBuyerForm] = useState<BuyerFormData>({
    name: '', email: '', password: '', confirmPassword: '', phone: '', location: '',
  });
  const [sellerForm, setSellerForm] = useState<SellerFormData>({
    name: user?.name || '', email: '', password: '', confirmPassword: '',
    businessName: '', businessType: '', category: '', description: '',
    ecocashPhone: user?.phone || '', whatsapp: user?.phone || '', address: '',
    bankName: '', bankAccount: '',
  });
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  // Pictures picked before the account exists, uploaded once it does
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [logoUploading, setLogoUploading] = useState(false);
  const [bannerUploading, setBannerUploading] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [agreedAge, setAgreedAge] = useState(false);

  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [resending, setResending] = useState(false);
  const pendingEmail = (role === 'seller' ? sellerForm.email : buyerForm.email).trim().toLowerCase();
  const codeSent = useRef<{ email: string; at: number } | null>(null);

  const [bPhoneCode, setBPhoneCode] = useState('+263');
  const [bPhoneNumber, setBPhoneNumber] = useState('');
  const [ecoCode, setEcoCode] = useState('+263');
  const [ecoNumber, setEcoNumber] = useState('');
  const [waCode, setWaCode] = useState('+263');
  const [waNumber, setWaNumber] = useState('');

  const goTo = (s: Step) => { setStep(s); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const dots = role === 'seller' ? SELLER_DOTS : BUYER_DOTS;
  const totalDots = role === 'seller' ? 5 : 3;

  // ── Validation ────────────────────────────────────────────────────────────
  const validateBuyerForm = () => {
    const e: Record<string, string> = {};
    if (!buyerForm.name.trim()) e.name = 'Full name is required';
    if (!buyerForm.email.trim()) e.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerForm.email.trim())) e.email = 'Enter a valid email address';
    if (!buyerForm.password) e.password = 'Password is required';
    else if (buyerForm.password.length < 8) e.password = 'Password must be at least 8 characters';
    if (buyerForm.password !== buyerForm.confirmPassword) e.confirmPassword = 'Passwords do not match';
    if (!bPhoneNumber.trim()) e.phone = 'Phone number is required';
    if (!buyerForm.location) e.location = 'Select your city';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateSellerForm = () => {
    const e: Record<string, string> = {};
    if (!alreadyAuthed) {
      if (!sellerForm.name.trim()) e.name = 'Full name is required';
      if (!sellerForm.email.trim()) e.email = 'Email is required';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sellerForm.email.trim())) e.email = 'Enter a valid email address';
      if (!sellerForm.password) e.password = 'Password is required';
      else if (sellerForm.password.length < 8) e.password = 'Password must be at least 8 characters';
      if (sellerForm.password !== sellerForm.confirmPassword) e.confirmPassword = 'Passwords do not match';
    }
    if (!sellerForm.businessName.trim()) e.businessName = 'Store name is required';
    if (!sellerForm.businessType) e.businessType = 'Select a business type';
    if (!sellerForm.category) e.category = 'Select a category';
    if (!sellerForm.description.trim()) e.description = 'Description is required';
    else if (sellerForm.description.trim().length < 20) e.description = 'Please write at least 20 characters';
    if (!ecoNumber.trim()) e.ecocashPhone = 'Mobile money number is required';
    if (!waNumber.trim()) e.whatsapp = 'WhatsApp number is required';
    if (!sellerForm.address.trim()) e.address = 'Business address is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // ── Step handlers ─────────────────────────────────────────────────────────
  const handleFormNext = () => {
    if (role === 'buyer') {
      if (!validateBuyerForm()) return;
      setBuyerForm(f => ({ ...f, phone: joinPhone(bPhoneCode, bPhoneNumber) }));
      handleCredentialsSubmit();
      return;
    }
    if (!validateSellerForm()) return;
    setSellerForm(f => ({ ...f, ecocashPhone: joinPhone(ecoCode, ecoNumber), whatsapp: joinPhone(waCode, waNumber) }));
    goTo('branding');
  };

  // Buyers have nothing left to collect after the single form, so their code
  // goes out now. Sellers get theirs at the end of review.
  const createAccount = (code: string) => {
    const data = role === 'buyer' ? buyerForm : sellerForm;
    const phone = role === 'buyer' ? joinPhone(bPhoneCode, bPhoneNumber) : joinPhone(ecoCode, ecoNumber);
    return signUpWithCode({ email: pendingEmail, code, password: data.password, name: data.name.trim(), phone });
  };

  const finishSignUp = async () => {
    if (role === 'seller') { await submitApplication(); return; }
    await updateProfile({ location: buyerForm.location });
    goTo('success');
  };

  const handleCredentialsSubmit = async () => {
    // The local preview has no real accounts, so there is no code to send
    if (!isSupabaseConfigured) { await createAccount(''); await finishSignUp(); return; }
    // Going back to fix a detail shouldn't need a new code
    const last = codeSent.current;
    if (last?.email === pendingEmail && Date.now() - last.at < 9 * 60_000) { goTo('otp'); return; }
    setLoading(true);
    const { error } = await sendSignUpCode(pendingEmail);
    setLoading(false);
    if (error) { toast.error('Sign up failed', { description: error }); return; }
    codeSent.current = { email: pendingEmail, at: Date.now() };
    setOtp('');
    setOtpError('');
    goTo('otp');
  };

  const handleReviewSubmit = async () => {
    if (!agreedTerms || !agreedAge) return;
    await handleCredentialsSubmit();
  };

  // Already-authenticated buyer upgrading to seller — no signup step at all.
  const handleUpgradeSubmit = async () => {
    if (!agreedTerms || !agreedAge) return;
    await submitApplication();
  };

  const uploadHeld = async (kind: 'logo' | 'banner', file: File | null, url: string | null) => {
    if (!file || !isSupabaseConfigured) return url;
    const { data } = await supabase.auth.getUser();
    if (!data.user) return null;
    const saved = await uploadSellerImage(data.user.id, kind, file);
    if (!saved.error && saved.url) {
      if (kind === 'logo') { setLogoUrl(saved.url); setLogoFile(null); } else { setBannerUrl(saved.url); setBannerFile(null); }
      return saved.url;
    }
    toast.error(`Your ${kind} didn't upload`, { description: 'You can add it later from your store settings.' });
    return null;
  };

  const submitApplication = async () => {
    setLoading(true);
    const [logo, banner] = await Promise.all([uploadHeld('logo', logoFile, logoUrl), uploadHeld('banner', bannerFile, bannerUrl)]);
    const result = await submitSellerApplication({
      businessName: sellerForm.businessName,
      businessType: sellerForm.businessType,
      category: sellerForm.category,
      phone: sellerForm.ecocashPhone,
      whatsapp: sellerForm.whatsapp,
      city: '',
      address: sellerForm.address,
      description: sellerForm.description,
      documents: [],
      logoUrl: logo ?? undefined,
      bannerUrl: banner ?? undefined,
      bankName: sellerForm.bankName || undefined,
      bankAccount: sellerForm.bankAccount || undefined,
    });
    setLoading(false);
    if (!result.success) { toast.error(result.error || 'Failed to submit seller application.'); return; }
    goTo('success');
  };

  const handleVerifyOtp = async () => {
    if (otp.length !== 6) { setOtpError('Enter the 6-digit code from your email'); return; }
    // The code already worked but sending the shop failed: just try that again
    if (alreadyAuthed) { await finishSignUp(); return; }
    setLoading(true);
    setOtpError('');
    const { error } = await createAccount(otp);
    setLoading(false);
    if (error) { setOtpError(error); return; }
    await finishSignUp();
  };

  const handleResendEmail = async () => {
    setResending(true);
    setOtp('');
    setOtpError('');
    const { error } = await sendSignUpCode(pendingEmail);
    setResending(false);
    if (error) { toast.error('Could not resend code', { description: error }); return; }
    codeSent.current = { email: pendingEmail, at: Date.now() };
    toast.success('Code resent!', { description: `Check your inbox at ${pendingEmail}` });
  };

  const handleLogoUpload = async (file: File | null) => {
    if (!file) { setLogoUrl(null); setLogoFile(null); return; }
    if (alreadyAuthed && user) {
      setLogoUploading(true);
      const { url, error } = await uploadSellerImage(user.id, 'logo', file);
      setLogoUploading(false);
      if (error || !url) { toast.error(error ?? 'Failed to upload logo'); return; }
      setLogoUrl(url);
    } else {
      // Not authenticated yet (account is created later, at review) — hold the
      // file locally as a preview only; it gets uploaded once signup succeeds.
      setLogoFile(file);
      setLogoUrl(URL.createObjectURL(file));
    }
  };
  const handleBannerUpload = async (file: File | null) => {
    if (!file) { setBannerUrl(null); setBannerFile(null); return; }
    if (alreadyAuthed && user) {
      setBannerUploading(true);
      const { url, error } = await uploadSellerImage(user.id, 'banner', file);
      setBannerUploading(false);
      if (error || !url) { toast.error(error ?? 'Failed to upload cover photo'); return; }
      setBannerUrl(url);
    } else {
      setBannerFile(file);
      setBannerUrl(URL.createObjectURL(file));
    }
  };

  const backFromForm = () => goTo('role');
  const backFromOtp = () => goTo(role === 'seller' ? 'review' : 'form');

  // ── Already pending/approved ────────────────────────────────────────────
  if (step === 'pending') {
    return (
      <Shell>
        <div className="text-center">
          <div className="mx-auto w-14 h-14 rounded-full bg-green-50 flex items-center justify-center mb-4" style={{ border: '3px solid var(--color-brand-green)' }}>
            <Store className="w-7 h-7 text-brand-green" />
          </div>
          <h2 className="pg-h2 mb-2">
            {onboardingStatus === 'approved' ? "You're already a seller!" : 'Application already submitted'}
          </h2>
          <p className="text-sm text-gray-600 mb-6">
            {onboardingStatus === 'approved'
              ? 'Your store is live on Msika.'
              : 'Your seller application is under review. We\'ll notify you once it\'s approved.'}
          </p>
          <button
            onClick={() => navigate(onboardingStatus === 'approved' ? '/seller-dashboard' : '/profile')}
            className="pg-btn w-full"
          >
            {onboardingStatus === 'approved' ? 'Go to my dashboard' : 'Back to profile'}
          </button>
        </div>
      </Shell>
    );
  }

  // ── Splash ───────────────────────────────────────────────────────────────
  if (step === 'splash') {
    return (
      <Shell wide>
        <div className="text-center py-10">
          <div className="flex justify-center mb-5">
            <MsikaLogo size="xl" />
          </div>
          <p className="text-sm text-gray-600 mt-3 max-w-xs mx-auto">Buy and sell with people in your community.</p>
          <button onClick={() => goTo('role')} className="pg-btn mt-8">
            Get started
          </button>
          <p className="text-sm text-gray-600 mt-4">
            Already have an account? <Link to="/login" className="text-brand-green" style={{ fontWeight: 600 }}>Log in</Link>
          </p>
        </div>
      </Shell>
    );
  }

  // ── Role select ──────────────────────────────────────────────────────────
  if (step === 'role') {
    return (
      <Shell wide>
        <StepHeader onBack={() => goTo('splash')} activeDot={dots.role} totalDots={totalDots} />
        <h2 className="pg-h2 mb-3">Join Msika</h2>
        <p className="text-sm text-gray-600 mb-7">How would you like to get started?</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            onClick={() => { setRole('buyer'); goTo('form'); }}
            className="pg-card text-left border-2 border-transparent hover:border-brand-black p-7 flex flex-col gap-5 cursor-pointer transition-colors"
          >
            <ShoppingBag className="w-8 h-8 text-brand-green-dark" aria-hidden="true" />
            <div>
              <p className="pg-h3">I'm a buyer</p>
              <p className="text-gray-600 text-sm mt-1">Browse and buy from local sellers</p>
            </div>
          </button>
          <button
            onClick={() => { setRole('seller'); goTo('form'); }}
            className="pg-card text-left border-2 border-transparent hover:border-brand-black p-7 flex flex-col gap-5 cursor-pointer transition-colors"
          >
            <Store className="w-8 h-8 text-brand-green-dark" aria-hidden="true" />
            <div>
              <p className="pg-h3">I'm a seller</p>
              <p className="text-gray-600 text-sm mt-1">List products and reach buyers nearby</p>
            </div>
          </button>
        </div>
      </Shell>
    );
  }

  // ── Form step ────────────────────────────────────────────────────────────
  if (step === 'form') {
    if (role === 'buyer') {
      return (
        <Shell>
          <StepHeader onBack={backFromForm} activeDot={dots.form} totalDots={totalDots} />
          <h2 className="pg-h2 mb-3">Tell us about you</h2>
          <p className="text-sm text-gray-600 mb-7">Just the basics to get you browsing.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-7">
            <InputField full label="Full name" value={buyerForm.name} onChange={v => setBuyerForm(f => ({ ...f, name: v }))} placeholder="Tendai Moyo" icon={User} error={errors.name} required />
            <InputField full label="Email address" value={buyerForm.email} onChange={v => setBuyerForm(f => ({ ...f, email: v }))} placeholder="tendai@email.com" type="email" icon={Mail} error={errors.email} required />
            <PasswordField label="Password" value={buyerForm.password} onChange={v => setBuyerForm(f => ({ ...f, password: v }))} placeholder="Min. 8 characters" error={errors.password} />
            <InputField label="Confirm password" value={buyerForm.confirmPassword} onChange={v => setBuyerForm(f => ({ ...f, confirmPassword: v }))} placeholder="Repeat password" type="password" icon={Lock} error={errors.confirmPassword} required />
            <div className="min-w-0">
              <label className="block text-sm text-gray-700 mb-1.5" style={{ fontWeight: 600 }}>Phone number *</label>
              <PhoneInput code={bPhoneCode} onCodeChange={setBPhoneCode} number={bPhoneNumber} onNumberChange={setBPhoneNumber} error={!!errors.phone} inputClassName="rounded-xl py-3" selectClassName="rounded-xl py-3" />
              <FieldError msg={errors.phone} />
            </div>
            <SelectField label="Location" value={buyerForm.location} onChange={v => setBuyerForm(f => ({ ...f, location: v }))} options={ZIM_CITIES} error={errors.location} required placeholder="Select your city" />
          </div>
          <button onClick={handleFormNext} disabled={loading} className="pg-btn">
            {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Creating account…</> : <>Continue <ChevronRight className="w-4 h-4" /></>}
          </button>
        </Shell>
      );
    }

    // Seller form
    return (
      <Shell wide>
        <StepHeader onBack={backFromForm} activeDot={dots.form} totalDots={totalDots} />
        <h2 className="pg-h2 mb-3">Set up your store</h2>
        <p className="text-sm text-gray-600">We verify every seller to keep Msika trustworthy.</p>
        <p className="text-sm text-brand-green mt-1 mb-7" style={{ fontWeight: 700 }}>Free store setup · Payout in 24h</p>

        <div className="flex flex-col gap-12 mb-10">

          {!alreadyAuthed && (
            <div>
              <SectionLabel>Your account</SectionLabel>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <InputField label="Owner's full name" value={sellerForm.name} onChange={v => setSellerForm(f => ({ ...f, name: v }))} placeholder="Tendai Moyo" icon={User} error={errors.name} required />
                <InputField label="Email address" value={sellerForm.email} onChange={v => setSellerForm(f => ({ ...f, email: v }))} placeholder="tendai@email.com" type="email" icon={Mail} error={errors.email} required />
                <PasswordField label="Password" value={sellerForm.password} onChange={v => setSellerForm(f => ({ ...f, password: v }))} placeholder="Min. 8 characters" error={errors.password} />
                <InputField label="Confirm password" value={sellerForm.confirmPassword} onChange={v => setSellerForm(f => ({ ...f, confirmPassword: v }))} placeholder="Repeat password" type="password" icon={Lock} error={errors.confirmPassword} required />
              </div>
            </div>
          )}

          <div>
            <SectionLabel>Store details</SectionLabel>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputField label="Store name" value={sellerForm.businessName} onChange={v => setSellerForm(f => ({ ...f, businessName: v }))} placeholder="Mai Tendai's Fresh Produce" icon={Store} error={errors.businessName} required />
              <SelectField label="Business type" value={sellerForm.businessType} onChange={v => setSellerForm(f => ({ ...f, businessType: v }))} options={BUSINESS_TYPES} error={errors.businessType} required placeholder="Select business type" />
              <SelectField full label="Category" value={sellerForm.category} onChange={v => setSellerForm(f => ({ ...f, category: v }))} options={categories.map(c => c.name)} error={errors.category} required placeholder="Select a category" />
              <div className="sm:col-span-2">
                <label className="block text-sm text-gray-700 mb-1.5" style={{ fontWeight: 600 }}>Business description *</label>
                <textarea value={sellerForm.description} onChange={e => setSellerForm(f => ({ ...f, description: e.target.value }))} placeholder="What do you sell, and what makes your store stand out?" rows={3} maxLength={300}
                  className={`w-full px-3 py-3 rounded-xl border-2 text-sm outline-none resize-none bg-white transition-all placeholder-gray-400 ${errors.description ? 'border-red-400' : 'border-gray-200 focus:border-brand-black'}`} />
                <div className="flex items-center justify-between mt-0.5">
                  <FieldError msg={errors.description} />
                  <span className="text-xs text-gray-600 ml-auto">{sellerForm.description.length}/300</span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <SectionLabel>Contact & location</SectionLabel>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <label className="block text-sm text-gray-700 mb-1.5" style={{ fontWeight: 600 }}>WhatsApp number *</label>
                <PhoneInput code={waCode} onCodeChange={setWaCode} number={waNumber} onNumberChange={setWaNumber} error={!!errors.whatsapp} inputClassName="rounded-xl py-3" selectClassName="rounded-xl py-3" />
                <FieldError msg={errors.whatsapp} />
              </div>
              <InputField label="Business address" value={sellerForm.address} onChange={v => setSellerForm(f => ({ ...f, address: v }))} placeholder="12 Samora Machel Ave, Harare" icon={MapPin} error={errors.address} required />
            </div>
          </div>

          <div>
            <SectionLabel>Payout details</SectionLabel>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2 min-w-0">
                <label className="block text-sm text-gray-700 mb-1.5" style={{ fontWeight: 600 }}>Mobile money number *</label>
                <PhoneInput code={ecoCode} onCodeChange={setEcoCode} number={ecoNumber} onNumberChange={setEcoNumber} error={!!errors.ecocashPhone} inputClassName="rounded-xl py-3" selectClassName="rounded-xl py-3" />
                <FieldError msg={errors.ecocashPhone} />
              </div>
              <InputField label="Bank name" value={sellerForm.bankName} onChange={v => setSellerForm(f => ({ ...f, bankName: v }))} placeholder="Optional" />
              <InputField label="Account no." value={sellerForm.bankAccount} onChange={v => setSellerForm(f => ({ ...f, bankAccount: v }))} placeholder="Optional" />
            </div>
          </div>

        </div>
        <button onClick={handleFormNext} disabled={loading} className="pg-btn">
          Continue <ChevronRight className="w-4 h-4" />
        </button>
      </Shell>
    );
  }

  // ── Branding (optional) ─────────────────────────────────────────────────
  if (step === 'branding') {
    return (
      <Shell>
        <StepHeader onBack={() => goTo('form')} activeDot={dots.branding} totalDots={totalDots} />
        <h2 className="pg-h2 mb-3">Store branding</h2>
        <p className="text-sm text-gray-600 mb-7">Optional — add a logo and banner now, or skip and add them later from settings.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <BrandingUploadBox label="Store logo" hint="Tap to add a square logo" url={logoUrl} uploading={logoUploading} onUpload={handleLogoUpload} />
          <BrandingUploadBox label="Store banner" hint="Tap to add a wide cover photo" url={bannerUrl} uploading={bannerUploading} onUpload={handleBannerUpload} />
        </div>
        <button onClick={() => goTo('review')} className="pg-btn mt-7">
          {logoUrl || bannerUrl ? <>Continue <ChevronRight className="w-4 h-4" /></> : 'Skip for now'}
        </button>
      </Shell>
    );
  }

  // ── Review ───────────────────────────────────────────────────────────────
  if (step === 'review') {
    const allAgreed = agreedTerms && agreedAge;
    return (
      <Shell>
        <StepHeader onBack={() => goTo('branding')} activeDot={dots.review} totalDots={totalDots} />
        <h2 className="pg-h2 mb-3">Review & submit</h2>
        <p className="text-sm text-gray-600 mb-6">Confirm your details before we verify your account.</p>

        <div className="pg-card p-4 mb-6">
          {[
            ['Store', sellerForm.businessName],
            ['Owner', sellerForm.name],
            ['Type', sellerForm.businessType],
            ['Category', sellerForm.category],
            ['Address', sellerForm.address],
            ['Mobile money', joinPhone(ecoCode, ecoNumber)],
            ['Branding', (logoUrl || bannerUrl) ? [logoUrl && 'Logo', bannerUrl && 'Banner'].filter(Boolean).join(' + ') : 'Not added'],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between text-sm py-1.5">
              <span className="text-gray-600">{k}</span>
              <span className="text-gray-900 truncate ml-4" style={{ fontWeight: 600 }}>{v}</span>
            </div>
          ))}
        </div>

        <div className="space-y-3 mb-6">
          {[
            { id: 'terms', checked: agreedTerms, set: setAgreedTerms, text: 'I agree to the Msika Seller Terms of Service and Privacy Policy.', link: true },
            { id: 'age', checked: agreedAge, set: setAgreedAge, text: "I confirm I'm at least 18 and the information given is accurate." },
          ].map(({ id, checked, set, text, link }) => (
            <label key={id} className="flex items-start gap-3 cursor-pointer group">
              <div onClick={() => set(!checked)} className="w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 transition-all cursor-pointer"
                style={{ borderColor: checked ? 'var(--color-brand-green)' : 'var(--color-gray-300)', background: checked ? 'var(--color-brand-green)' : '#fff' }}>
                {checked && <Check className="w-3 h-3 text-white" />}
              </div>
              <p className="text-sm text-gray-600 leading-relaxed" style={{ fontWeight: 500 }}>
                {text}
                {link && <Link to="/terms" target="_blank" rel="noopener noreferrer" className="text-brand-green ml-1 underline text-sm">View Terms</Link>}
              </p>
            </label>
          ))}
        </div>

        <button
          onClick={alreadyAuthed ? handleUpgradeSubmit : handleReviewSubmit}
          disabled={!allAgreed || loading}
          className="pg-btn"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          {loading ? 'Submitting…' : alreadyAuthed ? 'Submit Application' : 'Continue to verification'}
        </button>
      </Shell>
    );
  }

  // ── OTP ──────────────────────────────────────────────────────────────────
  if (step === 'otp') {
    return (
      <Shell>
        <div className="text-center">
          <div className="flex items-center gap-4 mb-2">
            <button onClick={backFromOtp} aria-label="Back" className="w-11 h-11 rounded-xl border-2 border-brand-black bg-white flex items-center justify-center cursor-pointer hover:bg-gray-50 transition-colors shrink-0">
              <ChevronLeft className="w-4 h-4 text-gray-900" />
            </button>
            <div className="flex gap-1.5">
              {Array.from({ length: totalDots }, (_, i) => (
                <div key={i} className="h-1 rounded-full" style={{ width: 28, background: i <= dots.otp ? 'var(--color-brand-green)' : 'var(--color-gray-200)' }} />
              ))}
            </div>
          </div>
          <div className="mx-auto w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mb-5 mt-6" style={{ border: '3px solid var(--color-brand-green)' }}>
            <MailCheck className="w-8 h-8 text-brand-green" />
          </div>
          <h2 className="pg-h2 mb-2">Verify your email</h2>
          <p className="text-sm text-gray-600 mb-1">We sent a 6-digit code to</p>
          <p className="text-sm text-brand-green mb-6" style={{ fontWeight: 700 }}>{pendingEmail}</p>

          <div className="flex items-center justify-center gap-2 mb-3">
            {Array.from({ length: 6 }, (_, i) => (
              <input
                key={i} id={`onb-otp-${i}`} type="text" inputMode="numeric" maxLength={1} value={otp[i] || ''}
                onChange={e => {
                  const val = e.target.value.replace(/\D/g, '');
                  const next = otp.split('');
                  next[i] = val.slice(-1);
                  const joined = next.join('').slice(0, 6);
                  setOtp(joined);
                  setOtpError('');
                  if (val && i < 5) (document.getElementById(`onb-otp-${i + 1}`) as HTMLInputElement)?.focus();
                }}
                onKeyDown={e => { if (e.key === 'Backspace' && !otp[i] && i > 0) (document.getElementById(`onb-otp-${i - 1}`) as HTMLInputElement)?.focus(); }}
                onPaste={e => {
                  const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
                  setOtp(pasted);
                  setOtpError('');
                  (document.getElementById(`onb-otp-${Math.min(pasted.length, 5)}`) as HTMLInputElement)?.focus();
                  e.preventDefault();
                }}
                className="w-11 h-12 text-center text-h4 border-2 rounded-xl outline-none transition-all"
                style={{ fontWeight: 800, borderColor: otpError ? 'var(--color-brand-red)' : otp[i] ? 'var(--color-brand-green)' : 'var(--color-gray-200)', background: otp[i] ? 'color-mix(in srgb, var(--color-brand-green) 4%, transparent)' : '#fafafa' }}
              />
            ))}
          </div>
          {otpError && <p className="text-sm text-red-500 mb-4">{otpError}</p>}
          <button onClick={handleVerifyOtp} disabled={loading || otp.length !== 6} className="pg-btn w-full mb-3">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {loading ? 'Verifying…' : 'Verify & Continue'}
          </button>
          <button onClick={handleResendEmail} disabled={resending} className="pg-btn pg-btn-line w-full mb-3">
            {resending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            {resending ? 'Sending…' : 'Resend code'}
          </button>
          <p className="text-sm text-gray-600">Didn't get it? Check your spam folder.</p>
        </div>
      </Shell>
    );
  }

  // ── Success ──────────────────────────────────────────────────────────────
  const buyerFirstName = buyerForm.name.split(' ')[0] || 'there';
  return (
    <Shell>
      <div className="text-center">
        <div className="mx-auto w-16 h-16 rounded-full bg-brand-green flex items-center justify-center mb-6">
          <Check className="w-8 h-8 text-white" />
        </div>
        <h2 className="pg-h2 mb-2">
          {role === 'seller' ? "You're verified!" : `Welcome, ${buyerFirstName}!`}
        </h2>
        <p className="text-sm text-gray-600 mb-8 leading-relaxed">
          {role === 'seller'
            ? 'Your store is under review. Once approved, you can start listing products for buyers across Zimbabwe.'
            : 'Your account is ready. Start browsing listings from sellers in your community.'}
        </p>
        <button
          onClick={() => navigate(role === 'seller' ? '/seller-dashboard?tab=profile' : '/shop')}
          className="pg-btn w-full"
        >
          {role === 'seller' ? 'Go to my dashboard' : 'Start browsing'}
        </button>
      </div>
    </Shell>
  );
}
