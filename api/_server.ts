import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/** Shared by the api folder. Relative imports here need the .js ending to load once deployed. */

/** An error whose message is safe to show the person. */
export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

let client: SupabaseClient | undefined
/** Full database access: check who is asking before using it. */
export function db(): SupabaseClient {
  if (!client) {
    const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new Error('SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set')
    client = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  }
  return client
}

export interface Caller { id: string; email: string | null; role: string }

/** Who is asking, proved by their login token. Never trust an id sent in the request body. */
export async function requireUser(req: VercelRequest): Promise<Caller> {
  const token = /^Bearer (.+)$/.exec(String(req.headers?.authorization || ''))?.[1]
  if (!token) throw new HttpError(401, 'Log in first.')
  const { data, error } = await db().auth.getUser(token)
  if (error || !data?.user) throw new HttpError(401, 'Your session has ended. Log in again.')
  const { data: profile } = await db().from('profiles').select('role').eq('id', data.user.id).maybeSingle()
  return { id: data.user.id, email: data.user.email ?? null, role: profile?.role ?? 'buyer' }
}

export async function requireAdmin(req: VercelRequest): Promise<Caller> {
  const user = await requireUser(req)
  if (user.role !== 'admin') throw new HttpError(403, 'Only admins can do this.')
  return user
}

/** Wraps an endpoint: checks the method and turns errors into replies without leaking details. */
export function endpoint(method: 'GET' | 'POST', run: (req: VercelRequest) => Promise<unknown>) {
  return async (req: VercelRequest, res: VercelResponse) => {
    if (req.method !== method) return res.status(405).json({ error: 'Method not allowed' })
    try {
      return res.status(200).json(await run(req))
    } catch (err) {
      if (err instanceof HttpError) return res.status(err.status).json({ error: err.message })
      console.error('[api]', req.url, err)
      return res.status(500).json({ error: 'Something went wrong. Please try again.' })
    }
  }
}

/** The address someone logs in with. */
export async function emailOf(userId: string): Promise<string | null> {
  const { data } = await db().auth.admin.getUserById(userId)
  return data?.user?.email ?? null
}

/** Makes something a person typed safe to put in an email's HTML. */
export const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export async function sendEmail({ to, subject, html, text }: { to: string; subject: string; html: string; text?: string }) {
  const { RESEND_API_KEY, EMAIL_FROM } = process.env
  if (!RESEND_API_KEY || !EMAIL_FROM) throw new Error('RESEND_API_KEY or EMAIL_FROM is not set')
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    // Resend refuses requests that don't name a user agent
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json', 'User-Agent': 'msika/1.0' },
    body: JSON.stringify({
      from: `Msika <${EMAIL_FROM}>`,
      to,
      subject: subject.replace(/\s+/g, ' ').slice(0, 200),
      html,
      ...(text && { text }),
    }),
  })
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`)
}

/** For emails that follow something already done: a failure is logged, not shown as if that thing failed. */
export async function trySendEmail(mail: Parameters<typeof sendEmail>[0]): Promise<boolean> {
  try { await sendEmail(mail); return true } catch (err) { console.error('[email] not sent:', err); return false }
}

export interface SellerRow { id: string; user_id: string; business_name: string; reference_no: string | null; status: string; notify_attempts: number | null }
export const SELLER_COLUMNS = 'id, user_id, business_name, reference_no, status, notify_attempts'

const HOME: Record<string, string> = { admin: '/admin-dashboard', seller: '/seller-dashboard', buyer: '/dashboard' }

/** The site's address: SITE_URL, or the address this request came in on. */
export function siteUrl(req: { headers?: Record<string, unknown> }) {
  const set = process.env.SITE_URL?.trim()
  // Forgives a missing or doubled https://, which would break every link in the emails
  if (set) return `https://${set.replace(/^(https?:\/\/)+/i, '').replace(/\/+$/, '')}`
  const host = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '').split(',')[0].trim()
  return host ? `https://${host}` : ''
}

/**
 * The email that goes with an in-app notification: the same heading and words,
 * and a button to the page it is about.
 */
export function notificationEmail(
  n: { title: string; body: string; link?: string | null },
  person: { name?: string | null; role?: string | null } | null,
  site: string,
) {
  const path = n.link?.startsWith('/') ? n.link : HOME[person?.role ?? ''] ?? '/dashboard'
  const href = site + path
  const button = path.startsWith('/admin-dashboard') ? 'Open the admin dashboard' : path.startsWith('/seller-dashboard') ? 'Open your seller dashboard' : 'Open your dashboard'
  const first = String(person?.name ?? '').trim().split(/\s+/)[0]
  const hi = first ? `Hi ${first},` : 'Hi,'
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#f5f5f4;font-family:Inter,Arial,sans-serif;color:#0a0a0a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f4;padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="padding:0 4px 16px;font-size:20px;font-weight:900;letter-spacing:.02em;color:#007f30">MSIKA</td></tr>
<tr><td style="background:#ffffff;border-radius:24px;padding:32px 28px">
<p style="margin:0 0 16px;font-size:15px;color:#525252">${esc(hi)}</p>
<h1 style="margin:0 0 12px;font-size:24px;line-height:1.2;font-weight:900;color:#0a0a0a">${esc(n.title)}</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#262626">${esc(n.body)}</p>
<a href="${esc(href)}" style="display:inline-block;background:#0a0a0a;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 22px;border-radius:999px">${button}</a>
</td></tr>
<tr><td style="padding:16px 4px 0;font-size:12px;line-height:1.5;color:#737373">You're getting this because you have a Msika account. You'll also find this in your notifications on Msika.</td></tr>
</table></td></tr></table></body></html>`
  const text = `${hi}\n\n${n.title}\n\n${n.body}\n\n${button}: ${href}\n\nMsika`
  return { subject: n.title, html, text }
}

/** Emails every admin about a waiting application, and counts it once at least one went out. */
export async function tellAdmins(seller: SellerRow) {
  const { data: admins, error } = await db().from('profiles').select('id').eq('role', 'admin')
  if (error) throw error
  const ref = seller.reference_no || seller.id
  const sent = await Promise.all((admins ?? []).map(async a => {
    const to = await emailOf(a.id)
    return !!to && trySendEmail({
      to,
      subject: `New shop application: ${seller.business_name}`,
      html: `<p><strong>${esc(seller.business_name)}</strong> applied to sell on Msika (${esc(ref)}).</p><p>Review it in the admin dashboard's Stores tab.</p>`,
    })
  }))
  const count = sent.filter(Boolean).length
  if (count) {
    await db().from('sellers').update({ notify_attempts: (seller.notify_attempts || 0) + 1, notified_at: new Date().toISOString() }).eq('id', seller.id)
  }
  return count
}
