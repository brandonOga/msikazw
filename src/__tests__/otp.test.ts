// @vitest-environment node
import { memoryAdapter } from 'better-auth/adapters/memory'
import { vi, describe, expect, test, beforeEach, afterEach } from 'vitest'
import { createOtp } from '../../api/_otp'
import { createAccount } from '../../api/otp'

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
    expect(await otp.send('a@example.test', '1.1.1.1')).toMatchObject({ ok: false, status: 502 })
  })
})

describe('creating the account', () => {
  const person = { email: 'a@example.test', password: 'password1', name: 'A', phone: '' }
  const admin = (o: { taken?: boolean; confirmed?: boolean }) => ({ auth: { admin: {
    createUser: vi.fn().mockResolvedValue({ error: o.taken ? { code: 'email_exists' } : null }),
    generateLink: vi.fn().mockResolvedValue({ data: { user: { id: 'u1', email_confirmed_at: o.confirmed ? '2026-01-01' : undefined } } }),
    updateUserById: vi.fn().mockResolvedValue({ error: null }),
  } } }) as any

  test('new people always start as buyers', async () => {
    const a = admin({})
    expect(await createAccount(a, person)).toEqual({ status: 200 })
    expect(a.auth.admin.createUser.mock.calls[0][0]).toMatchObject({ email_confirm: true, user_metadata: { role: 'buyer' } })
  })
  test('never changes the password of an existing account', async () => {
    const a = admin({ taken: true, confirmed: true })
    expect((await createAccount(a, person)).status).toBe(409)
    expect(a.auth.admin.updateUserById).not.toHaveBeenCalled()
  })
  test('finishes an old sign-up that was never confirmed', async () => {
    const a = admin({ taken: true })
    expect(await createAccount(a, person)).toEqual({ status: 200 })
  })
})
