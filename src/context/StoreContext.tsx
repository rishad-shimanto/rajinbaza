import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, authFetch, isFirebaseAvailable, logOut } from '../lib/firebase.ts';
import { getCartSessionKey } from '../lib/cartSession.ts';
import {
  addStaticCartItem,
  buildStaticCartView,
  getStaticBootstrap,
  isJsonResponse,
  isStaticMode,
  readStaticWishlist,
  removeStaticCartItem,
  setStaticMode,
  toggleStaticWishlist,
  updateStaticCartQty,
} from '../lib/staticCatalog.ts';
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

const KNOWN_ROUTE_PREFIXES = ['/shop', '/product/', '/checkout', '/track', '/account', '/admin'];

function shouldUseHashRouting(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.location.hash.startsWith('#/')) return true;
  if (window.location.hostname.endsWith('.github.io')) return true;
  if (import.meta.env.BASE_URL === './') return true;
  return false;
}

function normalizePath(raw: string): string {
  const [pathPart, searchPart] = raw.split('?');
  let cleanPath = pathPart || '/';
  if (!cleanPath.startsWith('/')) cleanPath = `/${cleanPath}`;

  if (
    cleanPath !== '/' &&
    !KNOWN_ROUTE_PREFIXES.some((prefix) =>
      prefix.endsWith('/') ? cleanPath.startsWith(prefix) : cleanPath === prefix || cleanPath.startsWith(`${prefix}/`),
    )
  ) {
    // Strip repository subpath such as /rajin-bazar/ on GitHub Pages or custom subpath hosts
    for (const prefix of KNOWN_ROUTE_PREFIXES) {
      const idx = cleanPath.indexOf(prefix);
      if (idx > 0) {
        cleanPath = cleanPath.slice(idx);
        return searchPart ? `${cleanPath}?${searchPart}` : cleanPath;
      }
    }
    return searchPart ? `/?${searchPart}` : '/';
  }

  return searchPart ? `${cleanPath}?${searchPart}` : cleanPath;
}

function readCurrentRoute(): string {
  if (typeof window === 'undefined') return '/';
  if (window.location.hash.startsWith('#/')) {
    return normalizePath(window.location.hash.slice(1));
  }
  return normalizePath(window.location.pathname + window.location.search);
}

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
  const [route, setRoute] = useState<string>(() => readCurrentRoute());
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
    const target = to.startsWith('/') ? to : `/${to}`;
    if (shouldUseHashRouting()) {
      window.location.hash = `#${target}`;
      setRoute(normalizePath(target));
    } else {
      window.history.pushState({}, '', target);
      setRoute(readCurrentRoute());
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onRouteChange = () => setRoute(readCurrentRoute());
    window.addEventListener('popstate', onRouteChange);
    window.addEventListener('hashchange', onRouteChange);
    return () => {
      window.removeEventListener('popstate', onRouteChange);
      window.removeEventListener('hashchange', onRouteChange);
    };
  }, []);

  const applyStaticCart = useCallback((view: { items: CartItemView[]; subtotal: number; itemCount: number }) => {
    setCartItems(view.items);
    setCartSubtotal(view.subtotal);
    setCartCount(view.itemCount);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (!isJsonResponse(res)) {
        throw new Error('Static host or non-JSON bootstrap response');
      }
      const data = (await res.json()) as BootstrapPayload;
      setStaticMode(false);
      setBootstrap(data);
    } catch {
      setStaticMode(true);
      setBootstrap(getStaticBootstrap());
      applyStaticCart(buildStaticCartView());
      setWishlistIds(readStaticWishlist());
    } finally {
      setLoadingBootstrap(false);
    }
  }, [applyStaticCart]);

  useEffect(() => {
    void refreshBootstrap();
  }, [refreshBootstrap]);

  const cartHeaders = useCallback(() => {
    return { 'x-cart-session': getCartSessionKey() };
  }, []);

  const refreshCart = useCallback(async () => {
    if (isStaticMode()) {
      applyStaticCart(buildStaticCartView());
      return;
    }
    try {
      const res = await authFetch('/api/cart', { headers: cartHeaders() });
      if (!isJsonResponse(res)) {
        applyStaticCart(buildStaticCartView());
        return;
      }
      const data = await res.json();
      setCartItems(Array.isArray(data.items) ? data.items : []);
      setCartSubtotal(Number(data.subtotal ?? 0));
      setCartCount(Number(data.itemCount ?? 0));
    } catch {
      applyStaticCart(buildStaticCartView());
    }
  }, [applyStaticCart, cartHeaders]);

  const refreshWishlist = useCallback(async () => {
    if (isStaticMode()) {
      setWishlistIds(readStaticWishlist());
      return;
    }
    if (!auth?.currentUser) {
      setWishlistIds([]);
      return;
    }
    try {
      const res = await authFetch('/api/account/wishlist');
      if (!isJsonResponse(res)) return;
      const data = await res.json();
      setWishlistIds(Array.isArray(data.productIds) ? data.productIds : []);
    } catch {
      // ignore
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (isStaticMode() || !auth?.currentUser) {
      setUser(null);
      setUnreadNotifications(0);
      if (!isStaticMode()) setWishlistIds([]);
      return;
    }
    try {
      const res = await authFetch('/api/auth/me');
      if (isJsonResponse(res)) {
        const data = await res.json();
        setUser(data.user);
        setUnreadNotifications(Number(data.unreadNotifications ?? 0));
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseAvailable || !auth) {
      setAuthReady(true);
      void refreshCart();
      return;
    }
    let unsub: (() => void) | undefined;
    try {
      unsub = onAuthStateChanged(auth, async (fbUser) => {
        if (fbUser && !isStaticMode()) {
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
          if (!isStaticMode()) setWishlistIds([]);
          setUnreadNotifications(0);
          await refreshCart();
        }
        setAuthReady(true);
      });
    } catch {
      setAuthReady(true);
      void refreshCart();
    }
    return () => {
      if (unsub) unsub();
    };
  }, [refreshUser, refreshCart, refreshWishlist]);

  const handleLogout = useCallback(async () => {
    await logOut();
    setUser(null);
    if (!isStaticMode()) setWishlistIds([]);
    notify(lang === 'bn' ? 'সফলভাবে লগআউট হয়েছে' : 'Signed out successfully', 'info');
    if (route.startsWith('/admin') || route.startsWith('/account')) {
      navigate('/');
    }
  }, [lang, navigate, notify, route]);

  const addToCart = useCallback(
    async (productId: number, variantId: number | null = null, qty = 1, openDrawer = true) => {
      if (isStaticMode()) {
        applyStaticCart(addStaticCartItem(productId, variantId, qty));
        if (openDrawer) setCartOpen(true);
        notify(lang === 'bn' ? 'কার্টে যোগ করা হয়েছে' : 'Added to cart');
        return;
      }
      try {
        const res = await authFetch('/api/cart/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...cartHeaders() },
          body: JSON.stringify({ productId, variantId, quantity: qty }),
        });
        if (!isJsonResponse(res)) {
          setStaticMode(true);
          applyStaticCart(addStaticCartItem(productId, variantId, qty));
          if (openDrawer) setCartOpen(true);
          notify(lang === 'bn' ? 'কার্টে যোগ করা হয়েছে' : 'Added to cart');
          return;
        }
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
        applyStaticCart(addStaticCartItem(productId, variantId, qty));
        if (openDrawer) setCartOpen(true);
        notify(lang === 'bn' ? 'কার্টে যোগ করা হয়েছে' : 'Added to cart');
      }
    },
    [applyStaticCart, cartHeaders, lang, notify],
  );

  const updateCartQty = useCallback(
    async (cartItemId: number, qty: number) => {
      if (isStaticMode()) {
        applyStaticCart(updateStaticCartQty(cartItemId, qty));
        return;
      }
      try {
        const res = await authFetch(`/api/cart/items/${cartItemId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...cartHeaders() },
          body: JSON.stringify({ quantity: qty }),
        });
        if (!isJsonResponse(res)) return;
        const data = await res.json();
        setCartItems(data.items ?? []);
        setCartSubtotal(Number(data.subtotal ?? 0));
        setCartCount(Number(data.itemCount ?? 0));
      } catch {
        applyStaticCart(updateStaticCartQty(cartItemId, qty));
      }
    },
    [applyStaticCart, cartHeaders],
  );

  const removeCartItem = useCallback(
    async (cartItemId: number) => {
      if (isStaticMode()) {
        applyStaticCart(removeStaticCartItem(cartItemId));
        return;
      }
      try {
        const res = await authFetch(`/api/cart/items/${cartItemId}`, {
          method: 'DELETE',
          headers: cartHeaders(),
        });
        if (!isJsonResponse(res)) return;
        const data = await res.json();
        setCartItems(data.items ?? []);
        setCartSubtotal(Number(data.subtotal ?? 0));
        setCartCount(Number(data.itemCount ?? 0));
      } catch {
        applyStaticCart(removeStaticCartItem(cartItemId));
      }
    },
    [applyStaticCart, cartHeaders],
  );

  const openAuthModal = useCallback((mode: 'login' | 'register' | 'forgot' = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

  const toggleWishlist = useCallback(
    async (productId: number) => {
      if (isStaticMode()) {
        const next = toggleStaticWishlist(productId);
        setWishlistIds(next.ids);
        notify(
          next.saved
            ? lang === 'bn'
              ? 'উইশলিস্টে যোগ হয়েছে'
              : 'Saved to wishlist'
            : lang === 'bn'
              ? 'উইশলিস্ট থেকে সরানো হয়েছে'
              : 'Removed from wishlist',
        );
        return;
      }
      if (!auth?.currentUser) {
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
        if (!isJsonResponse(res)) return;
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
