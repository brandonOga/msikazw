import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router';
import { Lock, Loader2, CheckCircle2 } from 'lucide-react';
import { updatePassword } from '../../lib/db/auth';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';
import { MsikaLogo } from '../components/MsikaLogo';
import { AuthShell } from '../components/page';

export const ResetPassword = () => {
  const navigate = useNavigate();
  const [password, setPassword]       = useState('');
  const [confirm,  setConfirm]        = useState('');
  const [loading,  setLoading]        = useState(false);
  const [done,     setDone]           = useState(false);
  const [errors,   setErrors]         = useState<Record<string, string>>({});
  const [sessionReady, setSessionReady] = useState(false);

  // Supabase sends the recovery token as a hash fragment; the SDK picks it up
  // automatically via detectSessionInUrl. We just need to wait for the session.
  useEffect(() => {
    supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setSessionReady(true);
    });
  }, []);

  const validate = () => {
    const e: Record<string, string> = {};
    if (password.length < 8) e.password = 'Password must be at least 8 characters';
    if (password !== confirm) e.confirm = 'Passwords do not match';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    const { error } = await updatePassword(password);
    setLoading(false);
    if (error) { toast.error(error); return; }
    setDone(true);
    setTimeout(() => navigate('/admin/login'), 2500);
  };

  if (!sessionReady) {
    return (
      <AuthShell title="Almost there">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-brand-green mx-auto mb-4" />
          <p className="text-sm text-gray-600">Verifying reset link…</p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Almost there">
        <div className="mb-10">
          <Link to="/" className="inline-block no-underline">
            <MsikaLogo size="lg" />
          </Link>
        </div>
        {done ? (
          <div>
            <div className="w-14 h-14 rounded-full bg-green-50 flex items-center justify-center mb-4">
              <CheckCircle2 className="w-7 h-7 text-brand-green" />
            </div>
            <h1 className="pg-h2 mb-3">Password updated</h1>
            <p className="text-sm text-gray-600 mb-5">You can now log in with your new password.</p>
            <button
              onClick={() => navigate('/admin/login')}
              className="pg-btn"
            >
              Back to log in
            </button>
          </div>
        ) : (
          <>
            <h1 className="pg-h2 mb-3">Set a new password</h1>
            <p className="text-sm text-gray-600 mb-6">Choose a password you haven't used before.</p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1.5" style={{ fontWeight: 600 }}>New password</label>
                <div className="flex items-center gap-2 px-3 py-2.5 border-2 rounded-xl bg-white focus-within:border-brand-black transition-colors"
                  style={{ borderColor: errors.password ? 'var(--color-brand-red)' : '#e5e5e5' }}>
                  <Lock className="w-4 h-4 text-gray-500 shrink-0" />
                  <input
                    type="password"
                    value={password}
                    onChange={e => { setPassword(e.target.value); setErrors(er => ({ ...er, password: '' })); }}
                    placeholder="At least 8 characters"
                    className="flex-1 bg-transparent border-none outline-none text-sm text-gray-900"
                  />
                </div>
                {errors.password && <p className="text-sm text-red-500 mt-1">{errors.password}</p>}
              </div>

              <div>
                <label className="block text-sm text-gray-600 mb-1.5" style={{ fontWeight: 600 }}>Confirm password</label>
                <div className="flex items-center gap-2 px-3 py-2.5 border-2 rounded-xl bg-white focus-within:border-brand-black transition-colors"
                  style={{ borderColor: errors.confirm ? 'var(--color-brand-red)' : '#e5e5e5' }}>
                  <Lock className="w-4 h-4 text-gray-500 shrink-0" />
                  <input
                    type="password"
                    value={confirm}
                    onChange={e => { setConfirm(e.target.value); setErrors(er => ({ ...er, confirm: '' })); }}
                    placeholder="Re-enter password"
                    className="flex-1 bg-transparent border-none outline-none text-sm text-gray-900"
                  />
                </div>
                {errors.confirm && <p className="text-sm text-red-500 mt-1">{errors.confirm}</p>}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="pg-btn w-full"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {loading ? 'Updating…' : 'Reset password'}
              </button>
            </form>
          </>
        )}
    </AuthShell>
  );
};
