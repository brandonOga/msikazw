import { timingSafeEqual } from 'crypto'
import { db, emailOf, endpoint, HttpError, notificationEmail, siteUrl, trySendEmail } from './_server.js'

/**
 * POST { id }: emails one in-app notification to the person it is for.
 * Only the database calls this (a trigger on notifications, see schema.sql),
 * with the secret NOTIFY_HOOK_SECRET in x-hook-secret. The request only says
 * which notification; who gets it and what it says come from the database,
 * and each one is emailed once.
 */
function sameSecret(given: string, secret: string) {
  const a = Buffer.from(given), b = Buffer.from(secret)
  return a.length === b.length && timingSafeEqual(a, b)
}

export default endpoint('POST', async req => {
  const secret = process.env.NOTIFY_HOOK_SECRET
  if (!secret || !sameSecret(String(req.headers?.['x-hook-secret'] || ''), secret)) throw new HttpError(401, 'Not allowed')
  const id = req.body?.id
  if (typeof id !== 'string' || !id) throw new HttpError(400, 'Missing id')

  const { data: n, error } = await db().from('notifications').select('id, user_id, type, title, body, link, emailed_at').eq('id', id).maybeSingle()
  if (error) throw error
  if (!n) throw new HttpError(404, 'Notification not found')
  if (n.emailed_at) return { sent: false, skipped: 'already-sent' }
  if (n.type === 'promo') return { sent: false, skipped: 'promo' }

  const to = await emailOf(n.user_id)
  if (!to) return { sent: false, skipped: 'no-email' }
  const { data: person } = await db().from('profiles').select('name, role').eq('id', n.user_id).maybeSingle()

  const sent = await trySendEmail({ to, ...notificationEmail(n, person, siteUrl(req)) })
  if (sent) await db().from('notifications').update({ emailed_at: new Date().toISOString() }).eq('id', n.id)
  return { sent }
})
