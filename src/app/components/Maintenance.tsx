import { Link, Outlet } from 'react-router';
import { MessageCircle, Wrench } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSiteSettings } from '../../lib/siteSettings';

/** Shows the page, or a "back soon" notice while an admin has switched on maintenance mode. Admins still see the site. */
export function MaintenanceGate() {
  const { maintenance } = useSiteSettings();
  const { user } = useStore();

  if (!maintenance) return <Outlet />;

  if (user?.role === 'admin') return (
    <>
      <p className="bg-brand-yellow text-brand-black text-center text-sm px-4 py-2.5" style={{ fontWeight: 600 }}>
        Maintenance mode is on. Shoppers see a “back soon” page instead of this.{' '}
        <Link to="/admin-dashboard?tab=settings" className="underline">Turn it off</Link>
      </p>
      <Outlet />
    </>
  );

  return (
    <section className="pg-wrap py-24 flex flex-col items-center text-center gap-5" aria-labelledby="maintenance-title">
      <Wrench className="w-10 h-10 text-brand-green" aria-hidden="true" />
      <h1 id="maintenance-title" className="pg-h2">Back soon</h1>
      <p className="max-w-md text-gray-600" style={{ fontSize: 'var(--text-lg)', lineHeight: 1.55 }}>
        Msika is down for a short update. Your orders and payments are safe. Please check back in a little while.
      </p>
      <a href="https://wa.me/263778108027" target="_blank" rel="noopener noreferrer" className="pg-btn">
        <MessageCircle aria-hidden="true" /> Message us on WhatsApp
      </a>
    </section>
  );
}
