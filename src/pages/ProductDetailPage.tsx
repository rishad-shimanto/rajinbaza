import React, { useEffect, useState } from 'react';
import { Heart, Minus, Phone, Plus, ShoppingBag, Star, Truck, ZoomIn } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import { getRecentlyViewedSlugs, pushRecentlyViewedSlug } from '../lib/cartSession.ts';
import {
  discountPercent,
  effectivePrice,
  formatBdt,
  formatDateShort,
  localized,
  safeUrl,
} from '../lib/format.ts';
import {
  getStaticProductBySlug,
  isJsonResponse,
  isStaticMode,
  STATIC_PRODUCTS,
} from '../lib/staticCatalog.ts';
import type { ProductItem, ProductPageSettings, ReviewItem } from '../types.ts';
import { SafeImage } from '../components/SafeImage.tsx';
import { ProductCard } from '../components/ProductCard.tsx';

const DEFAULT_PDP_SETTINGS: ProductPageSettings = {
  whatsappNumber: '8801700000000',
  callPhoneNumber: '+880 1700-000000',
  showBrand: true,
  addToCartLabel: 'ADD TO CART',
  addToCartBg: '#F97316',
  buyNowLabel: 'BUY NOW',
  buyNowBg: '#14532D',
  whatsappLabel: 'Order On WhatsApp',
  whatsappBg: '#16A34A',
  callLabel: 'Call For Order',
  callBg: '#1E3A8A',
};

function safeHex(val: string | undefined, fallback: string): string {
  if (val && /^#[0-9A-Fa-f]{6}$/.test(val.trim())) return val.trim();
  return fallback;
}

const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.21 8.21 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c.02 4.54-3.68 8.23-8.22 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.57.12.17 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.06-.1-.23-.17-.48-.29Z" />
  </svg>
);

export const ProductDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const {
    bootstrap,
    lang,
    navigate,
    addToCart,
    wishlistIds,
    toggleWishlist,
    user,
    openAuthModal,
    notify,
  } = useStore();

  const [product, setProduct] = useState<ProductItem | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [related, setRelated] = useState<ProductItem[]>([]);
  const [recentProducts, setRecentProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [manualGalleryPick, setManualGalleryPick] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [qty, setQty] = useState(1);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setSelectedImageIdx(0);
      setManualGalleryPick(false);
      setQty(1);
      const applyFallback = () => {
        const fb = getStaticProductBySlug(slug);
        if (!active) return;
        setProduct(fb.product);
        setReviews(fb.reviews);
        setRelated(fb.related);
        setSelectedVariantId(fb.product?.variants?.[0]?.id ?? null);
        if (fb.product) {
          document.title = fb.product.seoTitle || `${fb.product.nameEn} — RAJIN BAZAR`;
          pushRecentlyViewedSlug(fb.product.slug);
        }
        const recentSlugs = getRecentlyViewedSlugs().filter((s) => s !== slug).slice(0, 4);
        if (recentSlugs.length) {
          setRecentProducts(
            recentSlugs
              .map((rs) => STATIC_PRODUCTS.find((p) => p.slug === rs))
              .filter((p): p is ProductItem => Boolean(p)),
          );
        }
      };

      try {
        if (isStaticMode()) {
          applyFallback();
          return;
        }
        const res = await fetch(`/api/products/${encodeURIComponent(slug)}`);
        if (!isJsonResponse(res)) {
          if (res.status === 404 && (res.headers.get('content-type') || '').includes('application/json')) {
            if (active) setProduct(null);
            return;
          }
          applyFallback();
          return;
        }
        const data = await res.json();
        if (active) {
          setProduct(data.product);
          setReviews(data.reviews ?? []);
          setRelated(data.related ?? []);
          setSelectedVariantId(data.product?.variants?.[0]?.id ?? null);
          document.title = data.product?.seoTitle || `${data.product?.nameEn} — RAJIN BAZAR`;
          pushRecentlyViewedSlug(data.product.slug);
        }

        const recentSlugs = getRecentlyViewedSlugs().filter((s) => s !== slug).slice(0, 4);
        if (recentSlugs.length) {
          const allRes = await fetch('/api/products?limit=24');
          if (isJsonResponse(allRes)) {
            const allData = await allRes.json();
            if (active) {
              const list: ProductItem[] = allData.products ?? [];
              setRecentProducts(
                recentSlugs
                  .map((rs) => list.find((p) => p.slug === rs))
                  .filter((p): p is ProductItem => Boolean(p)),
              );
            }
          }
        }
      } catch {
        applyFallback();
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-[1320px] mx-auto px-4 lg:px-6 py-12 grid lg:grid-cols-2 gap-10 bg-white">
        <div className="aspect-[4/3] rounded-2xl bg-[#F3F4F6] animate-pulse" />
        <div className="space-y-4">
          <div className="h-8 w-3/4 bg-[#F3F4F6] rounded animate-pulse" />
          <div className="h-6 w-1/3 bg-[#F3F4F6] rounded animate-pulse" />
          <div className="h-24 w-full bg-[#F3F4F6] rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-[1320px] mx-auto px-4 py-24 text-center bg-white">
        <h1 className="text-2xl font-bold text-[#1F2937]">Product not found</h1>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="mt-5 px-6 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium cursor-pointer"
        >
          Return to Shop
        </button>
      </div>
    );
  }

  const pdp: ProductPageSettings = {
    ...DEFAULT_PDP_SETTINGS,
    whatsappNumber: bootstrap?.site?.whatsapp || DEFAULT_PDP_SETTINGS.whatsappNumber,
    callPhoneNumber: bootstrap?.site?.phone || DEFAULT_PDP_SETTINGS.callPhoneNumber,
    ...(bootstrap?.productPage ?? {}),
  };

  const activeVariant = product.variants.find((v) => v.id === selectedVariantId) ?? null;
  const regPrice = activeVariant ? activeVariant.price : product.regularPrice;
  const discPrice = activeVariant ? activeVariant.discountPrice : product.discountPrice;
  const price = effectivePrice(regPrice, discPrice);
  const off = discountPercent(regPrice, discPrice);
  const stock = activeVariant ? activeVariant.stockQty : product.stockQty;
  const clampedQty = stock > 0 ? Math.min(Math.max(1, qty), stock) : 1;
  const saved = wishlistIds.includes(product.id);
  const images = product.images.length
    ? product.images
    : [{ id: 0, productId: product.id, url: '', altText: product.nameEn, sortOrder: 0 }];
  const displayImageUrl =
    !manualGalleryPick && activeVariant?.imageUrl
      ? activeVariant.imageUrl
      : images[selectedImageIdx]?.url;

  const productTitle = localized(lang, product.nameEn, product.nameBn);
  const waDigits = (pdp.whatsappNumber || bootstrap?.site?.whatsapp || '').replace(/\D+/g, '');
  const waMessage = [
    `Hello RAJIN BAZAR, I would like to order:`,
    `Product: ${product.nameEn}${activeVariant ? ` (${activeVariant.label})` : ''}`,
    `Quantity: ${clampedQty}`,
    `Price: ${formatBdt(price)} each`,
    `Total: ${formatBdt(price * clampedQty)}`,
  ].join('\n');
  const waHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(waMessage)}`
    : `https://wa.me/?text=${encodeURIComponent(waMessage)}`;

  const telClean = (pdp.callPhoneNumber || bootstrap?.site?.phone || '').replace(/[^+\d]/g, '');
  const telHref = telClean ? `tel:${telClean}` : '#';

  const handleBuyNow = async () => {
    if (stock <= 0) return;
    await addToCart(product.id, activeVariant?.id ?? null, clampedQty, false);
    navigate('/checkout');
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await authFetch(`/api/products/${product.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating: reviewRating, comment: reviewComment }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Could not submit review.', 'error');
        return;
      }
      setReviews((prev) => [data.review, ...prev]);
      setReviewComment('');
      notify('Thank you for your review!');
    } catch {
      notify('Failed to submit review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="bg-white">
      <div className="max-w-[1320px] mx-auto px-4 lg:px-6 py-8 lg:py-12 space-y-16">
        {/* Breadcrumb */}
        <nav className="text-xs text-[#6B7280] flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="hover:text-[#14532D] cursor-pointer"
          >
            Home
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={() => navigate(`/shop?category=${product.categorySlug}`)}
            className="hover:text-[#14532D] cursor-pointer"
          >
            {localized(lang, product.categoryNameEn, product.categoryNameBn)}
          </button>
          <span>/</span>
          <span className="text-[#1F2937] truncate">{productTitle}</span>
        </nav>

        {/* Main Split Module */}
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-14 items-start">
          {/* Left: Product Gallery with Zoom */}
          <div className="space-y-3 lg:sticky lg:top-28">
            <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-white border border-[#E5E7EB]">
              <SafeImage
                src={displayImageUrl}
                alt={productTitle}
                fallbackLabel={product.nameEn}
                className={`w-full h-full object-cover transition-transform duration-300 ${
                  zoomed ? 'scale-150 cursor-zoom-out' : 'cursor-zoom-in'
                }`}
              />
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                aria-label="Toggle zoom"
                className="absolute bottom-3 right-3 p-2.5 rounded-lg bg-white/95 border border-[#E5E7EB] text-[#1F2937] hover:text-[#14532D] cursor-pointer shadow-xs"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={img.id || i}
                    type="button"
                    onClick={() => {
                      setSelectedImageIdx(i);
                      setManualGalleryPick(true);
                      setZoomed(false);
                    }}
                    className={`w-20 h-16 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer bg-white ${
                      i === selectedImageIdx && (manualGalleryPick || !activeVariant?.imageUrl)
                        ? 'border-[#F97316]'
                        : 'border-[#E5E7EB] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <SafeImage src={img.url} alt={`${product.nameEn} ${i + 1}`} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Clean Reference-Matched Purchase Block */}
          <div className="space-y-5 bg-white">
            {/* Title & Wishlist */}
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-3xl font-bold text-[#1F2937] leading-tight tracking-tight">
                  {productTitle}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#6B7280]">
                  <span className="font-mono">SKU: {activeVariant?.sku || product.sku}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    <strong className="text-[#1F2937]">{Number(product.ratingAvg).toFixed(1)}</strong>
                    <span>({reviews.length})</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={stock > 0 ? 'text-[#16A34A] font-semibold' : 'text-red-600 font-semibold'}>
                    {stock > 0 ? `In Stock (${stock})` : 'Out of Stock'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void toggleWishlist(product.id)}
                aria-label="Save to wishlist"
                className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  saved
                    ? 'border-[#F97316] bg-orange-50 text-[#F97316]'
                    : 'border-[#E5E7EB] text-[#6B7280] hover:border-[#1F2937] hover:text-[#1F2937]'
                }`}
              >
                <Heart className="w-4 h-4" fill={saved ? 'currentColor' : 'none'} />
              </button>
            </div>

            {/* Price Row: Orange Selling Price, Grey Strikethrough Original, Green Discount Badge */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span className="font-mono tabular-nums text-3xl sm:text-[34px] font-extrabold text-[#F97316]">
                {formatBdt(price)}
              </span>
              {off > 0 && (
                <>
                  <span className="font-mono tabular-nums text-lg text-[#9CA3AF] line-through">
                    {formatBdt(regPrice)}
                  </span>
                  <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-[#16A34A] text-white">
                    Save {off}%
                  </span>
                </>
              )}
            </div>

            {/* Product Divider */}
            <hr className="border-t border-[#E5E7EB]" />

            {/* Variations */}
            {product.variants.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-[#374151] mb-2">
                  {lang === 'bn' ? 'সাইজ / ওজন বেছে নিন' : 'Select Option'}
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(v.id);
                        setManualGalleryPick(false);
                        setZoomed(false);
                        setQty((q) => (v.stockQty > 0 ? Math.min(Math.max(1, q), v.stockQty) : 1));
                      }}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        v.id === activeVariant?.id
                          ? 'border-[#14532D] bg-[#F0FDF4] text-[#14532D]'
                          : 'border-[#D1D5DB] bg-white text-[#374151] hover:border-[#14532D]'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Modern Quantity Selector */}
            <div className="flex items-center gap-4 pt-1">
              <span className="text-sm font-medium text-[#374151]">
                {lang === 'bn' ? 'পরিমাণ' : 'Quantity'}
              </span>
              <div className="inline-flex items-center rounded-lg border border-[#D1D5DB] bg-white h-11 overflow-hidden">
                <button
                  type="button"
                  disabled={stock <= 0 || clampedQty <= 1}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-11 h-full flex items-center justify-center text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span
                  aria-live="polite"
                  className="w-12 h-full flex items-center justify-center border-x border-[#E5E7EB] font-mono tabular-nums text-sm font-bold text-[#1F2937]"
                >
                  {stock > 0 ? clampedQty : 0}
                </span>
                <button
                  type="button"
                  disabled={stock <= 0 || clampedQty >= stock}
                  onClick={() => setQty((q) => Math.min(Math.max(1, stock), q + 1))}
                  aria-label="Increase quantity"
                  className="w-11 h-full flex items-center justify-center text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              {stock > 0 && clampedQty >= stock && (
                <span className="text-xs text-amber-700 font-medium">Max stock reached</span>
              )}
            </div>

            {/* 4 Action Buttons in Exact 2-Column Grid */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              {/* Row 1, Left: ADD TO CART */}
              <button
                type="button"
                disabled={stock <= 0}
                onClick={() => void addToCart(product.id, activeVariant?.id ?? null, clampedQty, true)}
                style={{ backgroundColor: safeHex(pdp.addToCartBg, '#F97316') }}
                className="h-12 px-3 rounded-lg text-white font-bold text-xs sm:text-sm tracking-wide inline-flex items-center justify-center gap-2 hover:brightness-95 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50 shadow-xs"
              >
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span className="truncate">{pdp.addToCartLabel || 'ADD TO CART'}</span>
              </button>

              {/* Row 1, Right: BUY NOW */}
              <button
                type="button"
                disabled={stock <= 0}
                onClick={() => void handleBuyNow()}
                style={{ backgroundColor: safeHex(pdp.buyNowBg, '#14532D') }}
                className="h-12 px-3 rounded-lg text-white font-bold text-xs sm:text-sm tracking-wide inline-flex items-center justify-center gap-2 hover:brightness-95 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50 shadow-xs"
              >
                <span className="truncate">{pdp.buyNowLabel || 'BUY NOW'}</span>
              </button>

              {/* Row 2, Left: Order On WhatsApp */}
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                style={{ backgroundColor: safeHex(pdp.whatsappBg, '#16A34A') }}
                className="h-12 px-3 rounded-lg text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 hover:brightness-95 active:scale-[0.99] transition-all shadow-xs"
              >
                <WhatsAppIcon className="w-4 h-4 shrink-0" />
                <span className="truncate">{pdp.whatsappLabel || 'Order On WhatsApp'}</span>
              </a>

              {/* Row 2, Right: Call For Order */}
              <a
                href={telHref}
                style={{ backgroundColor: safeHex(pdp.callBg, '#1E3A8A') }}
                className="h-12 px-3 rounded-lg text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 hover:brightness-95 active:scale-[0.99] transition-all shadow-xs"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span className="truncate">{pdp.callLabel || 'Call For Order'}</span>
              </a>
            </div>

            {/* Brand Row Below Buttons */}
            {pdp.showBrand !== false && (product.brandLogoUrl || product.brandName) && (
              <div className="pt-2 flex items-center gap-3 text-sm text-[#4B5563]">
                <span className="font-medium text-[#6B7280]">Brand:</span>
                <div className="inline-flex items-center gap-2">
                  {product.brandLogoUrl && safeUrl(product.brandLogoUrl) && (
                    <img
                      src={safeUrl(product.brandLogoUrl)}
                      alt={product.brandName || 'Brand logo'}
                      className="h-8 max-w-[120px] object-contain rounded border border-[#E5E7EB] bg-white px-1.5 py-0.5"
                    />
                  )}
                  {product.brandName && (
                    <span className="font-semibold text-[#1F2937]">{product.brandName}</span>
                  )}
                </div>
              </div>
            )}

            {/* Description & Delivery Info */}
            {localized(lang, product.descriptionEn, product.descriptionBn) && (
              <div className="pt-3 border-t border-[#F3F4F6]">
                <p className="text-sm text-[#4B5563] leading-relaxed">
                  {localized(lang, product.descriptionEn, product.descriptionBn)}
                </p>
              </div>
            )}

            <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl p-4 flex items-start gap-3 text-xs text-[#4B5563]">
              <Truck className="w-4 h-4 text-[#14532D] shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-[#1F2937]">Fast Bangladesh Delivery:</span>{' '}
                Inside Dhaka 24–48 hours, Outside Dhaka 3–5 business days. Cash on Delivery, bKash,
                Nagad, Rocket, Bank Transfer &amp; Card supported.
              </div>
            </div>

            {/* Specifications */}
            {product.specifications.length > 0 && (
              <div className="pt-2">
                <h3 className="text-sm font-semibold text-[#1F2937] mb-3">Specifications</h3>
                <dl className="divide-y divide-[#F3F4F6] border border-[#E5E7EB] rounded-xl overflow-hidden text-sm">
                  {product.specifications.map((s, idx) => (
                    <div key={idx} className="grid grid-cols-3 px-4 py-2.5 bg-white">
                      <dt className="text-[#6B7280]">{s.key}</dt>
                      <dd className="col-span-2 text-[#1F2937] font-medium">{s.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>

        {/* Reviews Section */}
        <section className="pt-10 border-t border-[#E5E7EB] grid lg:grid-cols-3 gap-10">
          <div>
            <h2 className="text-xl font-bold text-[#1F2937]">Customer Reviews</h2>
            <div className="mt-2 flex items-center gap-2">
              <span className="font-mono text-4xl font-bold text-[#14532D]">
                {Number(product.ratingAvg).toFixed(1)}
              </span>
              <div className="text-xs text-[#6B7280]">
                <div className="flex text-amber-500">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${i < Math.round(Number(product.ratingAvg)) ? 'fill-amber-500' : ''}`}
                    />
                  ))}
                </div>
                <div className="mt-0.5">{reviews.length} verified &amp; customer reviews</div>
              </div>
            </div>

            <form
              onSubmit={handleSubmitReview}
              className="mt-6 space-y-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl p-5"
            >
              <h3 className="text-sm font-semibold text-[#1F2937]">Write a Review</h3>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReviewRating(n)}
                    className="p-1 cursor-pointer"
                    aria-label={`Rate ${n} stars`}
                  >
                    <Star
                      className={`w-5 h-5 ${n <= reviewRating ? 'text-amber-500 fill-amber-500' : 'text-[#D1D5DB]'}`}
                    />
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                required
                minLength={4}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder={
                  user ? 'Share your experience with this product...' : 'Sign in to write a review'
                }
                className="w-full p-3 rounded-lg border border-[#E5E7EB] bg-white text-sm focus:outline-none focus:border-[#14532D]"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="w-full h-10 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] cursor-pointer"
              >
                {user
                  ? submittingReview
                    ? 'Submitting...'
                    : 'Submit Review'
                  : 'Sign In to Review'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 space-y-4">
            {reviews.length === 0 ? (
              <p className="text-sm text-[#6B7280] py-6">
                No reviews yet. Be the first to review this product.
              </p>
            ) : (
              reviews.map((r) => (
                <div key={r.id} className="pb-4 border-b border-[#F3F4F6]">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-sm font-semibold text-[#1F2937]">
                      {r.reviewerName}
                      {r.isVerifiedPurchase && (
                        <span className="ml-2 text-xs font-normal text-[#16A34A]">
                          · Verified Purchase
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-[#6B7280]">{formatDateShort(r.createdAt)}</span>
                  </div>
                  <div className="flex gap-0.5 text-amber-500 my-1.5">
                    {Array.from({ length: r.rating }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-amber-500" />
                    ))}
                  </div>
                  <p className="text-sm text-[#4B5563] leading-relaxed">{r.comment}</p>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Related Products */}
        {related.length > 0 && (
          <section>
            <h2 className="text-xl font-bold text-[#1F2937] mb-6">Related Products</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* Recently Viewed */}
        {recentProducts.length > 0 && (
          <section>
            <h2 className="text-xl font-bold text-[#1F2937] mb-6">Recently Viewed</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {recentProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
