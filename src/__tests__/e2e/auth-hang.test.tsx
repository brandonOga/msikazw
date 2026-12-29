import React from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

// Supabase waits for every onAuthStateChange callback before it answers any
// other call. A callback that waits for a Supabase call therefore hangs the
// page for good, which is what happened to signed-in people on the live site.
const m = vi.hoisted(() => ({
  notify: null as null | ((event: string, session: unknown) => unknown),
  inCallback: false,
  calledInside: false,
}))
const session = { user: { id: 'u1', email: 'admin@example.test' } }

vi.mock('../../lib/supabase', () => {
  const channel: any = { on: () => channel, subscribe: () => channel }
  return {
    isSupabaseConfigured: true,
    supabase: {
      auth: {
        getSession: async () => ({ data: { session: null } }),
        onAuthStateChange: (cb: any) => { m.notify = cb; return { data: { subscription: { unsubscribe() {} } } } },
      },
      channel: () => channel,
      removeChannel() {},
      from: () => {
        const q: any = new Proxy({}, {
          get: (_, k) => k === 'then' ? (ok: any) => Promise.resolve({ data: null, error: null }).then(ok) : () => q,
        })
        return q
      },
    },
  }
})
vi.mock('../../lib/db/auth', () => ({
  getProfile: async () => {
    if (m.inCallback) m.calledInside = true
    return { id: 'u1', name: 'Ada', role: 'admin', phone: null, location: null, preferred_payment: null, address: null }
  },
}))

import { StoreProvider, useStore } from '../../app/context/StoreContext'

const Who = () => { const { user, authLoading } = useStore(); return <p>{authLoading ? 'loading' : user?.name ?? 'nobody'}</p> }

afterEach(cleanup)

test('signing in loads the account without making Supabase wait', async () => {
  render(<StoreProvider><Who /></StoreProvider>)
  await screen.findByText('nobody')
  let returned: unknown
  await act(async () => {
    m.inCallback = true
    returned = m.notify!('SIGNED_IN', session)
    m.inCallback = false
  })
  expect(m.calledInside).toBe(false)
  expect(returned).toBeUndefined()
  await screen.findByText('Ada')
})

test("logging in as someone else never shows the last person's shop", async () => {
  localStorage.clear()
  const put = (k: string, v: unknown) => localStorage.setItem(`msika_${k}`, JSON.stringify(v))
  put('dataOwner', 'someone-else')
  put('sellerDbId', 'their-shop')
  put('onboardingStatus', 'approved')
  put('sellerProducts', [{ id: 'p1', name: 'Their product' }])
  put('cart', [{ product: { id: 'p2' }, quantity: 1 }])
  const Shop = () => { const s = useStore(); return <p>{[s.user?.name, s.sellerDbId, s.onboardingStatus, s.sellerProducts.length, s.cart.length].join('/')}</p> }
  render(<StoreProvider><Shop /></StoreProvider>)
  await act(async () => { m.notify!('SIGNED_IN', session) })
  await screen.findByText('Ada//none/0/0')
  // Signing in again as the same person keeps what is theirs
  expect(JSON.parse(localStorage.getItem('msika_dataOwner')!)).toBe('u1')
})
