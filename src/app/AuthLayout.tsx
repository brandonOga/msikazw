import { Outlet, useLocation } from 'react-router';
import { Toaster } from 'sonner';
import { StoreProvider } from './context/StoreContext';
import { slotFor } from '../lib/session';

// Auth pages - completely bare, no header or footer
export const AuthLayout = () => {
  // /admin/login uses the admin's own login, so start afresh when moving between them
  const slot = slotFor(useLocation().pathname);
  return (
    <StoreProvider key={slot}>
      <div className="min-h-screen bg-white flex flex-col">
        <main className="flex-1 flex flex-col">
          <Outlet />
        </main>
      </div>
      <Toaster position="top-center" richColors />
    </StoreProvider>
  );
};
