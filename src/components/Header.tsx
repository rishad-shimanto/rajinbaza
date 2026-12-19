import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { effectivePrice, formatBdt, localized } from '../lib/format.ts';
import { SafeImage } from './SafeImage.tsx';
import {
  getStaticSuggestions,
  isJsonResponse,
  isStaticMode,
} from '../lib/staticCatalog.ts';

interface Suggestion {
  id: number;
  slug: string;
  nameEn: string;
  nameBn: string;
  regularPrice: number;
  discountPrice: number | null;
  imageUrl: string;
  categoryNameEn?: string;
}

export const Header: React.FC = () => {
  const {
    bootstrap,
    lang,
    setLang,
    navigate,
    user,
    cartCount,
    setCartOpen,
    wishlistIds,
    openAuthModal,
  } = useStore();

  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const site = bootstrap?.site;
  const topCategories = (bootstrap?.categories ?? []).filter((c) => !c.parentId);
  const allCategories = bootstrap?.categories ?? [];
  const isAdmin = Boolean(user && ['super_admin', 'admin', 'staff'].includes(user.roleName));

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      if (isStaticMode()) {
        setSuggestions(getStaticSuggestions(trimmed));
        return;
      }
      try {
        const res = await fetch(`/api/search/suggestions?q=${encodeURIComponent(trimmed)}`);
        if (!isJsonResponse(res)) {
          setSuggestions(getStaticSuggestions(trimmed));
          return;
        }
        const data = await res.json();
        setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
      } catch {
        setSuggestions(getStaticSuggestions(trimmed));
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    setMobileMenuOpen(false);
    navigate(query.trim() ? `/shop?q=${encodeURIComponent(query.trim())}` : '/shop');
  };

  return (
    <header className="no-print sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-[#E1E8E3]">
      {/* Slim Dismissible Announcement Bar */}
      {!bannerDismissed && (
        <div className="bg-[#14532D] text-white text-xs h-9 px-4 flex items-center justify-between gap-3">
          <div className="flex-1 text-center truncate">
            {localized(
              lang,
              site?.announcementEn ||
                'Free delivery inside Dhaka on orders over ৳2,000 · Nationwide Cash on Delivery',
              site?.announcementBn || '৳২,০০০+ অর্ডারে ঢাকায় ফ্রি ডেলিভারি · সারাদেশে ক্যাশ অন ডেলিভারি',
            )}
          </div>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            className="p-1 text-white/80 hover:text-white cursor-pointer shrink-0"
            aria-label="Dismiss announcement"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Primary Header Row */}
      <div className="max-w-[1320px] mx-auto px-4 lg:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Mobile menu trigger + Brand wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 -ml-2 text-[#16211A] hover:bg-[#EFF3F0] rounded-lg cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-lg lg:text-xl font-bold tracking-tight text-[#14532D] whitespace-nowrap shrink-0 cursor-pointer"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {site?.siteName || 'RAJIN BAZAR'}
          </button>
        </div>

        {/* Center Live Search Bar */}
        <div ref={searchRef} className="hidden md:block relative flex-1 max-w-md">
          <form onSubmit={handleSearchSubmit} className="relative">
            <input
              type="text"
              value={query}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowSuggestions(true);
              }}
              placeholder={
                lang === 'bn'
                  ? 'মধু, সরিষার তেল, ঘি, মশলা খুঁজুন...'
                  : 'Search honey, mustard oil, ghee, spices...'
              }
              className="w-full h-10 pl-4 pr-10 rounded-lg bg-[#F7F9F7] border border-[#E1E8E3] text-sm text-[#16211A] placeholder:text-[#526157]/75 focus:outline-none focus:border-[#14532D] focus:bg-white transition-colors"
            />
            <button
              type="submit"
              aria-label="Search products"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#526157] hover:text-[#14532D] cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          {showSuggestions && query.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-12 bg-white border border-[#E1E8E3] rounded-xl shadow-xl overflow-hidden z-50">
              {suggestions.length === 0 ? (
                <div className="px-4 py-3 text-sm text-[#526157]">
                  {lang === 'bn' ? 'কোনো পণ্য পাওয়া যায়নি' : 'No matching products found.'}
                </div>
              ) : (
                <ul>
                  {suggestions.map((s) => (
                    <li key={s.id} className="border-b last:border-b-0 border-[#EFF3F0]">
                      <button
                        type="button"
                        onClick={() => {
                          setShowSuggestions(false);
                          setQuery('');
                          navigate(`/product/${s.slug}`);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-[#F7F9F7] transition-colors cursor-pointer"
                      >
                        <SafeImage
                          src={s.imageUrl}
                          alt={s.nameEn}
                          className="w-10 h-10 rounded-md object-cover shrink-0 bg-[#EFF3F0]"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-[#16211A] truncate">
                            {localized(lang, s.nameEn, s.nameBn)}
                          </div>
                          <div className="text-xs text-[#526157]">{s.categoryNameEn}</div>
                        </div>
                        <div className="font-mono tabular-nums text-sm font-semibold text-[#14532D] shrink-0">
                          {formatBdt(effectivePrice(s.regularPrice, s.discountPrice))}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 lg:gap-4 shrink-0">
          <div className="hidden sm:flex items-center border border-[#E1E8E3] rounded-lg p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                lang === 'en' ? 'bg-[#14532D] text-white' : 'text-[#526157] hover:text-[#16211A]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('bn')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                lang === 'bn' ? 'bg-[#14532D] text-white' : 'text-[#526157] hover:text-[#16211A]'
              }`}
            >
              বাং
            </button>
          </div>

          <button
            type="button"
            onClick={() => (user ? navigate('/account?tab=wishlist') : openAuthModal('login'))}
            className="relative p-2 text-[#16211A] hover:bg-[#EFF3F0] rounded-lg transition-colors cursor-pointer"
            aria-label="Wishlist"
          >
            <Heart className="w-5 h-5" />
            {wishlistIds.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#14532D] text-white text-[10px] font-mono font-semibold flex items-center justify-center">
                {wishlistIds.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => (user ? navigate('/account') : openAuthModal('login'))}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#16211A] hover:bg-[#EFF3F0] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <User className="w-4 h-4" />
            <span>
              {user
                ? user.fullName.split(' ')[0]
                : lang === 'bn'
                  ? 'লগইন'
                  : 'Account'}
            </span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="hidden lg:inline-flex items-center px-3 py-2 text-xs font-medium rounded-lg border border-[#14532D] text-[#14532D] hover:bg-[#F0FDF4] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Admin
            </button>
          )}

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Open shopping cart"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="hidden sm:inline">{lang === 'bn' ? 'কার্ট' : 'Cart'}</span>
            <span className="font-mono tabular-nums">({cartCount})</span>
          </button>
        </div>
      </div>

      {/* Desktop Secondary Navigation + Mega Category Menu */}
      <nav className="hidden lg:block border-t border-[#EFF3F0] bg-white">
        <div className="max-w-[1320px] mx-auto px-6 h-11 flex items-center justify-between gap-6">
          <div className="flex items-center gap-7 text-sm font-medium text-[#16211A]">
            <div
              className="relative"
              onMouseEnter={() => setMegaOpen(true)}
              onMouseLeave={() => setMegaOpen(false)}
            >
              <button
                type="button"
                onClick={() => setMegaOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 h-11 text-[#14532D] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{lang === 'bn' ? 'সকল ক্যাটাগরি' : 'All Categories'}</span>
                <ChevronDown className="w-4 h-4" />
              </button>

              {megaOpen && (
                <div className="absolute left-0 top-11 w-[640px] bg-white border border-[#E1E8E3] rounded-b-xl shadow-xl p-6 grid grid-cols-3 gap-5 z-50">
                  {topCategories.map((cat) => {
                    const children = allCategories.filter((c) => c.parentId === cat.id);
                    return (
                      <div key={cat.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setMegaOpen(false);
                            navigate(`/shop?category=${cat.slug}`);
                          }}
                          className="text-sm font-semibold text-[#14532D] hover:underline text-left cursor-pointer"
                        >
                          {localized(lang, cat.nameEn, cat.nameBn)}
                        </button>
                        {children.length > 0 && (
                          <ul className="mt-1.5 space-y-1">
                            {children.map((sub) => (
                              <li key={sub.id}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMegaOpen(false);
                                    navigate(`/shop?category=${sub.slug}`);
                                  }}
                                  className="text-xs text-[#526157] hover:text-[#14532D] cursor-pointer"
                                >
                                  {localized(lang, sub.nameEn, sub.nameBn)}
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="hover:text-[#14532D] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'bn' ? 'সব পণ্য' : 'Shop All'}
            </button>
            {topCategories.slice(0, 4).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate(`/shop?category=${cat.slug}`)}
                className="text-[#526157] hover:text-[#14532D] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {localized(lang, cat.nameEn, cat.nameBn)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => navigate('/track')}
            className="text-xs font-medium text-[#526157] hover:text-[#14532D] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {lang === 'bn' ? 'অর্ডার ট্র্যাক করুন' : 'Track Order'}
          </button>
        </div>
      </nav>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#E1E8E3] bg-white px-4 py-4 space-y-4">
          <form onSubmit={handleSearchSubmit} className="relative">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'bn' ? 'পণ্য খুঁজুন...' : 'Search products...'}
              className="w-full h-10 pl-4 pr-10 rounded-lg bg-[#F7F9F7] border border-[#E1E8E3] text-sm"
            />
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#526157]"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          <div className="grid grid-cols-2 gap-2 text-sm">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigate('/shop');
              }}
              className="text-left px-3 py-2 rounded-lg hover:bg-[#F7F9F7] font-medium"
            >
              {lang === 'bn' ? 'সব পণ্য' : 'Shop All'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigate('/track');
              }}
              className="text-left px-3 py-2 rounded-lg hover:bg-[#F7F9F7] font-medium"
            >
              {lang === 'bn' ? 'অর্ডার ট্র্যাক' : 'Track Order'}
            </button>
            {topCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate(`/shop?category=${cat.slug}`);
                }}
                className="text-left px-3 py-2 rounded-lg hover:bg-[#F7F9F7] text-[#526157]"
              >
                {localized(lang, cat.nameEn, cat.nameBn)}
              </button>
            ))}
          </div>

          <div className="pt-3 border-t border-[#EFF3F0] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (user) navigate('/account');
                  else openAuthModal('login');
                }}
                className="px-4 py-2 rounded-lg border border-[#E1E8E3] text-xs font-medium"
              >
                {user ? user.fullName : lang === 'bn' ? 'লগইন / রেজিস্টার' : 'Login / Register'}
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate('/admin');
                  }}
                  className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-medium"
                >
                  Admin
                </button>
              )}
            </div>
            <div className="flex items-center border border-[#E1E8E3] rounded-lg p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 rounded ${lang === 'en' ? 'bg-[#14532D] text-white' : ''}`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`px-2.5 py-1 rounded ${lang === 'bn' ? 'bg-[#14532D] text-white' : ''}`}
              >
                বাং
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
