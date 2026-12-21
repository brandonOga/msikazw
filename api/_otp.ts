import { betterAuth } from 'better-auth'
import { emailOTP } from 'better-auth/plugins'
import type { BetterAuthOptions } from 'better-auth'

/**
 * One-time email codes for logging in and signing up, made and checked by Better Auth.
 *
 * Better Auth only proves that someone owns an email address. The account itself
 * lives in Supabase, because every database rule relies on Supabase sign-ins.
 * Nothing here is reachable from the browser except through api/otp.ts.
 */

export const CODE_MINUTES = 10
/** Shortest gap between two codes to the same address */
export const RESEND_SECONDS = 30

const BASE = 'https://otp.msika.internal' // never requested over the network

export type OtpResult = { ok: true } | { ok: false; status: number; error: string }

export function createOtp({ database, secret, sendCode }: {
  database: BetterAuthOptions['database']
  secret: string
  sendCode: (email: string, code: string) => Promise<void>
}) {
  // Better Auth swallows a failed send and still answers "success", so note it here
  const unsent = new Set<string>()

  const auth = betterAuth({
    appName: 'Msika',
    baseURL: BASE,
    secret,
    database,
    telemetry: { enabled: false },
    session: { expiresIn: 60 }, // unused: the real session is Supabase's
    advanced: { ipAddress: { ipAddressHeaders: ['x-client-ip'] } },
    // Kept in the database because serverless functions don't share memory
    rateLimit: {
      enabled: true,
      storage: 'database',
      window: 60,
      max: 20,
      customRules: {
        '/email-otp/send-verification-otp': { window: 60, max: 5 },
        '/sign-in/email-otp': { window: 60, max: 10 },
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: CODE_MINUTES * 60,
        allowedAttempts: 5,
        storeOTP: 'hashed',
        sendVerificationOTP: async ({ email, otp }) => {
          try { await sendCode(email, otp) } catch (err) {
            console.error('[otp] email not sent:', err)
            unsent.add(email)
          }
        },
      }),
    ],
  })

  // Through the handler rather than auth.api, which skips the rate limits
  const post = (path: string, ip: string, body: unknown) =>
    auth.handler(new Request(`${BASE}/api/auth${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: BASE, 'x-client-ip': ip },
      body: JSON.stringify(body),
    }))

  return {
    auth,

    async send(email: string, ip: string): Promise<OtpResult> {
      const ctx = await auth.$context
      const last = await ctx.internalAdapter.findVerificationValue(`sign-in-otp-${email}`)
      if (last && Date.now() - new Date(last.createdAt).getTime() < RESEND_SECONDS * 1000) {
        return { ok: false, status: 429, error: 'We just sent you a code. Wait a moment before asking for another.' }
      }
      const res = await post('/email-otp/send-verification-otp', ip, { email, type: 'sign-in' })
      const failed = unsent.delete(email)
      if (res.ok && !failed) return { ok: true }
      if (res.status === 429) return { ok: false, status: 429, error: 'Too many codes requested. Wait a minute, then try again.' }
      // Don't make them wait out the gap for a code that never left
      await ctx.internalAdapter.deleteVerificationByIdentifier(`sign-in-otp-${email}`)
      if (failed) return { ok: false, status: 502, error: "We can't send codes right now. It's a problem on our side, so please try again in a few minutes." }
      if (res.status === 400) return { ok: false, status: 400, error: "That email address doesn't look right. Check it and try again." }
      return { ok: false, status: 502, error: "We couldn't send your code. Please try again." }
    },

    /** Uses the code up: a second try with the same one fails. */
    async verify(email: string, code: string, ip: string): Promise<OtpResult> {
      const res = await post('/sign-in/email-otp', ip, { email, otp: code })
      if (res.ok) return { ok: true }
      if (res.status === 429) return { ok: false, status: 429, error: 'Too many tries. Wait a minute, then try again.' }
      const { code: reason } = await res.json().catch(() => ({ code: '' })) as { code?: string }
      if (reason === 'TOO_MANY_ATTEMPTS') return { ok: false, status: 400, error: 'Too many wrong codes. Send a new one.' }
      if (reason === 'OTP_EXPIRED') return { ok: false, status: 400, error: 'That code has expired. Send a new one.' }
      if (reason === 'INVALID_OTP') return { ok: false, status: 400, error: "That code isn't right. Check it, or send a new one." }
      return { ok: false, status: 500, error: "We couldn't check your code. Try again." }
    },
  }
}
