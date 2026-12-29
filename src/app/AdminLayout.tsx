import { Outlet, useLocation } from 'react-router';
import { Toaster } from 'sonner';
import { StoreProvider } from './context/StoreContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AccountBar } from './components/BuyerBar';
import '../styles/admin.css';
import '../styles/buyer.css';

/** Admin pages. The dashboard draws its own sidebar and bar; the other pages get the bar alone. */
function AdminFrame() {
  const { pathname } = useLocation();
  return (
    <div className="pg pg-compact min-h-screen">
      {pathname !== '/admin-dashboard' && <AccountBar side="admin" standalone />}
      <ErrorBoundary>
        <Outlet />
      </ErrorBoundary>
    </div>
  );
}

export const AdminLayout = () => (
  <StoreProvider>
    <AdminFrame />
    <Toaster position="top-center" richColors />
  </StoreProvider>
);
