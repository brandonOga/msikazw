import React from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const m = vi.hoisted(() => ({
  store: { user: null as any, onboardingStatus: 'none', signUpWithCode: vi.fn(), updateProfile: vi.fn(), submitSellerApplication: vi.fn() },
  sendSignUpCode: vi.fn(),
  uploadSellerImage: vi.fn(),
}))
vi.mock('../../app/context/StoreContext', () => ({ useStore: () => m.store }))
vi.mock('../../lib/db/auth', () => ({ sendSignUpCode: m.sendSignUpCode }))
vi.mock('../../lib/storage', () => ({ uploadSellerImage: m.uploadSellerImage }))
vi.mock('../../lib/categories', () => ({ useCategories: () => [{ id: 'c1', name: 'Crafts' }] }))
vi.mock('../../lib/supabase', () => ({ isSupabaseConfigured: true, supabase: { auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) } } }))

import { Onboarding } from '../../app/pages/Onboarding'

const open = (role: string) => render(<MemoryRouter initialEntries={[`/signup?role=${role}`]}><Onboarding /></MemoryRouter>)
const type = (placeholder: string, value: string, i = 0) => fireEvent.change(screen.getAllByPlaceholderText(placeholder)[i], { target: { value } })
const pick = (option: string, value: string) => fireEvent.change(screen.getByText(option).closest('select')!, { target: { value } })
const click = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const enterCode = (code: string) => [...code].forEach((d, i) => fireEvent.change(document.getElementById(`onb-otp-${i}`)!, { target: { value: d } }))

beforeEach(() => {
  window.scrollTo = vi.fn() as any
  URL.createObjectURL = () => 'blob:preview'
  m.sendSignUpCode.mockReset().mockResolvedValue({ error: null })
  m.store.signUpWithCode.mockReset().mockResolvedValue({ error: null })
  m.store.updateProfile.mockReset().mockResolvedValue(null)
  m.store.submitSellerApplication.mockReset().mockResolvedValue({ success: true, error: null })
  m.uploadSellerImage.mockReset().mockResolvedValue({ url: 'https://pics.test/logo.png', error: null })
})
afterEach(cleanup)

test('a buyer gets a code, sees why a wrong one fails, then gets in', async () => {
  open('buyer')
  type('Tendai Moyo', 'Rudo Test')
  type('tendai@email.com', 'Rudo@Example.test')
  type('Min. 8 characters', 'password1')
  type('Repeat password', 'password1')
  fireEvent.change(document.querySelector('input[type=tel]')!, { target: { value: '771234567' } })
  pick('Select your city', 'Harare')
  click(/continue/i)
  await screen.findByText('Verify your email')
  expect(m.sendSignUpCode).toHaveBeenCalledWith('rudo@example.test')

  m.store.signUpWithCode.mockResolvedValueOnce({ error: "That code isn't right." })
  enterCode('111111')
  click(/verify/i)
  await screen.findByText("That code isn't right.")
  enterCode('222222')
  click(/verify/i)
  await screen.findByText('Welcome, Rudo!')
  expect(m.store.signUpWithCode).toHaveBeenLastCalledWith(expect.objectContaining({ email: 'rudo@example.test', code: '222222', name: 'Rudo Test' }))
  expect(m.store.updateProfile).toHaveBeenCalledWith({ location: 'Harare' })
})

test("a seller's logo uploads once their account exists, then the shop is sent", async () => {
  open('seller')
  type('Tendai Moyo', 'Tari Test')
  type('tendai@email.com', 'tari@example.test')
  type('Min. 8 characters', 'password1')
  type('Repeat password', 'password1')
  type("Mai Tendai's Fresh Produce", 'Tari Crafts')
  pick('Select business type', 'Partnership')
  pick('Select a category', 'Crafts')
  type('What do you sell, and what makes your store stand out?', 'Baskets woven by hand in Binga.')
  document.querySelectorAll('input[type=tel]').forEach(el => fireEvent.change(el, { target: { value: '771234567' } }))
  type('12 Samora Machel Ave, Harare', '1 Test Road')
  click(/continue/i)
  await screen.findByText('Store branding')
  fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [new File(['x'], 'logo.png', { type: 'image/png' })] } })
  click(/continue/i)
  await screen.findByText('Review & submit')
  screen.getAllByText(/I agree|I confirm/).forEach(p => fireEvent.click(p.previousElementSibling!))
  expect(m.uploadSellerImage).not.toHaveBeenCalled()
  click(/continue to verification/i)
  await screen.findByText('Verify your email')
  enterCode('123456')
  click(/verify/i)
  await screen.findByText("You're verified!")
  await waitFor(() => expect(m.store.submitSellerApplication).toHaveBeenCalledWith(expect.objectContaining({
    businessName: 'Tari Crafts', logoUrl: 'https://pics.test/logo.png', whatsapp: expect.stringContaining('771234567'),
  })))
})
