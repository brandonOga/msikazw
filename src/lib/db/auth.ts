import { supabase, isSupabaseConfigured } from '../supabase';
import type { UserRole } from '../../app/context/StoreContext';

export interface SignInParams {
  email: string;
  password: string;
}

export async function signIn({ email, password }: SignInParams) {
  if (!isSupabaseConfigured) {
    return { data: null, error: new Error('Supabase not configured — running in offline mode') };
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  return { data, error };
}

export async function signOut() {
  if (!isSupabaseConfigured) return;
  // Only this browser's login, so the same person stays signed in elsewhere,
  // including the other login on this browser (see session.ts)
  await supabase.auth.signOut({ scope: 'local' });
}

export async function getSession() {
  if (!isSupabaseConfigured) return null;
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function getProfile(userId: string) {
  if (!isSupabaseConfigured) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) { console.error('[auth] getProfile:', error); return null; }
  return data as { id: string; name: string; phone: string | null; role: UserRole; location: string | null; preferred_payment: string | null; address: string | null };
}

async function postOtp(body: Record<string, string>): Promise<{ error: string | null; tokenHash?: string; isNew?: boolean }> {
  try {
    const res = await fetch('/api/otp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => null) as { error?: string; tokenHash?: string; isNew?: boolean } | null;
    if (res.ok) return { error: null, ...data };
    return { error: data?.error || "Logging in isn't available right now. Please try again later." };
  } catch {
    return { error: "We couldn't reach Msika. Check your connection and try again." };
  }
}

/** Emails a 6-digit code (Better Auth, see api/otp.ts). Without Supabase there is nothing to send. */
export async function sendLoginCode(email: string): Promise<{ error: string | null }> {
  return isSupabaseConfigured ? postOtp({ action: 'send', email }) : { error: null };
}

/** Checks the code and starts a Supabase session. A new email gets an account. */
export async function logInWithCode(p: { email: string; code: string; name?: string }): Promise<{ error: string | null; userId?: string; isNew?: boolean }> {
  const { error, tokenHash, isNew } = await postOtp({ action: 'verify', email: p.email, code: p.code, name: p.name ?? '' });
  if (error) return { error };
  const { data, error: sessionError } = await supabase.auth.verifyOtp({ token_hash: tokenHash!, type: 'email' });
  if (sessionError || !data.user) {
    console.error('[auth] verifyOtp:', sessionError);
    return { error: "Your code was right, but we couldn't log you in. Send a new code and try again." };
  }
  return { error: null, userId: data.user.id, isNew };
}

/** Admins only: everyone else logs in with a code. */
export async function requestPasswordReset(email: string): Promise<{ error: string | null }> {
  if (!isSupabaseConfigured) return { error: 'Supabase not configured' };
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  return { error: error ? error.message : null };
}

export async function updatePassword(newPassword: string): Promise<{ error: string | null }> {
  if (!isSupabaseConfigured) return { error: 'Supabase not configured' };
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  return { error: error ? error.message : null };
}

/**
 * Changes the signed-in user's password after checking their current one.
 * Returns an error message for the person, or null on success.
 */
export async function changePassword(current: string, next: string): Promise<string | null> {
  if (!isSupabaseConfigured) return 'Password changes need the live database. This local preview has no real accounts.';
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return 'Your session has ended. Sign in again, then try once more.';
  const { error: checkError } = await supabase.auth.signInWithPassword({ email: user.email, password: current });
  if (checkError) return 'Your current password is not right.';
  if (current === next) return 'Choose a password you have not used here before.';
  const { error } = await supabase.auth.updateUser({ password: next });
  return error ? error.message : null;
}

export async function updateProfile(userId: string, updates: { name?: string; phone?: string; location?: string; preferredPayment?: string; address?: string }) {
  if (!isSupabaseConfigured) return null;

  const { preferredPayment, ...rest } = updates;
  const dbUpdates: Record<string, unknown> = { ...rest };
  if (preferredPayment !== undefined) dbUpdates.preferred_payment = preferredPayment;

  const { data, error } = await supabase
    .from('profiles')
    .update(dbUpdates)
    .eq('id', userId)
    .select()
    .single();

  if (error) {
    console.error('[auth] updateProfile:', error);
    // The address column arrived later. Without it, still save everything else.
    if (error.code === 'PGRST204' && updates.address !== undefined) {
      const { address: _address, ...others } = updates;
      if (Object.values(others).some(v => v !== undefined)) await updateProfile(userId, others);
    }
    return null;
  }
  return data;
}
