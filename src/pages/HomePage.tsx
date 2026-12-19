import React, { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, ShieldCheck, Star, Truck, Leaf } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { localized } from '../lib/format.ts';
import type { ProductItem, ReviewItem } from '../types.ts';
import { ProductCard } from '../components/ProductCard.tsx';
import { SafeImage } from '../components/SafeImage.tsx';

import {
  isJsonResponse,
  isStaticMode,
  STATIC_PRODUCTS,
  STATIC_REVIEWS,
} from '../lib/staticCatalog.ts';

function formatCountdown(targetIso?: string) {
  const target = targetIso ? new Date(targetIso).getTime() : Date.now() + 12 * 3600 * 1000;
  const diff = Math.max(0, target - Date.now());
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return {
    h: String(h).padStart(2, '0'),
    m: String(m).padStart(2, '0'),
    s: String(s).padStart(2, '0'),
  };
}

export const HomePage: React.FC = () => {
  const { bootstrap, lang, navigate } = useStore();
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [slideIdx, setSlideIdx] = useState(0);
  const [timer, setTimer] = useState(() => formatCountdown(bootstrap?.homepage?.flashSaleEndIso));

  const heroBanners = (bootstrap?.banners ?? []).filter((b) => b.placement === 'hero');
  const promoBanner = (bootstrap?.banners ?? []).find((b) => b.placement === 'promo');
  const topCategories = (bootstrap?.categories ?? []).filter((c) => !c.parentId);
  const hp = bootstrap?.homepage;

  useEffect(() => {
    let active = true;
    (async () => {
      if (isStaticMode()) {
        if (active) {
          setProducts(STATIC_PRODUCTS);
          setReviews(STATIC_REVIEWS);
          setLoading(false);
        }
        return;
      }
      try {
        const [prodRes, revRes] = await Promise.all([
          fetch('/api/products?limit=24'),
          fetch('/api/reviews/recent'),
        ]);
        if (!isJsonResponse(prodRes)) {
          if (active) {
            setProducts(STATIC_PRODUCTS);
            setReviews(STATIC_REVIEWS);
          }
          return;
        }
        const prodJson = await prodRes.json();
        const revJson = isJsonResponse(revRes) ? await revRes.json() : { reviews: [] };
        if (active) {
          setProducts(prodJson.products ?? []);
          setReviews(revJson.reviews ?? []);
        }
      } catch {
        if (active) {
          setProducts(STATIC_PRODUCTS);
          setReviews(STATIC_REVIEWS);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (heroBanners.length <= 1) return;
    const t = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % heroBanners.length);
    }, 6500);
    return () => clearInterval(t);
  }, [heroBanners.length]);

  useEffect(() => {
    const t = setInterval(() => {
      setTimer(formatCountdown(hp?.flashSaleEndIso));
    }, 1000);
    return () => clearInterval(t);
  }, [hp?.flashSaleEndIso]);

  const activeBanner = heroBanners[slideIdx] ?? heroBanners[0];
  const flashSale = products.filter((p) => p.isFlashSale).slice(0, 4);
  const bestSellers = products.filter((p) => p.isBestSeller).slice(0, 4);
  const newArrivals = products.filter((p) => p.isNewArrival).slice(0, 4);
  const combos = products.filter((p) => p.isCombo).slice(0, 4);
  const discounted = products
    .filter((p) => p.discountPrice && p.discountPrice < p.regularPrice)
    .slice(0, 4);
  const featured = products.filter((p) => p.isFeatured).slice(0, 4);

  const renderSection = (
    titleEn: string,
    titleBn: string,
    items: ProductItem[],
    shopLink: string,
    rightSlot?: React.ReactNode,
  ) => {
    if (!loading && items.length === 0) return null;
    return (
      <section className="max-w-[1320px] mx-auto px-4 lg:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#16211A]">
              {localized(lang, titleEn, titleBn)}
            </h2>
          </div>
          <div className="flex items-center gap-4">
            {rightSlot}
            <button
              type="button"
              onClick={() => navigate(shopLink)}
              className="inline-flex items-center gap-1 text-sm font-medium text-[#14532D] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{lang === 'bn' ? 'সব দেখুন' : 'View All'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[4/5] rounded-xl bg-[#EFF3F0] animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-16 lg:space-y-20">
      {/* 1. Hero Banner Slider */}
      <section className="relative bg-[#F7F9F7] border-b border-[#E1E8E3]">
        <div className="max-w-[1320px] mx-auto px-4 lg:px-6 py-8 lg:py-12">
          <div className="relative rounded-2xl overflow-hidden bg-[#14532D] aspect-[16/10] sm:aspect-[16/7] lg:aspect-[21/8]">
            {activeBanner && (
              <>
                <SafeImage
                  src={activeBanner.imageUrl}
                  alt={localized(lang, activeBanner.titleEn, activeBanner.titleBn)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0A2A16]/90 via-[#0A2A16]/60 to-transparent" />
                <div className="relative z-10 h-full flex flex-col justify-center px-6 sm:px-10 lg:px-14 max-w-2xl">
                  <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-bold text-white leading-[1.12] tracking-tight">
                    {localized(lang, activeBanner.titleEn, activeBanner.titleBn)}
                  </h1>
                  <p className="mt-3 sm:mt-4 text-sm sm:text-base text-white/85 max-w-xl leading-relaxed">
                    {localized(lang, activeBanner.subtitleEn, activeBanner.subtitleBn)}
                  </p>
                  <div className="mt-5 sm:mt-7 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigate(activeBanner.ctaLink || '/shop')}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-white text-[#14532D] text-sm font-semibold hover:bg-[#EFF3F0] transition-colors cursor-pointer"
                    >
                      <span>{localized(lang, activeBanner.ctaLabelEn, activeBanner.ctaLabelBn)}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/track')}
                      className="inline-flex items-center px-5 py-3 rounded-lg border border-white/40 text-white text-sm font-medium hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      {lang === 'bn' ? 'অর্ডার ট্র্যাক' : 'Track Order'}
                    </button>
                  </div>
                </div>
              </>
            )}

            {heroBanners.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setSlideIdx((prev) => (prev - 1 + heroBanners.length) % heroBanners.length)
                  }
                  aria-label="Previous banner"
                  className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 text-[#14532D] items-center justify-center hover:bg-white cursor-pointer z-20"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSlideIdx((prev) => (prev + 1) % heroBanners.length)}
                  aria-label="Next banner"
                  className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 text-[#14532D] items-center justify-center hover:bg-white cursor-pointer z-20"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-20">
                  {heroBanners.map((b, i) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSlideIdx(i)}
                      aria-label={`Go to slide ${i + 1}`}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        i === slideIdx ? 'w-7 bg-white' : 'w-2 bg-white/50'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* 3-Item Quiet Value Strip */}
          <div className="grid sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-[#E1E8E3]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#EFF3F0] text-[#14532D] flex items-center justify-center shrink-0">
                <Leaf className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#16211A]">
                  {lang === 'bn' ? '১০০% খাঁটি ও প্রাকৃতিক' : 'Farm-Direct Purity'}
                </div>
                <div className="text-xs text-[#526157]">
                  {lang === 'bn' ? 'সরাসরি কৃষক ও খামারি থেকে সংগৃহীত' : 'Single-origin honey, oils & ghee'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#EFF3F0] text-[#14532D] flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#16211A]">
                  {lang === 'bn' ? 'সারাদেশে দ্রুত ডেলিভারি' : 'Nationwide Delivery'}
                </div>
                <div className="text-xs text-[#526157]">
                  {lang === 'bn' ? 'ঢাকায় ২৪–৪৮ ঘন্টা, বাইরে ৩–৫ দিন' : 'Dhaka 24–48h · All 64 districts'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#EFF3F0] text-[#14532D] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#16211A]">
                  {lang === 'bn' ? 'নিরাপদ পেমেন্ট ও COD' : 'Secure Payments & COD'}
                </div>
                <div className="text-xs text-[#526157]">
                  {lang === 'bn' ? 'বিকাশ, নগদ, কার্ড ও ক্যাশ অন ডেলিভারি' : 'Cash on Delivery, bKash, Nagad & Card'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Categories */}
      {(hp?.showFeaturedCategories ?? true) && topCategories.length > 0 && (
        <section className="max-w-[1320px] mx-auto px-4 lg:px-6">
          <div className="flex items-end justify-between mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-[#16211A]">
              {lang === 'bn' ? 'জনপ্রিয় ক্যাটাগরি' : 'Shop by Category'}
            </h2>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="text-sm font-medium text-[#14532D] hover:underline cursor-pointer"
            >
              {lang === 'bn' ? 'সব পণ্য' : 'Browse All'}
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {topCategories.slice(0, 6).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate(`/shop?category=${cat.slug}`)}
                className="group text-left bg-white border border-[#E1E8E3] rounded-xl overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all cursor-pointer"
              >
                <div className="aspect-[4/3] bg-[#F7F9F7] overflow-hidden">
                  <SafeImage
                    src={cat.imageUrl}
                    alt={localized(lang, cat.nameEn, cat.nameBn)}
                    fallbackLabel={cat.nameEn}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="p-3">
                  <div className="text-sm font-semibold text-[#16211A] group-hover:text-[#14532D] truncate">
                    {localized(lang, cat.nameEn, cat.nameBn)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 3. Flash Sale with Countdown */}
      {(hp?.showFlashSale ?? true) &&
        renderSection(
          'Flash Sale',
          'ফ্ল্যাশ সেল',
          flashSale,
          '/shop?flashsale=true',
          <div className="flex items-center gap-1.5 font-mono tabular-nums text-xs">
            <span className="text-[#526157] mr-1">
              {lang === 'bn' ? 'শেষ হতে বাকি:' : 'Ends in:'}
            </span>
            <span className="px-2 py-1 rounded bg-[#14532D] text-white font-semibold">{timer.h}h</span>
            <span className="px-2 py-1 rounded bg-[#14532D] text-white font-semibold">{timer.m}m</span>
            <span className="px-2 py-1 rounded bg-[#14532D] text-white font-semibold">{timer.s}s</span>
          </div>,
        )}

      {/* 4. Best Selling Products */}
      {(hp?.showBestSellers ?? true) &&
        renderSection('Best Selling Products', 'সর্বাধিক বিক্রিত পণ্য', bestSellers, '/shop?bestseller=true')}

      {/* 5. Combo Promo Banner */}
      {promoBanner && (hp?.showCombos ?? true) && (
        <section className="max-w-[1320px] mx-auto px-4 lg:px-6">
          <div className="rounded-2xl border border-[#E1E8E3] bg-[#EFF3F0] overflow-hidden grid lg:grid-cols-2 items-stretch">
            <div className="p-8 lg:p-12 flex flex-col justify-center">
              <h2 className="text-2xl lg:text-3xl font-bold text-[#14532D] tracking-tight">
                {localized(lang, promoBanner.titleEn, promoBanner.titleBn)}
              </h2>
              <p className="mt-3 text-sm lg:text-base text-[#526157] max-w-md leading-relaxed">
                {localized(lang, promoBanner.subtitleEn, promoBanner.subtitleBn)}
              </p>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => navigate(promoBanner.ctaLink || '/shop?category=combo-offers')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#166534] transition-colors cursor-pointer"
                >
                  <span>{localized(lang, promoBanner.ctaLabelEn, promoBanner.ctaLabelBn)}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="aspect-[16/10] lg:aspect-auto lg:h-full">
              <SafeImage
                src={promoBanner.imageUrl}
                alt={promoBanner.titleEn}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </section>
      )}

      {/* 6. Special Combo Offers */}
      {(hp?.showCombos ?? true) &&
        renderSection('Special Combo Offers', 'বিশেষ কম্বো অফার', combos, '/shop?combo=true')}

      {/* 7. New Arrival Products */}
      {(hp?.showNewArrivals ?? true) &&
        renderSection('New Arrivals', 'নতুন পণ্য', newArrivals, '/shop?newarrival=true')}

      {/* 8. Featured & Discounted */}
      {(hp?.showFeaturedProducts ?? true) &&
        renderSection('Featured Essentials', 'বাছাইকৃত পণ্য', featured, '/shop?featured=true')}

      {(hp?.showDiscounted ?? true) &&
        discounted.length > 0 &&
        renderSection('Discounted Deals', 'বিশেষ ছাড়', discounted, '/shop?discounted=true')}

      {/* 9. Customer Reviews */}
      {(hp?.showReviews ?? true) && reviews.length > 0 && (
        <section className="max-w-[1320px] mx-auto px-4 lg:px-6">
          <h2 className="text-2xl font-bold tracking-tight text-[#16211A] mb-6">
            {lang === 'bn' ? 'ক্রেতাদের মতামত' : 'Customer Reviews'}
          </h2>
          <div className="grid md:grid-cols-3 gap-5">
            {reviews.slice(0, 3).map((r) => (
              <div
                key={r.id}
                className="bg-[#F7F9F7] border border-[#E1E8E3] rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-0.5 text-amber-500 mb-3">
                    {Array.from({ length: r.rating }).map((_, idx) => (
                      <Star key={idx} className="w-4 h-4 fill-amber-500" />
                    ))}
                  </div>
                  <p className="text-sm text-[#16211A] leading-relaxed">“{r.comment}”</p>
                </div>
                <div className="mt-5 pt-3 border-t border-[#E1E8E3] text-xs text-[#526157]">
                  <span className="font-semibold text-[#16211A]">{r.reviewerName}</span>
                  {r.productName && (
                    <>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{r.productName}</span>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
