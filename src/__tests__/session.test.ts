import { describe, expect, it } from 'vitest';
import { slotFor, slotKey } from '../lib/session';

describe('separate admin login', () => {
  it('gives admin pages their own login', () => {
    expect(slotFor('/admin/login')).toBe('admin');
    expect(slotFor('/admin-dashboard')).toBe('admin');
    expect(slotFor('/admin/pending-sellers')).toBe('admin');
  });

  it('keeps every other page on the shop login', () => {
    for (const path of ['/', '/login', '/dashboard', '/seller-dashboard', '/shop', '/administrator', '/admins'])
      expect(slotFor(path)).toBe('shop');
  });

  it('stores each login under its own keys', () => {
    expect(slotKey('user', 'shop')).toBe('msika_user');
    expect(slotKey('user', 'admin')).toBe('msika_admin_user');
  });
});
