import React from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const m = vi.hoisted(() => ({
  store: { user: null as any, onboardingStatus: 'none', logout: vi.fn(), loginWithCode: vi.fn(), updateProfile: vi.fn(), submitSellerApplication: vi.fn() },
  sendLoginCode: vi.fn(),
  fetchSellerByUserId: vi.fn(),
}))
vi.mock('../../app/context/StoreContext', () => ({ useStore: () => m.store }))
vi.mock('../../lib/db/auth', () => ({ sendLoginCode: m.sendLoginCode }))
vi.mock('../../lib/db/sellers', () => ({ fetchSellerByUserId: m.fetchSellerByUserId }))
vi.mock('../../lib/categories', () => ({ useCategories: () => [{ id: 'c1', name: 'Crafts' }] }))
vi.mock('../../lib/siteSettings', () => ({ useSiteSettings: () => ({ autoApproveSellers: false }) }))
vi.mock('../../lib/supabase', () => ({ isSupabaseConfigured: true, supabase: {} }))

import { Onboarding } from '../../app/pages/Onboarding'
import { AuthPage } from '../../app/pages/AuthPage'

const open = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/signup" element={<Onboarding />} />
      <Route path="/login" element={<AuthPage />} />
      {['shop', 'checkout', 'seller-dashboard'].map(p => <Route key={p} path={`/${p}`} element={<p>at {p}</p>} />)}
    </Routes>
  </MemoryRouter>,
)
const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const enterCode = async (code: string) => fireEvent.change(await screen.findByLabelText('6-digit code'), { target: { value: code } })

beforeEach(() => {
  window.scrollTo = vi.fn() as any
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as any
  document.elementFromPoint ??= () => null
  m.sendLoginCode.mockReset().mockResolvedValue({ error: null })
  m.store.loginWithCode.mockReset().mockResolvedValue({ error: null, isNew: true, id: 'u1', role: 'buyer' })
  m.store.updateProfile.mockReset().mockResolvedValue(null)
  m.store.submitSellerApplication.mockReset().mockResolvedValue({ success: true, error: null })
  m.fetchSellerByUserId.mockReset().mockResolvedValue(null)
})
afterEach(cleanup)

test('a buyer gives a name and email, types the code, and is shopping', async () => {
  open('/signup?role=buyer')
  click('Email me a code')
  expect(m.sendLoginCode).not.toHaveBeenCalled()
  fill('Your name', 'Rudo Test')
  fill('Email address', ' Rudo@Example.test ')
  click('Email me a code')

  m.store.loginWithCode.mockResolvedValueOnce({ error: "That code isn't right." })
  await enterCode('111111')
  await screen.findByText("That code isn't right.")
  await enterCode('222222')
  await screen.findByText('at shop')
  expect(m.sendLoginCode).toHaveBeenCalledWith('rudo@example.test')
  expect(m.store.loginWithCode).toHaveBeenLastCalledWith({ email: 'rudo@example.test', code: '222222', name: 'Rudo Test' })
  expect(document.querySelector('input[type=password]')).toBeNull()
})

test('a seller answers four more questions and the shop is sent', async () => {
  open('/signup?role=seller')
  fill('Your name', 'Tari Test')
  fill('Email address', 'tari@example.test')
  click('Email me a code')
  await enterCode('123456')
  await screen.findByText('About your shop')
  fill('Shop name', 'Tari Crafts')
  fill('What do you mostly sell?', 'Crafts')
  click('Continue')
  fireEvent.change(document.querySelector('input[type=tel]')!, { target: { value: '771234567' } })
  fill('City', 'Harare')
  click('Send my shop')
  expect(m.store.submitSellerApplication).not.toHaveBeenCalled() // terms not ticked
  fireEvent.click(screen.getByRole('checkbox'))
  click('Send my shop')
  await screen.findByText("We've got your shop")
  expect(m.store.submitSellerApplication).toHaveBeenCalledWith(expect.objectContaining({ businessName: 'Tari Crafts', category: 'Crafts', whatsapp: '+263 771234567', city: 'Harare' }))
  expect(m.store.updateProfile).toHaveBeenCalledWith({ phone: '+263 771234567' })
})

test('an email that already has a shop is told so, and can go to it or use another email', async () => {
  m.store.loginWithCode.mockResolvedValue({ error: null, isNew: false, id: 'u1', role: 'buyer' })
  m.fetchSellerByUserId.mockResolvedValue({ id: 's1', status: 'pending', business_name: 'Tari Crafts' })
  open('/signup?role=seller')
  fill('Your name', 'Tari')
  fill('Email address', 'tari@example.test')
  click('Email me a code')
  await enterCode('123456')
  await screen.findByText('You already have a shop')
  screen.getByText('Tari Crafts')
  expect(m.store.submitSellerApplication).not.toHaveBeenCalled()
  click('Use a different email')
  expect(m.store.logout).toHaveBeenCalled()
  expect((screen.getByLabelText('Email address') as HTMLInputElement).value).toBe('')
  fill('Your name', 'Tari')
  fill('Email address', 'tari@example.test')
  click('Email me a code')
  await enterCode('123456')
  await screen.findByText('You already have a shop')
  click('Go to my shop')
  await screen.findByText('at seller-dashboard')
})

test('logging in needs only the email and code', async () => {
  m.store.loginWithCode.mockResolvedValue({ error: null, isNew: false, id: 'u1', role: 'seller' })
  open('/login')
  fill('Email address', 'tari@example.test')
  click('Email me a code')
  await enterCode('123456')
  await screen.findByText('at seller-dashboard')
})

test('logging in with a new email just asks for a name', async () => {
  open('/login?redirect=checkout')
  fill('Email address', 'new@example.test')
  click('Email me a code')
  await enterCode('123456')
  await screen.findByText("You're new here")
  fill('Your name', 'Nyasha')
  click('Go to checkout')
  await screen.findByText('at checkout')
  await waitFor(() => expect(m.store.updateProfile).toHaveBeenCalledWith({ name: 'Nyasha' }))
})
