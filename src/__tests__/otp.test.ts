// @vitest-environment node
import { memoryAdapter } from 'better-auth/adapters/memory'
import { vi, describe, expect, test, beforeEach, afterEach } from 'vitest'
import { createOtp } from '../../api/_otp'
import { logIn } from '../../api/otp'

function setup(fail = false) {
  const inbox: string[] = []
  const otp = createOtp({
    database: memoryAdapter({ user: [], session: [], account: [], verification: [], rateLimit: [] }),
    secret: 'test-secret-that-is-long-enough-123456',
    sendCode: async (_email, code) => { if (fail) throw new Error('no mail'); inbox.push(code) },
  })
  return { otp, inbox }
}
const wrong = (code: string) => (code === '000000' ? '111111' : '000000')

describe('email codes', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.spyOn(console, 'error').mockImplementation(() => {}) })
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })
  const wait = (s: number) => vi.setSystemTime(Date.now() + s * 1000)

  test('the right code works once', async () => {
    const { otp, inbox } = setup()
    expect(await otp.send('a@example.test', '1.1.1.1')).toEqual({ ok: true })
    expect(inbox[0]).toMatch(/^\d{6}$/)
    expect(await otp.verify('a@example.test', inbox[0], '1.1.1.1')).toEqual({ ok: true })
    expect((await otp.verify('a@example.test', inbox[0], '1.1.1.1')).ok).toBe(false)
  })

  test('a code only works for the address it was sent to', async () => {
    const { otp, inbox } = setup()
    await otp.send('a@example.test', '1.1.1.1')
    expect((await otp.verify('b@example.test', inbox[0], '1.1.1.1')).ok).toBe(false)
  })

  test('five wrong tries kill the code', async () => {
    const { otp, inbox } = setup()
    await otp.send('a@example.test', '1.1.1.1')
    for (let i = 0; i < 5; i++) expect(await otp.verify('a@example.test', wrong(inbox[0]), '1.1.1.1')).toMatchObject({ ok: false, status: 400 })
    expect(await otp.verify('a@example.test', inbox[0], '1.1.1.1')).toMatchObject({ ok: false, error: expect.stringContaining('Too many wrong codes') })
  })

  test('codes expire after ten minutes', async () => {
    const { otp, inbox } = setup()
    await otp.send('a@example.test', '1.1.1.1')
    wait(601)
    expect(await otp.verify('a@example.test', inbox[0], '1.1.1.1')).toMatchObject({ ok: false, error: expect.stringContaining('expired') })
  })

  test('a new code waits 30 seconds and replaces the old one', async () => {
    const { otp, inbox } = setup()
    await otp.send('a@example.test', '1.1.1.1')
    expect(await otp.send('a@example.test', '2.2.2.2')).toMatchObject({ ok: false, status: 429 })
    wait(31)
    expect(await otp.send('a@example.test', '1.1.1.1')).toEqual({ ok: true })
    if (inbox[0] !== inbox[1]) expect((await otp.verify('a@example.test', inbox[0], '1.1.1.1')).ok).toBe(false)
    expect(await otp.verify('a@example.test', inbox[1], '1.1.1.1')).toEqual({ ok: true })
  })

  test('one visitor cannot ask for endless codes', async () => {
    const { otp } = setup()
    const sent = []
    for (let i = 0; i < 7; i++) sent.push((await otp.send(`p${i}@example.test`, '9.9.9.9')).ok)
    expect(sent).toEqual([true, true, true, true, true, false, false])
    expect((await otp.send('other@example.test', '8.8.8.8')).ok).toBe(true)
  })

  test('says so when the email could not be sent', async () => {
    const { otp } = setup(true)
    expect(await otp.send('a@example.test', '1.1.1.1')).toMatchObject({ ok: false, status: 502, error: expect.stringContaining('on our side') })
    expect(await otp.send('not-an-email', '1.1.1.1')).toMatchObject({ ok: false, status: 400 })
  })
})

describe('logging in once the code is right', () => {
  const person = { email: 'a@example.test', name: 'A' }
  const admin = (o: { exists?: boolean; confirmed?: boolean; role?: string }) => {
    let links = 0
    const query: any = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: { role: o.role ?? 'buyer' } }) }
    return { from: () => query, auth: { admin: {
      createUser: vi.fn().mockResolvedValue({ error: o.exists ? { code: 'email_exists' } : null }),
      generateLink: vi.fn(async () => ({ data: { user: { id: 'u1', email_confirmed_at: o.confirmed ? '2026-01-01' : undefined }, properties: { hashed_token: `token${++links}` } }, error: null })),
      updateUserById: vi.fn().mockResolvedValue({ error: null }),
    } } } as any
  }

  test('a new email gets a buyer account with no password', async () => {
    const a = admin({})
    expect(await logIn(a, person)).toEqual({ status: 200, tokenHash: 'token1', isNew: true })
    const made = a.auth.admin.createUser.mock.calls[0][0]
    expect(made).toEqual({ email: 'a@example.test', email_confirm: true, user_metadata: { name: 'A', role: 'buyer' } })
  })
  test('an existing account is logged in and left as it is', async () => {
    const a = admin({ exists: true, confirmed: true })
    expect(await logIn(a, person)).toEqual({ status: 200, tokenHash: 'token1', isNew: false })
    expect(a.auth.admin.updateUserById).not.toHaveBeenCalled()
  })
  test('an unconfirmed account loses any password someone else set', async () => {
    const a = admin({ exists: true })
    expect(await logIn(a, person)).toMatchObject({ status: 200, tokenHash: 'token2' })
    const change = a.auth.admin.updateUserById.mock.calls[0][1]
    expect(change.email_confirm).toBe(true)
    expect(change.password.length).toBeGreaterThan(40)
  })
  test('admins still need their password', async () => {
    const res = await logIn(admin({ exists: true, confirmed: true, role: 'admin' }), person)
    expect(res).toMatchObject({ status: 403 })
    expect(res).not.toHaveProperty('tokenHash')
  })
})
