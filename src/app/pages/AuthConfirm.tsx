import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { supabase } from '../../lib/supabase';
import { Loader2, CheckCircle2, XCircle } from 'lucide-react';

/**
 * Handles the email confirmation redirect from Supabase.
 * Supabase redirects to this page with token_hash + type in the URL after
 * the user clicks the confirmation link in their email.
 */
export function AuthConfirm() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    // Recovery emails arrive with access_token in the hash fragment
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const hashType = hash.get('type');
    if (hashType === 'recovery') {
      // Supabase JS picks up the session from the hash automatically;
      // just send the user to reset-password so they can set a new password.
      navigate('/reset-password', { replace: true });
      return;
    }

    // Email confirmation (signup / magic link) arrives with token_hash as a query param
    const params = new URLSearchParams(window.location.search);
    const tokenHash = params.get('token_hash');
    const type      = params.get('type') as 'email' | 'signup' | null;

    if (!tokenHash || !type) {
      navigate('/login', { replace: true });
      return;
    }

    supabase.auth.verifyOtp({ token_hash: tokenHash, type: type === 'signup' ? 'signup' : 'email' })
      .then(({ error }) => {
        if (error) {
          setStatus('error');
          setMessage(error.message);
        } else {
          setStatus('success');
          setTimeout(() => navigate('/shop', { replace: true }), 2000);
        }
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 text-center">
      {status === 'loading' && (
        <>
          <Loader2 className="w-10 h-10 animate-spin text-brand-green mb-4" />
          <h2 className="pg-h2 mb-2">Confirming your email…</h2>
          <p className="text-sm text-gray-600">Please wait a moment.</p>
        </>
      )}

      {status === 'success' && (
        <>
          <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mb-5" style={{ border: '3px solid var(--color-brand-green)' }}>
            <CheckCircle2 className="w-8 h-8 text-brand-green" />
          </div>
          <h2 className="pg-h2 mb-2">Email confirmed!</h2>
          <p className="text-sm text-gray-600">You're all set. Redirecting you to the shop…</p>
        </>
      )}

      {status === 'error' && (
        <>
          <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mb-5">
            <XCircle className="w-8 h-8 text-red-500" />
          </div>
          <h2 className="pg-h2 mb-2">Confirmation failed</h2>
          <p className="text-sm text-gray-600 mb-6 max-w-xs">{message || 'The link may have expired. Please try signing up again.'}</p>
          <button
            onClick={() => navigate('/signup', { replace: true })}
            className="pg-btn"
          >
            Back to sign up
          </button>
        </>
      )}
    </div>
  );
}
