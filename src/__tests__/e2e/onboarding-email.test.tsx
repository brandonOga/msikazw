import React from 'react'
import { render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { StoreProvider, useStore } from '../../app/context/StoreContext'
import * as sellersDb from '../../lib/db/sellers'

// Online whether or not this machine has a .env (CI has none). fetch is stubbed below.
vi.mock('../../lib/supabase', async load => ({ ...(await load<typeof import('../../lib/supabase')>()), isSupabaseConfigured: true }))

function Caller() {
  const { submitSellerApplication, notifications } = useStore()
  const [done, setDone] = React.useState(false)
  React.useEffect(() => {
    void submitSellerApplication({
      businessName: 'Test Shop', businessType: 'Retail', category: 'General',
      phone: '0777000000', whatsapp: '', city: 'Harare', address: '1 Test St',
      description: 'Test', documents: [],
    }).then(() => setDone(true))
  }, [])
  return <>{done && <p>sent</p>}<ul>{notifications.map(n => <li key={n.id}>{n.title}</li>)}</ul></>
}

// Emails now go out from the database: each notification it saves is emailed
// by api/notification-email. The browser never asks for an email itself.
describe('Onboarding -> notification', () => {
  beforeEach(() => {
    localStorage.setItem('msika_user', JSON.stringify({ id: 'user-1', name: 'Tester', email: 'tester@example.com', phone: '0777000000', role: 'guest' }))
  })

  afterEach(() => {
    localStorage.clear()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  test('online, applying leaves the notification and its email to the database', async () => {
    vi.spyOn(sellersDb, 'submitSellerApplication').mockResolvedValue({ referenceNumber: 'MSK-S123456' } as any)
    vi.spyOn(sellersDb, 'fetchSellerByUserId').mockResolvedValue({ id: 'seller-uuid', status: 'pending' } as any)
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}), text: async () => '' })
    vi.stubGlobal('fetch', fetchMock)

    render(<StoreProvider><Caller /></StoreProvider>)

    expect(await screen.findByText('sent')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(c => String(c[0]).includes('/api/'))).toBe(false)
    // No copy made in the browser, or it would show twice once the database's arrives
    expect(screen.queryByText('Application Received')).toBeNull()
  })
})
