// The admin area keeps its own login, apart from the shop's, so one browser can
// be signed in as an admin and as a buyer or seller at the same time. Which one
// a page uses depends on its address: everything under /admin is the admin's.

export type Slot = 'shop' | 'admin';

export const slotFor = (path: string): Slot =>
  path === '/admin-dashboard' || path === '/admin' || path.startsWith('/admin/') ? 'admin' : 'shop';

export const currentSlot = (): Slot =>
  typeof window === 'undefined' ? 'shop' : slotFor(window.location.pathname);

/** The browser storage key for this login's copy of `name` */
export const slotKey = (name: string, slot: Slot = currentSlot()) =>
  slot === 'admin' ? `msika_admin_${name}` : `msika_${name}`;
