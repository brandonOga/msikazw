import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Bell, ChevronDown, FileText, Info, LogOut, Package, ShoppingBag, Store, UserRound } from 'lucide-react';
import { useStore, type Notification } from '../context/StoreContext';
import { getNotificationDestination } from '../../lib/notificationDestination';
import { MsikaLogo } from './MsikaLogo';

export const initialsOf = (name?: string) =>
  (name || '').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';

/** A button with a panel under it. Escape or a click elsewhere closes it. */
function Popover({ label, className, button, children }: {
  label: string; className: string; button: React.ReactNode; children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      ref.current?.querySelector('button')?.focus();
    };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="by-pop" ref={ref}>
      <button type="button" className={className} aria-label={label} aria-expanded={open} onClick={() => setOpen(o => !o)}>{button}</button>
      {open && children(() => setOpen(false))}
    </div>
  );
}

const NOTE_ICONS = { order: Package, quotation: FileText, promo: ShoppingBag, system: Info };

export function NoteRow({ n, onOpen }: { n: Notification; onOpen: () => void }) {
  const Icon = NOTE_ICONS[n.type] ?? Info;
  return (
    <button type="button" className={`by-note${n.read ? '' : ' is-new'}`} onClick={onOpen}>
      <span className="by-note-icon"><Icon aria-hidden="true" /></span>
      <span><b>{n.title}</b><small>{n.body}</small><small>{n.time}</small></span>
      {!n.read && <i role="img" aria-label="Unread" />}
    </button>
  );
}

/** The top bar of the buyer dashboard: notifications and the account menu. */
export function BuyerBar() {
  const { user, logout, notifications, unreadCount, markAllRead, markNotificationRead, onboardingStatus } = useStore();
  const navigate = useNavigate();
  const hasShop = user?.role === 'seller' || onboardingStatus === 'pending' || onboardingStatus === 'approved';

  return (
    <header className="by-bar">
      <Link to="/" aria-label="Msika home"><MsikaLogo size="md" /></Link>
      <div className="by-bar-end">
        <Popover label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'} className="by-bell"
          button={<><Bell aria-hidden="true" />{unreadCount > 0 && <b>{unreadCount > 9 ? '9+' : unreadCount}</b>}</>}>
          {close => (
            <div className="by-menu by-notifs">
              <div className="by-notifs-head">
                <h2 className="pg-h4">Notifications</h2>
                {unreadCount > 0 && <button type="button" className="by-textbtn" onClick={markAllRead}>Mark all read</button>}
              </div>
              {notifications.length === 0
                ? <p className="px-6 pb-6 text-sm text-gray-600">Nothing yet. Order updates will show up here.</p>
                : <div className="by-notifs-list">
                    {notifications.slice(0, 5).map(n => (
                      <NoteRow key={n.id} n={n} onOpen={() => {
                        markNotificationRead(n.id);
                        close();
                        const { path, params } = getNotificationDestination(n, 'buyer');
                        navigate(params ? `${path}?${new URLSearchParams(params)}` : path);
                      }} />
                    ))}
                  </div>}
              {notifications.length > 5 && <button type="button" className="by-notifs-foot" onClick={() => { close(); navigate('/dashboard?tab=notifications'); }}>See all</button>}
            </div>
          )}
        </Popover>

        <Popover label="Your account" className="by-acct"
          button={<>
            {user?.avatar ? <img src={user.avatar} alt="" className="by-avatar" /> : <span className="by-avatar" aria-hidden="true">{initialsOf(user?.name)}</span>}
            <span className="by-acct-name"><b>{user?.name}</b><small>{user?.role === 'seller' ? 'Buyer and seller' : 'Buyer'}</small></span>
            <ChevronDown aria-hidden="true" />
          </>}>
          {close => (
            <div className="by-menu">
              <div className="by-menu-head"><b>{user?.name}</b><small>{user?.email}</small></div>
              <ul onClick={close}>
                <li><Link to="/dashboard?tab=profile"><UserRound aria-hidden="true" /> My details</Link></li>
                <li><Link to="/shop"><ShoppingBag aria-hidden="true" /> Keep shopping</Link></li>
                <li><Link to={hasShop ? '/seller-dashboard' : '/seller-onboarding'}><Store aria-hidden="true" /> {hasShop ? 'My shop' : 'Open a shop'}</Link></li>
              </ul>
              <ul>
                <li><button type="button" onClick={() => { logout(); navigate('/', { replace: true }); }}><LogOut aria-hidden="true" /> Log out</button></li>
              </ul>
            </div>
          )}
        </Popover>
      </div>
    </header>
  );
}
