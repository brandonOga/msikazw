import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { Kysely, PostgresDialect } from 'kysely'
import pg from 'pg'
import { CODE_MINUTES, createOtp } from './_otp.js'

/**
 * POST /api/otp
 *   { action: 'send', email }
 *   { action: 'verify', email, code, name, phone, password }  creates the account
 */

const NEEDED = ['DATABASE_URL', 'BETTER_AUTH_SECRET', 'SENDGRID_API_KEY', 'SENDGRID_FROM', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']

async function sendCode(email: string, code: string) {
  const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      personalizations: [{ to: [{ email }] }],
      from: { email: process.env.SENDGRID_FROM, name: 'Msika' },
      subject: `${code} is your Msika code`,
      content: [
        { type: 'text/plain', value: `Your Msika code is ${code}. It works for ${CODE_MINUTES} minutes.\n\nIf you didn't ask for it, ignore this email. Msika will never ask you for this code.` },
        { type: 'text/html', value: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#0a0a0a"><p>Your Msika code is</p><p style="font-size:34px;font-weight:700;letter-spacing:6px;margin:12px 0">${code}</p><p>It works for ${CODE_MINUTES} minutes.</p><p style="color:#6b7280;font-size:14px">If you didn't ask for it, ignore this email. Msika will never ask you for this code.</p></div>` },
      ],
    }),
  })
  if (!res.ok) throw new Error(`SendGrid ${res.status}: ${await res.text()}`)
}

let otp: ReturnType<typeof createOtp> | undefined
function getOtp() {
  if (!otp) {
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 })
    // Its own schema, which the public Supabase API does not serve
    const db = new Kysely<any>({ dialect: new PostgresDialect({ pool }) }).withSchema('better_auth')
    otp = createOtp({ database: { db, type: 'postgres' }, secret: process.env.BETTER_AUTH_SECRET!, sendCode })
  }
  return otp
}

/** Call only once the code has proved the person owns this address. */
export async function createAccount(admin: SupabaseClient, a: { email: string; password: string; name: string; phone: string }) {
  // Always a buyer: approving their shop is what makes someone a seller
  const user_metadata = { name: a.name, phone: a.phone, role: 'buyer' }
  const { error } = await admin.auth.admin.createUser({ email: a.email, password: a.password, email_confirm: true, user_metadata })
  if (!error) return { status: 200 }
  if (error.code !== 'email_exists') {
    console.error('[otp] createUser:', error)
    return { status: 500, error: "Your code was right, but we couldn't create your account. Send a new code and try again." }
  }

  // Someone who signed up before but never confirmed their email can finish now
  const { data } = await admin.auth.admin.generateLink({ type: 'magiclink', email: a.email })
  if (data?.user && !data.user.email_confirmed_at) {
    const { error: updateError } = await admin.auth.admin.updateUserById(data.user.id, { password: a.password, email_confirm: true })
    if (!updateError) return { status: 200 }
    console.error('[otp] updateUserById:', updateError)
  }
  return { status: 409, error: 'You already have a Msika account with this email. Log in instead.' }
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const missing = NEEDED.filter(k => !process.env[k])
  if (missing.length) {
    console.error('[otp] not set up, missing:', missing.join(', '))
    return res.status(503).json({ error: "Sign-up isn't available right now. Please try again later." })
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
      // Check everything else first, so a slip here doesn't use up the code
      const code = str(body.code, 6)
      const name = str(body.name, 100)
      const password = typeof body.password === 'string' ? body.password : ''
      if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'Enter the 6-digit code from your email.' })
      if (!name) return res.status(400).json({ error: 'Enter your name.' })
      if (password.length < 8 || password.length > 72) return res.status(400).json({ error: 'Your password must be 8 to 72 characters.' })

      const checked = await getOtp().verify(email, code, ip)
      if (!checked.ok) return res.status(checked.status).json({ error: checked.error })

      const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
      const made = await createAccount(admin, { email, password, name, phone: str(body.phone, 30) })
      return made.error ? res.status(made.status).json({ error: made.error }) : res.status(200).json({ verified: true })
    }

    return res.status(400).json({ error: 'Unknown action' })
  } catch (err) {
    console.error('[otp]', err)
    return res.status(500).json({ error: 'Something went wrong. Please try again.' })
  }
}
