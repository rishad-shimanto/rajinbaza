import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, authFetch, logOut } from '../lib/firebase.ts';
import { getCartSessionKey } from '../lib/cartSession.ts';
import type { BootstrapPayload, CartItemView, Lang, UserContext } from '../types.ts';

interface ToastMsg {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface StoreContextValue {
  bootstrap: BootstrapPayload | null;
  loadingBootstrap: boolean;
  refreshBootstrap: () => Promise<void>;
  lang: Lang;
  setLang: (l: Lang) => void;
  route: string;
  navigate: (to: string) => void;
  user: UserContext | null;
  authReady: boolean;
  unreadNotifications: number;
  refreshUser: () => Promise<void>;
  handleLogout: () => Promise<void>;
  cartItems: CartItemView[];
  cartSubtotal: number;
  cartCount: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  refreshCart: () => Promise<void>;
  addToCart: (productId: number, variantId?: number | null, qty?: number, openDrawer?: boolean) => Promise<void>;
  updateCartQty: (cartItemId: number, qty: number) => Promise<void>;
  removeCartItem: (cartItemId: number) => Promise<void>;
  wishlistIds: number[];
  toggleWishlist: (productId: number) => Promise<void>;
  authModalOpen: boolean;
  authModalMode: 'login' | 'register' | 'forgot';
  openAuthModal: (mode?: 'login' | 'register' | 'forgot') => void;
  closeAuthModal: () => void;
  notify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [loadingBootstrap, setLoadingBootstrap] = useState(true);
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      return localStorage.getItem('rajin_bazar_lang') === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  });
  const [route, setRoute] = useState(() => window.location.pathname + window.location.search);
  const [user, setUser] = useState<UserContext | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [cartItems, setCartItems] = useState<CartItemView[]>([]);
  const [cartSubtotal, setCartSubtotal] = useState(0);
  const [cartCount, setCartCount] = useState(0);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [toasts, setToasts] = useState<ToastMsg[]>([]);

  const notify = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem('rajin_bazar_lang', l);
    } catch {
      // ignore
    }
  }, []);

  const navigate = useCallback((to: string) => {
    if (to.startsWith('http')) {
      return;
    }
    window.history.pushState({}, '', to);
    setRoute(window.location.pathname + window.location.search);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname + window.location.search);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error('Failed to load storefront');
      const data = (await res.json()) as BootstrapPayload;
      setBootstrap(data);
    } catch (err) {
      console.error('Bootstrap error:', err);
    } finally {
      setLoadingBootstrap(false);
    }
  }, []);

  useEffect(() => {
    void refreshBootstrap();
  }, [refreshBootstrap]);

  const cartHeaders = useCallback(() => {
    return { 'x-cart-session': getCartSessionKey() };
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const res = await authFetch('/api/cart', { headers: cartHeaders() });
      if (!res.ok) return;
      const data = await res.json();
      setCartItems(Array.isArray(data.items) ? data.items : []);
      setCartSubtotal(Number(data.subtotal ?? 0));
      setCartCount(Number(data.itemCount ?? 0));
    } catch (err) {
      console.error('Cart load error:', err);
    }
  }, [cartHeaders]);

  const refreshWishlist = useCallback(async () => {
    if (!auth.currentUser) {
      setWishlistIds([]);
      return;
    }
    try {
      const res = await authFetch('/api/account/wishlist');
      if (!res.ok) return;
      const data = await res.json();
      setWishlistIds(Array.isArray(data.productIds) ? data.productIds : []);
    } catch {
      // ignore
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (!auth.currentUser) {
      setUser(null);
      setUnreadNotifications(0);
      setWishlistIds([]);
      return;
    }
    try {
      const res = await authFetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        setUnreadNotifications(Number(data.unreadNotifications ?? 0));
      } else {
        setUser(null);
      }
    } catch (err) {
      console.error('User sync failed:', err);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        await refreshUser();
        try {
          await authFetch('/api/cart/merge', {
            method: 'POST',
            body: JSON.stringify({ sessionKey: getCartSessionKey() }),
          });
        } catch {
          // ignore
        }
        await Promise.all([refreshCart(), refreshWishlist()]);
      } else {
        setUser(null);
        setWishlistIds([]);
        setUnreadNotifications(0);
        await refreshCart();
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [refreshUser, refreshCart, refreshWishlist]);

  const handleLogout = useCallback(async () => {
    await logOut();
    setUser(null);
    setWishlistIds([]);
    notify(lang === 'bn' ? 'সফলভাবে লগআউট হয়েছে' : 'Signed out successfully', 'info');
    if (route.startsWith('/admin') || route.startsWith('/account')) {
      navigate('/');
    }
  }, [lang, navigate, notify, route]);

  const addToCart = useCallback(
    async (productId: number, variantId: number | null = null, qty = 1, openDrawer = true) => {
      try {
        const res = await authFetch('/api/cart/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...cartHeaders() },
          body: JSON.stringify({ productId, variantId, quantity: qty }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          notify(err.error || 'Could not add item to cart.', 'error');
          return;
        }
        const data = await res.json();
        setCartItems(data.items ?? []);
        setCartSubtotal(Number(data.subtotal ?? 0));
        setCartCount(Number(data.itemCount ?? 0));
        if (openDrawer) setCartOpen(true);
        notify(lang === 'bn' ? 'কার্টে যোগ করা হয়েছে' : 'Added to cart');
      } catch {
        notify('Unable to update cart right now.', 'error');
      }
    },
    [cartHeaders, lang, notify],
  );

  const updateCartQty = useCallback(
    async (cartItemId: number, qty: number) => {
      try {
        const res = await authFetch(`/api/cart/items/${cartItemId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...cartHeaders() },
          body: JSON.stringify({ quantity: qty }),
        });
        if (!res.ok) return;
        const data = await res.json();
        setCartItems(data.items ?? []);
        setCartSubtotal(Number(data.subtotal ?? 0));
        setCartCount(Number(data.itemCount ?? 0));
      } catch {
        notify('Could not update quantity.', 'error');
      }
    },
    [cartHeaders, notify],
  );

  const removeCartItem = useCallback(
    async (cartItemId: number) => {
      try {
        const res = await authFetch(`/api/cart/items/${cartItemId}`, {
          method: 'DELETE',
          headers: cartHeaders(),
        });
        if (!res.ok) return;
        const data = await res.json();
        setCartItems(data.items ?? []);
        setCartSubtotal(Number(data.subtotal ?? 0));
        setCartCount(Number(data.itemCount ?? 0));
      } catch {
        notify('Could not remove item.', 'error');
      }
    },
    [cartHeaders, notify],
  );

  const openAuthModal = useCallback((mode: 'login' | 'register' | 'forgot' = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

  const toggleWishlist = useCallback(
    async (productId: number) => {
      if (!auth.currentUser) {
        openAuthModal('login');
        notify(
          lang === 'bn' ? 'উইশলিস্টের জন্য অনুগ্রহ করে সাইন ইন করুন' : 'Please sign in to save items to your wishlist.',
          'info',
        );
        return;
      }
      try {
        const res = await authFetch('/api/account/wishlist/toggle', {
          method: 'POST',
          body: JSON.stringify({ productId }),
        });
        if (!res.ok) return;
        const data = await res.json();
        setWishlistIds((prev) =>
          data.saved ? Array.from(new Set([...prev, productId])) : prev.filter((id) => id !== productId),
        );
        notify(
          data.saved
            ? lang === 'bn'
              ? 'উইশলিস্টে যোগ হয়েছে'
              : 'Saved to wishlist'
            : lang === 'bn'
              ? 'উইশলিস্ট থেকে সরানো হয়েছে'
              : 'Removed from wishlist',
        );
      } catch {
        notify('Could not update wishlist.', 'error');
      }
    },
    [lang, notify, openAuthModal],
  );

  return (
    <StoreContext.Provider
      value={{
        bootstrap,
        loadingBootstrap,
        refreshBootstrap,
        lang,
        setLang,
        route,
        navigate,
        user,
        authReady,
        unreadNotifications,
        refreshUser,
        handleLogout,
        cartItems,
        cartSubtotal,
        cartCount,
        cartOpen,
        setCartOpen,
        refreshCart,
        addToCart,
        updateCartQty,
        removeCartItem,
        wishlistIds,
        toggleWishlist,
        authModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        notify,
      }}
    >
      {children}
      {/* Toast Notifications */}
      <div className="no-print fixed bottom-5 right-5 z-[100] flex flex-col gap-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-lg text-sm font-medium shadow-lg border transition-all ${
              t.tone === 'error'
                ? 'bg-red-50 text-red-900 border-red-200'
                : t.tone === 'info'
                  ? 'bg-white text-[#16211A] border-[#E1E8E3]'
                  : 'bg-[#14532D] text-white border-[#14532D]'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
};

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
