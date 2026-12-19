import React from 'react';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { discountPercent, effectivePrice, formatBdt, localized } from '../lib/format.ts';
import type { ProductItem } from '../types.ts';
import { SafeImage } from './SafeImage.tsx';

interface ProductCardProps {
  product: ProductItem;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { lang, navigate, addToCart, wishlistIds, toggleWishlist } = useStore();
  const saved = wishlistIds.includes(product.id);
  const price = effectivePrice(product.regularPrice, product.discountPrice);
  const off = discountPercent(product.regularPrice, product.discountPrice);
  const defaultVariant = product.variants[0]?.id ?? null;
  const outOfStock = product.stockQty <= 0;

  return (
    <article className="group flex flex-col h-full bg-white border border-[#E1E8E3] rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] bg-[#F7F9F7] overflow-hidden">
        <button
          type="button"
          onClick={() => navigate(`/product/${product.slug}`)}
          className="block w-full h-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-[#14532D]"
          aria-label={localized(lang, product.nameEn, product.nameBn)}
        >
          <SafeImage
            src={product.images[0]?.url}
            alt={localized(lang, product.nameEn, product.nameBn)}
            fallbackLabel={product.nameEn}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        <button
          type="button"
          onClick={() => void toggleWishlist(product.id)}
          aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
          className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center bg-white/95 border border-[#E1E8E3] transition-colors cursor-pointer ${
            saved ? 'text-[#14532D]' : 'text-[#526157] hover:text-[#14532D]'
          }`}
        >
          <Heart className="w-4 h-4" fill={saved ? 'currentColor' : 'none'} />
        </button>

        {off > 0 && (
          <span className="absolute top-3 left-3 bg-[#14532D] text-white text-xs font-mono tabular-nums font-medium px-2.5 py-1 rounded">
            -{off}%
          </span>
        )}
      </div>

      <div className="flex flex-col flex-1 p-4">
        <div className="flex items-center gap-1.5 text-xs text-[#526157] mb-1">
          <span className="truncate">
            {localized(lang, product.categoryNameEn, product.categoryNameBn)}
          </span>
          {product.weight && (
            <>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{product.weight}</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => navigate(`/product/${product.slug}`)}
          className="text-left text-[15px] font-semibold text-[#16211A] hover:text-[#14532D] transition-colors line-clamp-2 leading-snug mb-2 cursor-pointer"
        >
          {localized(lang, product.nameEn, product.nameBn)}
        </button>

        {product.reviewCount > 0 && (
          <div className="flex items-center gap-1 text-xs text-[#526157] mb-3 tabular-nums">
            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            <span className="font-medium text-[#16211A]">{Number(product.ratingAvg).toFixed(1)}</span>
            <span aria-hidden="true">·</span>
            <span>{product.reviewCount}</span>
          </div>
        )}

        <div className="mt-auto pt-3 border-t border-[#EFF3F0] flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="font-mono tabular-nums text-[16px] font-semibold text-[#14532D]">
              {formatBdt(price)}
            </span>
            {off > 0 && (
              <span className="font-mono tabular-nums text-xs text-[#526157] line-through">
                {formatBdt(product.regularPrice)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => void addToCart(product.id, defaultVariant, 1, true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer bg-[#14532D] text-white hover:bg-[#166534] disabled:bg-[#E1E8E3] disabled:text-[#526157] disabled:cursor-not-allowed"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>
              {outOfStock
                ? lang === 'bn'
                  ? 'স্টক শেষ'
                  : 'Sold Out'
                : lang === 'bn'
                  ? 'কার্টে যোগ'
                  : 'Add'}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
};
