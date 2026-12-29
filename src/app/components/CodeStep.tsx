import React, { useEffect, useState } from 'react';
import { OTPInput } from 'input-otp';
import { AlertCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { sendLoginCode } from '../../lib/db/auth';
import { isSupabaseConfigured } from '../../lib/supabase';

const RESEND_SECONDS = 30;

export const cleanEmail = (v: string) => v.trim().toLowerCase();
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail(v));

/** The "type the code we emailed you" screen, shared by log in and sign up. It submits itself on the sixth digit. */
export function CodeStep({ email, onCode, onChangeEmail }: {
  email: string;
  /** Returns what went wrong, or null once they're in */
  onCode: (code: string) => Promise<string | null>;
  onChangeEmail: () => void;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(w => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const submit = async (value: string) => {
    if (busy) return;
    if (value.length !== 6) { setError('Enter all 6 digits.'); return; }
    setBusy(true);
    setError('');
    const problem = await onCode(value);
    if (problem === null) return; // they're in, so this screen is about to go
    setBusy(false);
    setError(problem);
    setCode('');
  };

  const resend = async () => {
    setBusy(true);
    const { error: problem } = await sendLoginCode(email);
    setBusy(false);
    if (problem) { setError(problem); return; }
    setCode('');
    setError('');
    setWait(RESEND_SECONDS);
    toast.success('New code sent');
  };

  return (
    <form noValidate onSubmit={e => { e.preventDefault(); submit(code); }}>
      <h1 className="pg-h2 mb-3">Check your email</h1>
      <p className="text-gray-600 mb-7" style={{ overflowWrap: 'anywhere' }}>
        {isSupabaseConfigured ? 'We sent a 6-digit code to ' : 'Local preview, so type any 6 digits. No email was sent to '}
        <strong className="text-gray-900">{email}</strong>.{' '}
        <button type="button" onClick={onChangeEmail} disabled={busy} className="text-brand-green-dark underline underline-offset-2" style={{ fontWeight: 600, fontSize: 'inherit' }}>Change</button>
      </p>
      <OTPInput
        maxLength={6} value={code} onChange={v => { setCode(v); setError(''); }} onComplete={submit} disabled={busy} autoFocus
        pattern="^\d+$" pasteTransformer={t => t.replace(/\D/g, '')} aria-label="6-digit code" aria-invalid={!!error}
        render={({ slots }) => (
          <div className="flex gap-2">
            {slots.map((s, i) => (
              <div key={i} className={`flex-1 h-14 grid place-items-center rounded-xl border-2 text-h4 transition-colors ${
                error ? 'border-red-400' : s.isActive ? 'border-brand-black' : s.char ? 'border-brand-green' : 'border-gray-200'}`} style={{ fontWeight: 800 }}>{s.char}</div>
            ))}
          </div>
        )}
      />
      {error && <p role="alert" className="flex items-start gap-1.5 text-sm text-red-600 mt-3"><AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" /> {error}</p>}
      <button type="submit" disabled={busy} className="pg-btn w-full mt-6">
        {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> One moment…</> : 'Continue'}
      </button>
      <p className="text-sm text-gray-600 mt-5">
        Nothing yet? Check your spam folder{' '}
        {wait > 0 ? `or get a new code in ${wait}s.` : <>or <button type="button" onClick={resend} disabled={busy} className="text-brand-green-dark underline underline-offset-2" style={{ fontWeight: 600, fontSize: 'inherit' }}>send a new code</button>.</>}
      </p>
    </form>
  );
}

/** A labelled text box in the sign-up style. */
export function TextField({ label, value, onChange, error, icon: Icon, ...input }: {
  label: string; value: string; onChange: (v: string) => void; error?: string; icon?: React.ElementType;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) {
  const id = React.useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm text-gray-700 mb-1.5" style={{ fontWeight: 600 }}>{label}</label>
      <div className={`flex items-center gap-2 bg-white rounded-xl px-3 border-2 transition-colors ${error ? 'border-red-400' : 'border-gray-200 focus-within:border-brand-black'}`}>
        {Icon && <Icon className="w-4 h-4 text-gray-500 shrink-0" aria-hidden="true" />}
        <input id={id} value={value} onChange={e => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={error ? `${id}-e` : undefined}
          className="flex-1 min-w-0 py-3 bg-transparent border-none outline-none text-gray-900 placeholder-gray-400" {...input} />
      </div>
      {error && <p id={`${id}-e`} className="text-sm text-red-600 mt-1">{error}</p>}
    </div>
  );
}
