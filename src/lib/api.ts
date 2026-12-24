import { isSupabaseConfigured, supabase } from './supabase';

/** Calls one of our endpoints as the logged-in person: the server checks this token, not ids in the body. */
export async function callApi(path: string, body?: unknown): Promise<Response> {
  const token = isSupabaseConfigured ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(path, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
}
