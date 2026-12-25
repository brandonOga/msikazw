// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

// ── A tiny stand-in for the database ──
type Row = Record<string, any>
let tables: Record<string, Row[]>
let deleted: string[]
const LOGINS: Record<string, string> = { admin: 'admin@example.test', buyer: 'buyer@example.test', seller: 'seller@example.test' }

function from(name: string) {
  const filters: [string, unknown][] = []
  let patch: Row | undefined
  const run = () => {
    const rows = tables[name].filter(r => filters.every(([k, v]) => r[k] === v))
    if (patch) rows.forEach(r => Object.assign(r, patch))
    return rows
  }
  const q: any = {
    select: () => q, order: () => q, limit: () => q,
    eq: (k: string, v: unknown) => { filters.push([k, v]); return q },
    update: (p: Row) => { patch = p; return q },
    maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
    then: (ok: any, no: any) => Promise.resolve({ data: run(), error: null }).then(ok, no),
  }
  return q
}
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from,
    auth: {
      getUser: async (token: string) => {
        const id = token.replace('token-', '')
        return LOGINS[id] && token.startsWith('token-') ? { data: { user: { id, email: LOGINS[id] } }, error: null } : { data: { user: null }, error: new Error('bad token') }
      },
      admin: {
        getUserById: async (id: string) => ({ data: { user: { email: LOGINS[id] } } }),
        deleteUser: async (id: string) => { deleted.push(id); return { error: null } },
      },
    },
  }),
}))

import deleteUser from '../../../api/delete-user'
import approve from '../../../api/admin/approve-seller'
import reject from '../../../api/admin/reject-seller'
import listPending from '../../../api/admin/list-pending-sellers'
import renotify from '../../../api/re-notify-pending-sellers'
import tellAdmins from '../../../api/notify-admins-new-seller'
import notificationEmail from '../../../api/notification-email'

let mail: { to: string; subject: string; html: string }[]
let mailWorks: boolean

async function call(handler: any, as: string | null, body: Row = {}, method = 'POST', headers: Row = {}) {
  let status = 0, data: any
  const res: any = { status: (c: number) => { status = c; return res }, json: (d: any) => { data = d; return res } }
  await handler({ method, body, headers: { ...(as ? { authorization: `Bearer token-${as}` } : {}), ...headers } }, res)
  return { status, data }
}

beforeEach(() => {
  Object.assign(process.env, { SUPABASE_URL: 'https://x.test', SUPABASE_SERVICE_ROLE_KEY: 'k', RESEND_API_KEY: 'k', EMAIL_FROM: 'hello@example.test', NOTIFY_HOOK_SECRET: 'hook-secret', SITE_URL: 'https://msika.test' })
  deleted = []; mail = []; mailWorks = true
  tables = {
    profiles: [{ id: 'admin', role: 'admin', name: 'Ada Admin' }, { id: 'buyer', role: 'buyer', name: 'Rudo Moyo' }, { id: 'seller', role: 'buyer', name: 'Ruva' }],
    sellers: [{ id: 's1', user_id: 'seller', business_name: 'Tari <b>Crafts</b>', reference_no: 'MSK-1', status: 'pending', notify_attempts: 0 }],
    notifications: [
      { id: 'n1', user_id: 'admin', type: 'system', title: 'New shop waiting for review', body: 'Tari <b>Crafts</b> applied to sell on Msika (MSK-1).', link: '/admin-dashboard?tab=stores', emailed_at: null },
      { id: 'n2', user_id: 'buyer', type: 'order', title: 'Your order is on its way', body: 'Order #1A2B3C4D has been sent.', link: null, emailed_at: null },
      { id: 'n3', user_id: 'buyer', type: 'promo', title: 'Big sale', body: 'Everything half price.', link: null, emailed_at: null },
      { id: 'n4', user_id: 'nobody', type: 'order', title: 'Lost', body: 'No account.', link: null, emailed_at: null },
    ],
  }
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: any) => {
    const b = JSON.parse(init.body)
    if (!mailWorks) return new Response('no', { status: 401 })
    mail.push({ to: b.to, subject: b.subject, html: b.html })
    return new Response(null, { status: 202 })
  }))
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('admin endpoints', () => {
  test.each([
    ['delete-user', deleteUser, 'POST'], ['approve-seller', approve, 'POST'], ['reject-seller', reject, 'POST'],
    ['list-pending-sellers', listPending, 'GET'], ['re-notify-pending-sellers', renotify, 'POST'],
  ])('%s turns away everyone but admins', async (_name, handler, method) => {
    const body = { userId: 'seller', sellerId: 's1', requesterId: 'admin' } // the old way in: claiming to be the admin
    expect((await call(handler, null, body, method)).status).toBe(401)
    expect((await call(handler, 'nobody', body, method)).status).toBe(401)
    expect((await call(handler, 'seller', body, method)).status).toBe(403)
    expect(deleted).toEqual([])
    expect(tables.sellers[0].status).toBe('pending')
    expect(mail).toEqual([])
  })

  test('an admin can delete an account, but not their own', async () => {
    expect((await call(deleteUser, 'admin', { userId: 'admin' })).status).toBe(400)
    expect((await call(deleteUser, 'admin', { userId: 'buyer' })).status).toBe(200)
    expect(deleted).toEqual(['buyer'])
  })

  test('approving makes a seller (the database notifies and emails them)', async () => {
    expect(await call(approve, 'admin', { sellerId: 's1' })).toEqual({ status: 200, data: { ok: true } })
    expect(tables.sellers[0].status).toBe('approved')
    expect(tables.profiles[2].role).toBe('seller')
    expect(mail).toEqual([])
  })

  test("approving an admin's shop leaves them an admin", async () => {
    tables.sellers[0].user_id = 'admin'
    await call(approve, 'admin', { sellerId: 's1' })
    expect(tables.profiles[0].role).toBe('admin')
  })

  test('rejecting keeps the reason for the notification', async () => {
    expect(await call(reject, 'admin', { sellerId: 's1', reason: 'No photos' })).toEqual({ status: 200, data: { ok: true } })
    expect(tables.sellers[0]).toMatchObject({ status: 'rejected', review_notes: 'No photos' })
  })
})

describe('emails', () => {
  const hook = (id: string, secret = 'hook-secret') => call(notificationEmail, null, { id }, 'POST', { 'x-hook-secret': secret })

  test('only the database, with the secret, can ask for a notification email', async () => {
    expect((await call(notificationEmail, 'admin', { id: 'n1' })).status).toBe(401)
    expect((await hook('n1', 'guess')).status).toBe(401)
    delete process.env.NOTIFY_HOOK_SECRET
    expect((await hook('n1', '')).status).toBe(401)
    expect(mail).toEqual([])
  })

  test('a notification is emailed to its person, once, with a link to its page', async () => {
    expect((await hook('n1')).data).toEqual({ sent: true })
    expect(mail[0]).toMatchObject({ to: 'admin@example.test', subject: 'New shop waiting for review' })
    expect(mail[0].html).toContain('Hi Ada,')
    expect(mail[0].html).toContain('Tari &lt;b&gt;Crafts&lt;/b&gt;')
    expect(mail[0].html).toContain('href="https://msika.test/admin-dashboard?tab=stores"')
    expect(tables.notifications[0].emailed_at).toBeTruthy()
    expect((await hook('n1')).data).toEqual({ sent: false, skipped: 'already-sent' })
    expect(mail).toHaveLength(1)
  })

  test('without a link the button opens their own dashboard', async () => {
    await hook('n2')
    expect(mail[0]).toMatchObject({ to: 'buyer@example.test', subject: 'Your order is on its way' })
    expect(mail[0].html).toContain('href="https://msika.test/dashboard"')
  })

  test('promotions, missing accounts and failed sends are not marked as emailed', async () => {
    expect((await hook('n3')).data).toEqual({ sent: false, skipped: 'promo' })
    expect((await hook('n4')).data).toEqual({ sent: false, skipped: 'no-email' })
    expect((await hook('missing')).status).toBe(404)
    mailWorks = false
    expect((await hook('n2')).data).toEqual({ sent: false })
    expect(tables.notifications[1].emailed_at).toBeNull()
  })

  test('only an admin can email the admins about a shop again', async () => {
    expect((await call(tellAdmins, 'seller', { sellerId: 's1' })).status).toBe(403)
    expect((await call(tellAdmins, 'admin', { sellerId: 's1' })).data).toEqual({ adminCount: 1 })
    expect(mail.map(m => m.to)).toEqual(['admin@example.test'])
    expect(tables.sellers[0].notify_attempts).toBe(1)
  })
})
