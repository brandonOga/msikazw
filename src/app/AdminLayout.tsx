import { Outlet } from 'react-router';
import { Toaster } from 'sonner';
import { StoreProvider } from './context/StoreContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DashboardHeader, HEADER_H } from './components/DashboardHeader';

export { HEADER_H as ADMIN_HEADER_H };

export const AdminLayout = () => {
  return (
    <StoreProvider>
      <div className="pg pg-compact min-h-screen" style={{ paddingTop: HEADER_H }}>
        <DashboardHeader role="admin" />
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </div>
      <Toaster position="top-center" richColors />
    </StoreProvider>
  );
};
