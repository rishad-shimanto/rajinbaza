import React from 'react';
import { StoreProvider, useStore } from './context/StoreContext.tsx';
import { Header } from './components/Header.tsx';
import { Footer } from './components/Footer.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { ShopPage } from './pages/ShopPage.tsx';
import { ProductDetailPage } from './pages/ProductDetailPage.tsx';
import { CheckoutPage } from './pages/CheckoutPage.tsx';
import { TrackOrderPage } from './pages/TrackOrderPage.tsx';
import { AccountPage } from './pages/AccountPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';

const NotFoundPage: React.FC = () => {
  const { navigate } = useStore();
  return (
    <div className="max-w-lg mx-auto px-4 py-28 text-center">
      <div className="font-mono text-6xl font-bold text-[#14532D]">404</div>
      <h1 className="text-2xl font-bold text-[#16211A] mt-3">Page not found</h1>
      <p className="text-sm text-[#526157] mt-2">
        The page you are looking for does not exist or has been moved.
      </p>
      <button
        type="button"
        onClick={() => navigate('/')}
        className="mt-6 px-6 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium cursor-pointer"
      >
        Back to Homepage
      </button>
    </div>
  );
};

const RouterView: React.FC = () => {
  const { route } = useStore();
  const pathname = route.split('?')[0] || '/';

  if (pathname.startsWith('/admin')) {
    return (
      <>
        <AdminPage />
        <AuthModal />
      </>
    );
  }

  let page: React.ReactNode;
  if (pathname === '/') page = <HomePage />;
  else if (pathname === '/shop') page = <ShopPage />;
  else if (pathname.startsWith('/product/')) {
    const slug = decodeURIComponent(pathname.slice('/product/'.length));
    page = <ProductDetailPage slug={slug} />;
  } else if (pathname === '/checkout') page = <CheckoutPage />;
  else if (pathname === '/track') page = <TrackOrderPage />;
  else if (pathname === '/account') page = <AccountPage />;
  else page = <NotFoundPage />;

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#16211A]">
      <Header />
      <main className="flex-1">{page}</main>
      <Footer />
      <CartDrawer />
      <AuthModal />
    </div>
  );
};

export default function App() {
  return (
    <StoreProvider>
      <RouterView />
    </StoreProvider>
  );
}
