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
  const { SENDGRID_API_KEY, SENDGRID_FROM } = process.env
  if (!SENDGRID_API_KEY || !SENDGRID_FROM) throw new Error('SENDGRID_API_KEY or SENDGRID_FROM is not set')
  const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${SENDGRID_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: to }] }],
      from: { email: SENDGRID_FROM, name: 'Msika' },
      subject: subject.replace(/\s+/g, ' ').slice(0, 200),
      // SendGrid wants plain text first
      content: [...(text ? [{ type: 'text/plain', value: text }] : []), { type: 'text/html', value: html }],
    }),
  })
  if (!res.ok) throw new Error(`SendGrid ${res.status}: ${await res.text()}`)
}

/** For emails that follow something already done: a failure is logged, not shown as if that thing failed. */
export async function trySendEmail(mail: Parameters<typeof sendEmail>[0]): Promise<boolean> {
  try { await sendEmail(mail); return true } catch (err) { console.error('[email] not sent:', err); return false }
}

export interface SellerRow { id: string; user_id: string; business_name: string; reference_no: string | null; status: string; notify_attempts: number | null }
export const SELLER_COLUMNS = 'id, user_id, business_name, reference_no, status, notify_attempts'

export function sellerEmail(kind: 'received' | 'approved' | 'rejected', s: Pick<SellerRow, 'id' | 'business_name' | 'reference_no'>, reason?: string) {
  const ref = s.reference_no || s.id
  const hi = `<p>Hi ${esc(s.business_name || 'there')},</p>`
  const bye = '<p>Msika Team</p>'
  if (kind === 'approved') return {
    subject: `Your Msika shop is approved (${ref})`,
    html: `${hi}<p>Your application <strong>${esc(ref)}</strong> has been approved and your shop is now live.</p><p>Log in to your dashboard to add your products.</p>${bye}`,
  }
  if (kind === 'rejected') return {
    subject: `About your Msika shop application (${ref})`,
    html: `${hi}<p>We looked at your application <strong>${esc(ref)}</strong> and couldn't approve it this time.</p>${reason ? `<p>Reason: ${esc(reason)}</p>` : ''}${bye}`,
  }
  return {
    subject: `We've got your Msika shop application (${ref})`,
    html: `${hi}<p>Thanks for applying to sell on Msika. We're checking your application <strong>${esc(ref)}</strong>.</p><p>We'll let you know within 1 to 2 business days.</p>${bye}`,
  }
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
