import { Outlet } from 'react-router';
import { Toaster } from 'sonner';
import { StoreProvider } from './context/StoreContext';
import { ErrorBoundary } from './components/ErrorBoundary';

// The buyer dashboard brings its own menu and top bar.
export const BuyerLayout = () => {
  return (
    <StoreProvider>
      <div className="pg min-h-screen">
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </div>
      <Toaster position="top-center" richColors />
    </StoreProvider>
  );
};
