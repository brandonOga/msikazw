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
  await supabase.auth.signOut();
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
  return data as { id: string; name: string; phone: string | null; role: UserRole; location: string | null; preferred_payment: string | null };
}

async function postOtp(body: Record<string, string>): Promise<{ error: string | null; exists?: boolean }> {
  try {
    const res = await fetch('/api/otp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (res.ok) return { error: null };
    const data = await res.json().catch(() => null) as { error?: string } | null;
    return { error: data?.error || "Sign-up isn't available right now. Please try again later.", exists: res.status === 409 };
  } catch {
    return { error: "We couldn't reach Msika. Check your connection and try again." };
  }
}

/** Emails a 6-digit code (Better Auth, see api/otp.ts). Without Supabase there is nothing to send. */
export async function sendSignUpCode(email: string): Promise<{ error: string | null }> {
  return isSupabaseConfigured ? postOtp({ action: 'send', email }) : { error: null };
}

/** Checks the code and, if it is right, creates the account. Sign in afterwards. */
export async function createAccountWithCode(p: { email: string; code: string; password: string; name: string; phone: string }) {
  return postOtp({ action: 'verify', ...p });
}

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

export async function updateProfile(userId: string, updates: { name?: string; phone?: string; location?: string; preferredPayment?: string }) {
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

  if (error) { console.error('[auth] updateProfile:', error); return null; }
  return data;
}
