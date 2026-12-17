import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router';
import { useStore } from '../context/StoreContext';
import { Mail, Lock, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { MsikaLogo } from '../components/MsikaLogo';
import { AuthShell } from '../components/page';

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="text-sm text-red-500 mt-1">{msg}</p>;
}

export const AuthPage = () => {
  const { loginWithEmail } = useStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect') || '';

  const [loading,      setLoading]      = useState(false);
  const [form,         setForm]         = useState({ email: '', password: '' });
  const [errors,       setErrors]       = useState<Record<string, string>>({});

  const set = (field: string, val: string) => {
    setForm(f => ({ ...f, [field]: val }));
    setErrors(e => ({ ...e, [field]: '' }));
  };

  const validateLogin = () => {
    const e: Record<string, string> = {};
    if (!form.email.trim()) e.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = 'Enter a valid email address';
    if (!form.password) e.password = 'Password is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const doRedirectByRole = (role: string) => {
    if (role === 'admin') {
      toast.error('Access denied', { description: 'Please use the admin login page.' });
      return;
    }
    if (redirect === 'checkout') { navigate('/checkout'); return; }
    if (role === 'seller') { navigate('/seller-dashboard'); return; }
    navigate('/shop');
  };

  const handleLogin = async () => {
    if (!validateLogin()) return;
    setLoading(true);
    const { error } = await loginWithEmail(form.email, form.password, 'buyer'); // role ignored — real role comes from DB
    setLoading(false);
    if (error) {
      toast.error('Login failed', { description: error });
      setErrors({ email: ' ', password: 'Invalid email or password' });
      return;
    }
    toast.success('Welcome back!');
    // Redirect based on actual role from DB (set by onAuthStateChange)
    // Small delay to let context update with the real role
    setTimeout(() => {
      const storedUser = JSON.parse(localStorage.getItem('msika_user') || 'null');
      doRedirectByRole(storedUser?.role || 'buyer');
    }, 300);
  };

  return (
    <AuthShell title="Good to see you">
        <div className="mb-8">
          <Link to="/" className="inline-block mb-10 no-underline">
            <MsikaLogo size="lg" />
          </Link>
          <h1 className="pg-h2 mb-3">Welcome back</h1>
          <p className="text-sm text-gray-600">Log in to your Msika account.</p>
        </div>

        <div className="space-y-4 mb-5">
          {/* Email */}
          <div>
            <label className="block text-sm text-gray-600 mb-1" style={{ fontWeight: 600 }}>Email address</label>
            <div className={`flex items-center gap-2 bg-white rounded-xl px-3 py-2.5 border-2 transition-colors ${errors.email ? 'border-red-400' : 'border-gray-200 focus-within:border-brand-black'}`}>
              <Mail className="w-4 h-4 text-gray-500 shrink-0" />
              <input
                type="email" value={form.email} onChange={e => set('email', e.target.value)}
                placeholder="tendai@email.com"
                className="flex-1 bg-transparent border-none outline-none text-sm text-gray-900"
                disabled={loading}
                onKeyDown={e => e.key === 'Enter' && handleLogin()}
              />
            </div>
            <FieldError msg={errors.email} />
          </div>

          {/* Password */}
          <div>
            <div className="flex items-baseline justify-between">
              <label className="block text-sm text-gray-600 mb-1" style={{ fontWeight: 600 }}>Password</label>
              <a href="/forgot-password" className="text-sm text-brand-green hover:underline" style={{ fontWeight: 600 }}>
                Forgot password?
              </a>
            </div>
            <div className={`flex items-center gap-2 bg-white rounded-xl px-3 py-2.5 border-2 transition-colors ${errors.password ? 'border-red-400' : 'border-gray-200 focus-within:border-brand-black'}`}>
              <Lock className="w-4 h-4 text-gray-500 shrink-0" />
              <input
                type="password" value={form.password} onChange={e => set('password', e.target.value)}
                placeholder="Enter your password"
                className="flex-1 bg-transparent border-none outline-none text-sm text-gray-900"
                disabled={loading}
                onKeyDown={e => e.key === 'Enter' && handleLogin()}
              />
            </div>
            <FieldError msg={errors.password} />
          </div>
        </div>

        <button
          onClick={handleLogin}
          disabled={loading}
          className="pg-btn w-full mb-4"
        >
          {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Signing in…</> : 'Log in'}
        </button>

        <p className="text-center text-sm text-gray-600">
          Don't have an account?{' '}
          <Link to="/signup" className="text-brand-green" style={{ fontWeight: 600 }}>
            Sign up
          </Link>
        </p>
    </AuthShell>
  );
};
