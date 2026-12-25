import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router';
import { Loader2, Mail, User } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../context/StoreContext';
import { sendLoginCode } from '../../lib/db/auth';
import { MsikaLogo } from '../components/MsikaLogo';
import { AuthShell } from '../components/page';
import { CodeStep, TextField, cleanEmail, isEmail } from '../components/CodeStep';

/** Log in with an emailed code. A new email gets an account too, and we only ask their name. */
export const AuthPage = () => {
  const { loginWithCode, updateProfile } = useStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const toCheckout = searchParams.get('redirect') === 'checkout';

  const [step, setStep] = useState<'email' | 'code' | 'name'>('email');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const enter = (role?: string) =>
    navigate(toCheckout ? '/checkout' : role === 'seller' ? '/seller-dashboard' : '/shop', { replace: true });

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEmail(email)) { setError('Enter a valid email address'); return; }
    setBusy(true);
    const { error: problem } = await sendLoginCode(cleanEmail(email));
    setBusy(false);
    if (problem) { setError(problem); return; }
    setStep('code');
  };

  const onCode = async (code: string) => {
    const { error: problem, isNew, role } = await loginWithCode({ email: cleanEmail(email), code });
    if (problem) return problem;
    if (isNew) { setStep('name'); return null; }
    toast.success('Welcome back!');
    enter(role);
    return null;
  };

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError('Enter your name'); return; }
    setBusy(true);
    await updateProfile({ name: name.trim() });
    enter();
  };

  return (
    <AuthShell title="Good to see you">
      <Link to="/" className="inline-block mb-10 no-underline"><MsikaLogo size="lg" /></Link>

      {step === 'email' && (
        <form noValidate onSubmit={send}>
          <h1 className="pg-h2 mb-3">Log in</h1>
          <p className="text-gray-600 mb-7">No password needed. We'll email you a code.</p>
          <TextField label="Email address" type="email" autoComplete="email" autoFocus icon={Mail} value={email} disabled={busy} error={error} onChange={v => { setEmail(v); setError(''); }} />
          <button type="submit" disabled={busy} className="pg-btn w-full mt-5">
            {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Sending…</> : 'Email me a code'}
          </button>
          <p className="text-center text-sm text-gray-600 mt-5">
            New to Msika? <Link to={toCheckout ? '/signup?role=buyer&redirect=checkout' : '/signup'} className="text-brand-green-dark" style={{ fontWeight: 600 }}>Sign up</Link>
          </p>
        </form>
      )}

      {step === 'code' && <CodeStep email={cleanEmail(email)} onCode={onCode} onChangeEmail={() => setStep('email')} />}

      {step === 'name' && (
        <form noValidate onSubmit={saveName}>
          <h1 className="pg-h2 mb-3">You're new here</h1>
          <p className="text-gray-600 mb-7">We've set up your account. What should we call you?</p>
          <TextField label="Your name" autoComplete="name" autoFocus icon={User} value={name} disabled={busy} error={error} onChange={v => { setName(v); setError(''); }} />
          <button type="submit" disabled={busy} className="pg-btn w-full mt-5">{busy && <Loader2 className="w-4 h-4 animate-spin" />}{toCheckout ? 'Go to checkout' : 'Start shopping'}</button>
        </form>
      )}
    </AuthShell>
  );
};
