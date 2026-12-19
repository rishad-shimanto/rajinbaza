import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatBdt, localized } from '../lib/format.ts';
import { SafeImage } from './SafeImage.tsx';

export const CartDrawer: React.FC = () => {
  const {
    bootstrap,
    lang,
    cartOpen,
    setCartOpen,
    cartItems,
    cartSubtotal,
    updateCartQty,
    removeCartItem,
    navigate,
  } = useStore();

  if (!cartOpen) return null;

  const freeThreshold = Number(bootstrap?.shipping?.freeDeliveryThreshold ?? 2000);
  const remaining = Math.max(0, freeThreshold - cartSubtotal);
  const progress = Math.min(100, Math.round((cartSubtotal / Math.max(1, freeThreshold)) * 100));

  return (
    <div className="no-print fixed inset-0 z-[80] flex justify-end">
      <div
        className="absolute inset-0 bg-black/40"
        onClick={() => setCartOpen(false)}
        aria-hidden="true"
      />
      <aside
        className="relative w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-[#E1E8E3]"
        aria-label="Shopping cart"
      >
        <div className="px-5 py-4 border-b border-[#E1E8E3] flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-[#16211A]">
            <ShoppingBag className="w-5 h-5 text-[#14532D]" />
            <span>
              {lang === 'bn' ? 'শপিং কার্ট' : 'Shopping Cart'} ({cartItems.reduce((s, i) => s + i.quantity, 0)})
            </span>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="p-2 rounded-lg text-[#526157] hover:bg-[#EFF3F0] cursor-pointer"
            aria-label="Close cart"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Delivery Progress */}
        {cartItems.length > 0 && (
          <div className="px-5 py-3 bg-[#F7F9F7] border-b border-[#EFF3F0]">
            <p className="text-xs text-[#16211A] mb-2">
              {remaining === 0
                ? lang === 'bn'
                  ? 'অভিনন্দন! ঢাকায় ফ্রি ডেলিভারি আনলক হয়েছে।'
                  : 'Free inside-Dhaka delivery unlocked.'
                : lang === 'bn'
                  ? `ফ্রি ঢাকা ডেলিভারির জন্য আরও ${formatBdt(remaining)} এর পণ্য যোগ করুন।`
                  : `Add ${formatBdt(remaining)} more for free inside-Dhaka delivery.`}
            </p>
            <div className="h-1.5 bg-[#E1E8E3] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#14532D] transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {cartItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-16 h-16 rounded-full bg-[#EFF3F0] text-[#14532D] flex items-center justify-center mb-4">
                <ShoppingBag className="w-7 h-7" strokeWidth={1.5} />
              </div>
              <h3 className="text-base font-semibold text-[#16211A]">
                {lang === 'bn' ? 'আপনার কার্টটি খালি' : 'Your cart is empty'}
              </h3>
              <p className="text-sm text-[#526157] mt-1 max-w-xs">
                {lang === 'bn'
                  ? 'খাঁটি মধু, ঘানিভাঙা তেল ও দেশি ঘি দিয়ে আপনার ঝুড়ি সাজান।'
                  : 'Explore pure honey, wood-pressed oils, desi ghee, and spices.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/shop');
                }}
                className="mt-5 px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] cursor-pointer"
              >
                {lang === 'bn' ? 'কেনাকাটা শুরু করুন' : 'Continue Shopping'}
              </button>
            </div>
          ) : (
            <ul className="space-y-4">
              {cartItems.map((item) => (
                <li
                  key={item.id}
                  className="flex gap-3 pb-4 border-b border-[#EFF3F0] last:border-b-0"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      navigate(`/product/${item.slug}`);
                    }}
                    className="w-20 h-16 rounded-lg overflow-hidden bg-[#F7F9F7] shrink-0 cursor-pointer"
                  >
                    <SafeImage src={item.imageUrl} alt={item.nameEn} />
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCartOpen(false);
                          navigate(`/product/${item.slug}`);
                        }}
                        className="text-sm font-medium text-[#16211A] hover:text-[#14532D] text-left line-clamp-1 cursor-pointer"
                      >
                        {localized(lang, item.nameEn, item.nameBn)}
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeCartItem(item.id)}
                        className="text-[#526157] hover:text-red-600 p-0.5 cursor-pointer"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    {item.variantLabel && (
                      <div className="text-xs text-[#526157] mt-0.5">{item.variantLabel}</div>
                    )}
                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#E1E8E3] rounded-lg">
                        <button
                          type="button"
                          onClick={() => void updateCartQty(item.id, item.quantity - 1)}
                          className="w-7 h-7 flex items-center justify-center text-[#16211A] hover:bg-[#EFF3F0] cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center text-xs font-mono tabular-nums font-medium">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void updateCartQty(item.id, Math.min(item.stockQty || 99, item.quantity + 1))
                          }
                          className="w-7 h-7 flex items-center justify-center text-[#16211A] hover:bg-[#EFF3F0] cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="font-mono tabular-nums text-sm font-semibold text-[#14532D]">
                        {formatBdt(item.lineTotal)}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cartItems.length > 0 && (
          <div className="p-5 border-t border-[#E1E8E3] bg-[#F7F9F7] space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#526157]">{lang === 'bn' ? 'সাবটোটাল' : 'Subtotal'}</span>
              <span className="font-mono tabular-nums text-lg font-bold text-[#16211A]">
                {formatBdt(cartSubtotal)}
              </span>
            </div>
            <p className="text-xs text-[#526157]">
              {lang === 'bn'
                ? 'চেকআউট পেজে ডেলিভারি চার্জ ও কুপন হিসাব করা হবে।'
                : 'Delivery charges and coupon codes are calculated at checkout.'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="py-2.5 rounded-lg border border-[#E1E8E3] bg-white text-sm font-medium text-[#16211A] hover:bg-[#EFF3F0] cursor-pointer"
              >
                {lang === 'bn' ? 'কেনাকাটা চালান' : 'Continue'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/checkout');
                }}
                className="py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] cursor-pointer"
              >
                {lang === 'bn' ? 'চেকআউট করুন' : 'Checkout'}
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
