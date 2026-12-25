import React, { useState } from 'react';
import { Link } from 'react-router';
import { Mail, ArrowLeft, Loader2, CheckCircle2 } from 'lucide-react';
import { requestPasswordReset } from '../../lib/db/auth';
import { MsikaLogo } from '../components/MsikaLogo';
import { AuthShell } from '../components/page';

export const ForgotPassword = () => {
  const [email, setEmail]   = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent]     = useState(false);
  const [error, setError]   = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) { setError('Email is required'); return; }
    setLoading(true);
    setError('');
    const { error: err } = await requestPasswordReset(email.trim());
    setLoading(false);
    if (err) { setError(err); return; }
    setSent(true);
  };

  return (
    <AuthShell title="It happens">
        <Link to="/admin/login" className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-6 no-underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to login
        </Link>
        <div className="mb-10">
          <Link to="/" className="inline-block no-underline">
            <MsikaLogo size="lg" />
          </Link>
        </div>

        {sent ? (
          <div>
            <div className="w-14 h-14 rounded-full bg-green-50 flex items-center justify-center mb-4">
              <CheckCircle2 className="w-7 h-7 text-brand-green" />
            </div>
            <h1 className="pg-h2 mb-3">Check your email</h1>
            <p className="text-sm text-gray-600 leading-relaxed mb-5">
              We sent a password reset link to <strong>{email}</strong>. Check your inbox and click the link to continue.
            </p>
            <Link to="/admin/login" className="text-sm text-brand-green no-underline" style={{ fontWeight: 600 }}>
              Back to log in
            </Link>
          </div>
        ) : (
          <>
            <h1 className="pg-h2 mb-3">Reset your password</h1>
            <p className="text-sm text-gray-600 mb-6">We'll email a reset link to you.</p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1.5" style={{ fontWeight: 600 }}>Email address</label>
                <div className="flex items-center gap-2 px-3 py-2.5 border-2 rounded-xl bg-white focus-within:border-brand-black transition-colors"
                  style={{ borderColor: error ? 'var(--color-brand-red)' : '#e5e5e5' }}>
                  <Mail className="w-4 h-4 text-gray-500 shrink-0" />
                  <input
                    type="email"
                    value={email}
                    onChange={e => { setEmail(e.target.value); setError(''); }}
                    placeholder="tendai@email.com"
                    className="flex-1 bg-transparent border-none outline-none text-sm text-gray-900"
                  />
                </div>
                {error && <p className="text-sm text-red-500 mt-1">{error}</p>}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="pg-btn w-full"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {loading ? 'Sending…' : 'Send reset link'}
              </button>
            </form>
          </>
        )}
    </AuthShell>
  );
};
