import { afterEach, expect, test, vi } from 'vitest'
import { notificationEmail, siteUrl } from '../../../api/_server'

afterEach(() => vi.unstubAllEnvs())

test('the site address survives a doubled or missing https://', () => {
  for (const typed of ['https://www.msika.shop', 'https://https://www.msika.shop/', 'www.msika.shop']) {
    vi.stubEnv('SITE_URL', typed)
    expect(siteUrl({})).toBe('https://www.msika.shop')
  }
})

test('the button names and opens the right dashboard', () => {
  const mail = (link: string | null, role: string) => notificationEmail({ title: 'T', body: 'B', link }, { name: 'Ada', role }, 'https://site.test').text
  expect(mail('/admin-dashboard?tab=stores', 'admin')).toContain('Open the admin dashboard: https://site.test/admin-dashboard?tab=stores')
  expect(mail('/seller-dashboard', 'buyer')).toContain('Open your seller dashboard: https://site.test/seller-dashboard')
  expect(mail(null, 'buyer')).toContain('Open your dashboard: https://site.test/dashboard')
})
