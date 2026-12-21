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
import sellerMail from '../../../api/send-seller-email'
import tellAdmins from '../../../api/notify-admins-new-seller'
import notifyEmail from '../../../api/notify-email'

let mail: { to: string; subject: string; html: string }[]
let mailWorks: boolean

async function call(handler: any, as: string | null, body: Row = {}, method = 'POST') {
  let status = 0, data: any
  const res: any = { status: (c: number) => { status = c; return res }, json: (d: any) => { data = d; return res } }
  await handler({ method, body, headers: as ? { authorization: `Bearer token-${as}` } : {} }, res)
  return { status, data }
}

beforeEach(() => {
  Object.assign(process.env, { SUPABASE_URL: 'https://x.test', SUPABASE_SERVICE_ROLE_KEY: 'k', SENDGRID_API_KEY: 'k', SENDGRID_FROM: 'hello@example.test' })
  deleted = []; mail = []; mailWorks = true
  tables = {
    profiles: [{ id: 'admin', role: 'admin' }, { id: 'buyer', role: 'buyer' }, { id: 'seller', role: 'buyer' }],
    sellers: [{ id: 's1', user_id: 'seller', business_name: 'Tari <b>Crafts</b>', reference_no: 'MSK-1', status: 'pending', notify_attempts: 0 }],
    quotations: [{ id: 'q1', buyer_id: 'buyer', buyer_name: 'Rudo', product_name: 'Basket', quantity: 2, status: 'accepted', products: { sellers: { user_id: 'seller', business_name: 'Tari' } } }],
    orders: [{ id: 'o1', buyer_id: 'buyer', name: 'Rudo', total: 12, status: 'confirmed' }],
  }
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: any) => {
    const b = JSON.parse(init.body)
    if (!mailWorks) return new Response('no', { status: 401 })
    mail.push({ to: b.personalizations[0].to[0].email, subject: b.subject, html: b.content.at(-1).value })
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

  test('approving makes a seller and emails them', async () => {
    expect(await call(approve, 'admin', { sellerId: 's1' })).toEqual({ status: 200, data: { ok: true, emailed: true } })
    expect(tables.sellers[0].status).toBe('approved')
    expect(tables.profiles[2].role).toBe('seller')
    expect(mail[0]).toMatchObject({ to: 'seller@example.test', subject: expect.stringContaining('approved') })
    expect(mail[0].html).toContain('Tari &lt;b&gt;Crafts')
  })

  test("approving an admin's shop leaves them an admin", async () => {
    tables.sellers[0].user_id = 'admin'
    await call(approve, 'admin', { sellerId: 's1' })
    expect(tables.profiles[0].role).toBe('admin')
  })

  test('a rejection still counts when the email fails', async () => {
    mailWorks = false
    expect(await call(reject, 'admin', { sellerId: 's1', reason: 'No photos' })).toEqual({ status: 200, data: { ok: true, emailed: false } })
    expect(tables.sellers[0]).toMatchObject({ status: 'rejected', review_notes: 'No photos' })
  })
})

describe('emails', () => {
  test('the application email only goes to the person logged in', async () => {
    expect((await call(sellerMail, null, { to: 'victim@example.test' })).status).toBe(401)
    expect((await call(sellerMail, 'seller', { to: 'victim@example.test', name: 'x' })).data).toEqual({ sent: true })
    expect(mail.map(m => m.to)).toEqual(['seller@example.test'])
  })

  test('admins hear about a new shop once, unless an admin asks again', async () => {
    expect((await call(tellAdmins, 'seller')).data).toEqual({ adminCount: 1 })
    expect((await call(tellAdmins, 'seller')).data).toMatchObject({ skipped: 'already-sent' })
    expect((await call(tellAdmins, 'admin', { sellerId: 's1' })).data).toEqual({ adminCount: 1 })
    expect(mail.map(m => m.to)).toEqual(['admin@example.test', 'admin@example.test'])
    expect(tables.sellers[0].notify_attempts).toBe(2)
  })

  test('quote emails reach the other side, and only from the right person', async () => {
    expect((await call(notifyEmail, 'seller', { event: 'quote_requested', id: 'q1' })).status).toBe(404)
    expect((await call(notifyEmail, 'buyer', { event: 'quote_answered', id: 'q1' })).status).toBe(404)
    await call(notifyEmail, 'buyer', { event: 'quote_requested', id: 'q1' })
    await call(notifyEmail, 'seller', { event: 'quote_answered', id: 'q1' })
    expect(mail.map(m => m.to)).toEqual(['seller@example.test', 'buyer@example.test'])
  })

  test('order emails go to the buyer, and delivery only once it is marked delivered', async () => {
    expect((await call(notifyEmail, 'seller', { event: 'order_placed', id: 'o1' })).status).toBe(404)
    expect((await call(notifyEmail, 'buyer', { event: 'order_placed', id: 'o1' })).data).toEqual({ sent: true })
    expect((await call(notifyEmail, 'buyer', { event: 'order_delivered', id: 'o1' })).data).toEqual({ sent: false })
    tables.orders[0].status = 'delivered'
    expect((await call(notifyEmail, 'buyer', { event: 'order_delivered', id: 'o1' })).data).toEqual({ sent: true })
  })
})
