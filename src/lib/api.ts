import { isSupabaseConfigured, supabase } from './supabase';

/** Calls one of our endpoints as the logged-in person: the server checks this token, not ids in the body. */
export async function callApi(path: string, body?: unknown): Promise<Response> {
  const token = isSupabaseConfigured ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(path, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

/** For emails that follow something already saved: never blocks or fails the page. */
export function notify(path: string, body: unknown = {}): void {
  callApi(path, body)
    .then(res => { if (!res.ok) console.warn(`[email] ${path} failed:`, res.status); })
    .catch(err => console.warn(`[email] ${path} unreachable:`, err));
}
