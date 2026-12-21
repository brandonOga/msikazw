import { randomBytes } from 'node:crypto'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Kysely, PostgresDialect } from 'kysely'
import pg from 'pg'
import { CODE_MINUTES, createOtp } from './_otp.js'
import { db, sendEmail } from './_server.js'

/**
 * POST /api/otp
 *   { action: 'send', email }
 *   { action: 'verify', email, code, name? }  logs in, creating the account if the email is new
 */

const NEEDED = ['DATABASE_URL', 'BETTER_AUTH_SECRET', 'SENDGRID_API_KEY', 'SENDGRID_FROM', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']

const sendCode = (to: string, code: string) => sendEmail({
  to,
  subject: `${code} is your Msika code`,
  text: `Your Msika code is ${code}. It works for ${CODE_MINUTES} minutes.\n\nIf you didn't ask for it, ignore this email. Msika will never ask you for this code.`,
  html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#0a0a0a"><p>Your Msika code is</p><p style="font-size:34px;font-weight:700;letter-spacing:6px;margin:12px 0">${code}</p><p>It works for ${CODE_MINUTES} minutes.</p><p style="color:#6b7280;font-size:14px">If you didn't ask for it, ignore this email. Msika will never ask you for this code.</p></div>`,
})

let otp: ReturnType<typeof createOtp> | undefined
function getOtp() {
  if (!otp) {
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 })
    // Its own schema, which the public Supabase API does not serve
    const tables = new Kysely<any>({ dialect: new PostgresDialect({ pool }) }).withSchema('better_auth')
    otp = createOtp({ database: { db: tables, type: 'postgres' }, secret: process.env.BETTER_AUTH_SECRET!, sendCode })
  }
  return otp
}

export type LogIn = { status: 200; tokenHash: string; isNew: boolean } | { status: number; error: string }

/**
 * Call only once the code has proved the person owns this address. Nobody has a
 * password: the browser swaps the one-time token this returns for a Supabase session.
 */
export async function logIn(admin: SupabaseClient, { email, name }: { email: string; name: string }): Promise<LogIn> {
  const failed = { status: 500, error: "Your code was right, but we couldn't log you in. Send a new code and try again." }

  // Always a buyer: approving their shop is what makes someone a seller
  const user_metadata = { ...(name && { name }), role: 'buyer' }
  const { error } = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata })
  if (error && error.code !== 'email_exists') { console.error('[otp] createUser:', error); return failed }

  const link = () => admin.auth.admin.generateLink({ type: 'magiclink', email })
  let { data, error: linkError } = await link()
  if (linkError || !data.user) { console.error('[otp] generateLink:', linkError); return failed }

  if (error) {
    const { data: profile } = await admin.from('profiles').select('role').eq('id', data.user.id).maybeSingle()
    if (profile?.role === 'admin') return { status: 403, error: 'Admin accounts log in on the admin page, with a password.' }

    // Never confirmed, so someone else may have made this account and set its
    // password. Replace it before letting the real owner in.
    if (!data.user.email_confirmed_at) {
      const { error: claimError } = await admin.auth.admin.updateUserById(data.user.id, { password: randomBytes(32).toString('base64'), email_confirm: true })
      if (claimError) { console.error('[otp] updateUserById:', claimError); return failed }
      ;({ data, error: linkError } = await link())
      if (linkError || !data.user) { console.error('[otp] generateLink:', linkError); return failed }
    }
  }
  return { status: 200, tokenHash: data.properties!.hashed_token, isNew: !error }
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const missing = NEEDED.filter(k => !process.env[k])
  if (missing.length) {
    console.error('[otp] not set up, missing:', missing.join(', '))
    return res.status(503).json({ error: "Logging in isn't available right now. Please try again later." })
  }

  const body = req.body || {}
  const email = str(body.email, 254).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' })
  // Set by Vercel; the first forwarded-for entry could be made up by the caller elsewhere
  const ip = String(req.headers['x-real-ip'] || req.socket?.remoteAddress || '127.0.0.1')

  try {
    if (body.action === 'send') {
      const sent = await getOtp().send(email, ip)
      return sent.ok ? res.status(200).json({ sent: true }) : res.status(sent.status).json({ error: sent.error })
    }

    if (body.action === 'verify') {
      const code = str(body.code, 6)
      if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'Enter the 6-digit code from your email.' })
      const checked = await getOtp().verify(email, code, ip)
      if (!checked.ok) return res.status(checked.status).json({ error: checked.error })

      const done = await logIn(db(), { email, name: str(body.name, 100) })
      return 'error' in done ? res.status(done.status).json({ error: done.error }) : res.status(200).json({ tokenHash: done.tokenHash, isNew: done.isNew })
    }

    return res.status(400).json({ error: 'Unknown action' })
  } catch (err) {
    console.error('[otp]', err)
    return res.status(500).json({ error: 'Something went wrong. Please try again.' })
  }
}
