import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Bell, ChevronDown, ChevronRight, ExternalLink, FileText, Info, LayoutDashboard, LogOut, Menu, Package, Settings, ShoppingBag, ShoppingCart, Store, UserRound } from 'lucide-react';
import { useStore, type Notification } from '../context/StoreContext';
import { getNotificationDestination } from '../../lib/notificationDestination';
import { MsikaLogo } from './MsikaLogo';
import { AdminSearch } from './AdminSearch';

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

/** The top bar of the buyer dashboard. */
export function BuyerBar() {
  return <AccountBar side="buyer" />;
}

/**
 * The top bar of the buyer, seller and admin dashboards: notifications and the account menu
 * (and search, for admins).
 * `onMenu` adds a menu button on phones, for a sidebar that slides in.
 * `standalone` is for pages without the sidebar: the logo always shows and the bar doesn't stick.
 */
export function AccountBar({ side, onMenu, standalone }: { side: 'buyer' | 'seller' | 'admin'; onMenu?: () => void; standalone?: boolean }) {
  const { user, notifications, unreadCount, markAllRead, markNotificationRead } = useStore();
  const navigate = useNavigate();
  const home = side === 'admin' ? '/admin-dashboard' : side === 'seller' ? '/seller-dashboard' : '/dashboard';

  return (
    <header className={`by-bar${standalone ? ' is-standalone' : ''}`}>
      {onMenu && <button type="button" className="by-bell by-menu-btn" aria-label="Open the menu" onClick={onMenu}><Menu aria-hidden="true" /></button>}
      <Link to="/" aria-label="Msika home"><MsikaLogo size="md" /></Link>
      {side === 'admin' && <AdminSearch />}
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
                        const { path, params } = getNotificationDestination(n, side);
                        navigate(params ? `${path}?${new URLSearchParams(params)}` : path);
                      }} />
                    ))}
                  </div>}
              {notifications.length > 5 && <button type="button" className="by-notifs-foot" onClick={() => { close(); navigate(`${home}?tab=notifications`); }}>See all</button>}
            </div>
          )}
        </Popover>

        <Popover label="Your account" className="by-acct"
          button={<>
            {user?.avatar ? <img src={user.avatar} alt="" className="by-avatar" /> : <span className="by-avatar" aria-hidden="true">{initialsOf(user?.name)}</span>}
            <span className="by-acct-name"><b>{user?.name}</b><small>{side === 'admin' ? 'Admin' : user?.role === 'seller' ? 'Buyer and seller' : side === 'seller' ? 'Applying to sell' : 'Buyer'}</small></span>
            <ChevronDown aria-hidden="true" />
          </>}>
          {close => <AccountMenu side={side} close={close} />}
        </Popover>
      </div>
    </header>
  );
}

/**
 * The account menu, the same in the dashboards and the site header.
 * `site` is for the site header: it adds the cart and leaves out "Keep shopping".
 */
export function AccountMenu({ side, close, site }: { side: 'buyer' | 'seller' | 'admin'; close: () => void; site?: { cartCount: number; openCart: () => void } }) {
  const { user, logout, onboardingStatus } = useStore();
  const navigate = useNavigate();
  const hasShop = user?.role === 'seller' || onboardingStatus === 'pending' || onboardingStatus === 'approved' || onboardingStatus === 'rejected';
  return (
    <div className="by-menu">
      <div className="by-menu-head"><b>{user?.name}</b><small>{user?.email}</small></div>
      {side === 'admin' ? (
        <ul onClick={close}>
          <li><Link to="/admin-dashboard"><LayoutDashboard aria-hidden="true" /> Dashboard</Link></li>
          <li><Link to="/admin-dashboard?tab=settings"><Settings aria-hidden="true" /> Settings</Link></li>
          {!site && <li><Link to="/" target="_blank"><ExternalLink aria-hidden="true" /> View the site</Link></li>}
        </ul>
      ) : (
        <ul onClick={close}>
          {/* The same menu everywhere; on the seller dashboard the shop comes first */}
          {side === 'seller' && <li><Link to="/seller-dashboard"><Store aria-hidden="true" /> My shop</Link></li>}
          <li><Link to="/dashboard"><LayoutDashboard aria-hidden="true" /> My purchases</Link></li>
          <li><Link to="/dashboard?tab=profile"><UserRound aria-hidden="true" /> My details</Link></li>
          {side === 'buyer' && <li><Link to={hasShop ? '/seller-dashboard' : '/seller-onboarding'}><Store aria-hidden="true" /> {hasShop ? 'My shop' : 'Open a shop'}</Link></li>}
          {site
            ? <li><button type="button" onClick={site.openCart}><ShoppingCart aria-hidden="true" /> Cart{site.cartCount > 0 && <span className="by-menu-count">{site.cartCount}</span>}</button></li>
            : <li><Link to="/shop"><ShoppingBag aria-hidden="true" /> Keep shopping</Link></li>}
        </ul>
      )}
      <ul>
        <li><button type="button" className="by-menu-out" onClick={() => { close(); logout(); navigate(side === 'admin' ? '/admin/login' : '/', { replace: true }); }}><LogOut aria-hidden="true" /> Log out</button></li>
      </ul>
    </div>
  );
}

/**
 * The card at the top of a dashboard sidebar: who you are, how things stand, and a link.
 * The same on the buyer and seller dashboards.
 */
export function SideProfile({ picture, name, detail, status, tone, link }: {
  picture?: string; name: string; detail?: string;
  status: string; tone: 'live' | 'wait' | 'off';
  link: { label: string; onClick: () => void };
}) {
  return (
    <section className="by-who" aria-label="Your account">
      <div className="by-who-top">
        {picture ? <img src={picture} alt="" className="by-who-pic" /> : <span className="by-who-pic" aria-hidden="true">{initialsOf(name)}</span>}
        <span className="min-w-0"><b>{name}</b>{detail && <small>{detail}</small>}</span>
      </div>
      <p className={`by-who-chip is-${tone}`}><i aria-hidden="true" />{status}</p>
      <button type="button" className="by-who-link" onClick={link.onClick}>{link.label}<ChevronRight aria-hidden="true" /></button>
    </section>
  );
}
