import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, ShieldAlert, Tag } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import { BD_DISTRICTS, formatBdt, localized } from '../lib/format.ts';
import type { OrderView, PaymentMethodItem } from '../types.ts';
import { InvoiceModal } from '../components/InvoiceModal.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { SingleImageUploader } from '../components/ImageUploader.tsx';
import { isJsonResponse, isStaticMode } from '../lib/staticCatalog.ts';

function logoHeightClass(size?: string): string {
  if (size === 'sm') return 'h-5 max-w-[64px]';
  if (size === 'lg') return 'h-10 max-w-[120px]';
  return 'h-7 max-w-[88px]';
}

export const CheckoutPage: React.FC = () => {
  const {
    bootstrap,
    lang,
    user,
    cartItems,
    cartSubtotal,
    refreshCart,
    navigate,
    notify,
  } = useStore();

  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [district, setDistrict] = useState('Dhaka');
  const [area, setArea] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [deliveryZone, setDeliveryZone] = useState<'inside_dhaka' | 'outside_dhaka'>('inside_dhaka');
  const [selectedMethodId, setSelectedMethodId] = useState<number | null>(null);
  const [manualTransactionId, setManualTransactionId] = useState('');
  const [senderNumber, setSenderNumber] = useState('');
  const [paymentProofUrl, setPaymentProofUrl] = useState('');
  const [copiedNum, setCopiedNum] = useState(false);
  const [orderNotes, setOrderNotes] = useState('');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(
    null,
  );
  const [couponError, setCouponError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [confirmedOrder, setConfirmedOrder] = useState<OrderView | null>(null);
  const [paymentBanner, setPaymentBanner] = useState<{ mode: string; message: string } | null>(null);
  const [showInvoice, setShowInvoice] = useState(false);

  const paymentMethods: PaymentMethodItem[] = (bootstrap?.paymentMethods ?? []).filter(
    (m) => m.isActive,
  );

  useEffect(() => {
    if (user) {
      if (!customerName) setCustomerName(user.fullName || '');
      if (!phone) setPhone(user.phone || '');
      if (!email) setEmail(user.email || '');
    }
  }, [user, customerName, phone, email]);

  useEffect(() => {
    if (paymentMethods.length > 0 && !paymentMethods.some((m) => m.id === selectedMethodId)) {
      const codMethod = paymentMethods.find((m) => m.processingType === 'cod' || m.provider === 'cod');
      setSelectedMethodId((codMethod ?? paymentMethods[0]).id);
    }
  }, [paymentMethods, selectedMethodId]);

  const activeMethod = paymentMethods.find((m) => m.id === selectedMethodId) ?? null;

  const shipping = bootstrap?.shipping;
  const freeThreshold = Number(shipping?.freeDeliveryThreshold ?? 2000);
  const baseCharge =
    deliveryZone === 'inside_dhaka'
      ? Number(shipping?.insideDhakaCharge ?? 70)
      : Number(shipping?.outsideDhakaCharge ?? 130);
  const deliveryCharge =
    deliveryZone === 'inside_dhaka' && cartSubtotal >= freeThreshold ? 0 : baseCharge;
  const discountAmount = appliedCoupon?.discountAmount ?? 0;
  const grandTotal = Math.max(0, cartSubtotal - discountAmount + deliveryCharge);

  const handleApplyCoupon = async () => {
    setCouponError('');
    if (!couponInput.trim()) return;
    if (isStaticMode()) {
      setCouponError('Coupon verification requires the live backend server.');
      return;
    }
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput.trim(), subtotal: cartSubtotal }),
      });
      if (!isJsonResponse(res)) {
        setCouponError('Coupon verification requires the live backend server.');
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setAppliedCoupon(null);
        setCouponError(data.error || 'Invalid coupon.');
        return;
      }
      setAppliedCoupon({ code: data.code, discountAmount: data.discountAmount });
      notify(`Coupon ${data.code} applied!`);
    } catch {
      setCouponError('Could not check coupon right now.');
    }
  };

  const handleCopyNumber = async (num: string) => {
    try {
      await navigator.clipboard.writeText(num);
      setCopiedNum(true);
      notify('Account number copied.');
      setTimeout(() => setCopiedNum(false), 2000);
    } catch {
      notify('Could not copy automatically. Please copy manually.', 'info');
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cartItems.length === 0) return;
    if (!activeMethod) {
      notify('Please select an active payment method.', 'error');
      return;
    }

    if (activeMethod.processingType === 'manual') {
      if (activeMethod.requiresTransactionId && manualTransactionId.trim().length < 3) {
        notify(`Please enter your ${activeMethod.name} Transaction ID.`, 'error');
        return;
      }
      if (activeMethod.requiresSenderNumber && senderNumber.trim().length < 6) {
        notify(`Please enter your sender mobile/account number for ${activeMethod.name}.`, 'error');
        return;
      }
      if (activeMethod.requiresPaymentProof && !paymentProofUrl) {
        notify(`Please upload a payment proof image for ${activeMethod.name}.`, 'error');
        return;
      }
    }

    if (isStaticMode()) {
      notify(
        'Online checkout requires the live server backend. Please place your order via WhatsApp or Call For Order.',
        'info',
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await authFetch('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName,
          phone,
          email,
          district,
          area,
          fullAddress,
          deliveryZone,
          paymentMethodId: activeMethod.id,
          paymentMethod: activeMethod.slug,
          manualTransactionId: activeMethod.processingType === 'manual' ? manualTransactionId.trim() : '',
          senderNumber: activeMethod.processingType === 'manual' ? senderNumber.trim() : '',
          paymentProofUrl: activeMethod.processingType === 'manual' ? paymentProofUrl : '',
          couponCode: appliedCoupon?.code || '',
          orderNotes,
          items: cartItems.map((ci) => ({
            productId: ci.productId,
            variantId: ci.variantId,
            quantity: ci.quantity,
          })),
        }),
      });
      if (!isJsonResponse(res)) {
        notify(
          'Online checkout requires the live server backend. Please place your order via WhatsApp or Call For Order.',
          'info',
        );
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Could not place order.', 'error');
        return;
      }

      await refreshCart();
      setConfirmedOrder(data.order);
      if (data.payment?.message) {
        setPaymentBanner({ mode: data.payment.mode, message: data.payment.message });
      }
      notify(`Order ${data.order.orderNumber} placed!`);

      // Only redirect externally if live merchant gateway returned a verified checkout URL
      if (data.payment?.mode === 'live' && data.payment?.redirectUrl) {
        window.location.href = data.payment.redirectUrl;
      }
    } catch {
      notify('Order submission failed. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="bg-white border border-[#E1E8E3] rounded-2xl p-8 text-center">
          <div className="w-14 h-14 rounded-full bg-[#F0FDF4] text-[#14532D] flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-[#16211A]">
            {lang === 'bn' ? 'আপনার অর্ডার সফল হয়েছে!' : 'Order Received'}
          </h1>
          <p className="text-sm text-[#526157] mt-2">
            Order ID:{' '}
            <span className="font-mono font-semibold text-[#14532D]">
              {confirmedOrder.orderNumber}
            </span>
          </p>

          {paymentBanner && (
            <div
              className={`mt-5 p-4 rounded-xl text-left text-xs border ${
                paymentBanner.mode === 'demo_unconfigured' || paymentBanner.mode === 'manual'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-[#F0FDF4] border-[#DCFCE7] text-[#14532D]'
              }`}
            >
              <div className="font-semibold mb-1 flex items-center gap-1.5">
                {(paymentBanner.mode === 'demo_unconfigured' ||
                  paymentBanner.mode === 'manual') && <ShieldAlert className="w-4 h-4" />}
                {paymentBanner.mode === 'demo_unconfigured'
                  ? 'Test / Demo Payment Mode'
                  : paymentBanner.mode === 'manual'
                    ? 'Pending Verification'
                    : 'Payment Status'}
              </div>
              <p>{paymentBanner.message}</p>
              {confirmedOrder.payment?.transactionId && (
                <p className="font-mono mt-1.5">
                  Transaction ID: {confirmedOrder.payment.transactionId}
                </p>
              )}
              {confirmedOrder.payment?.senderNumber && (
                <p className="font-mono mt-0.5">
                  Sender Number: {confirmedOrder.payment.senderNumber}
                </p>
              )}
            </div>
          )}

          <div className="mt-6 text-left bg-[#F7F9F7] rounded-xl p-5 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#526157]">Customer</span>
              <span className="font-medium">{confirmedOrder.customerName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#526157]">Delivery</span>
              <span>
                {confirmedOrder.area}, {confirmedOrder.district}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#526157]">Payment Method</span>
              <span className="font-medium">
                {confirmedOrder.paymentMethodName || confirmedOrder.paymentMethod.toUpperCase()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#526157]">Payment Status</span>
              <span className="font-semibold">{confirmedOrder.paymentStatus}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#E1E8E3]">
              <span className="font-semibold">Total Payable</span>
              <span className="font-mono font-bold text-[#14532D]">
                {formatBdt(confirmedOrder.totalAmount)}
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowInvoice(true)}
              className="px-5 py-2.5 rounded-lg border border-[#14532D] text-[#14532D] text-sm font-medium hover:bg-[#F0FDF4] cursor-pointer"
            >
              View / Print Invoice
            </button>
            <button
              type="button"
              onClick={() => navigate(`/track?order=${confirmedOrder.orderNumber}`)}
              className="px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] cursor-pointer"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="px-5 py-2.5 rounded-lg border border-[#E1E8E3] text-[#16211A] text-sm font-medium hover:bg-[#F7F9F7] cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>

        {showInvoice && (
          <InvoiceModal
            order={confirmedOrder}
            site={bootstrap?.site}
            onClose={() => setShowInvoice(false)}
          />
        )}
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#16211A]">Your cart is empty</h1>
        <p className="text-sm text-[#526157] mt-2">
          Add pure organic products before proceeding to checkout.
        </p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="mt-6 px-6 py-3 rounded-lg bg-[#14532D] text-white text-sm font-medium cursor-pointer"
        >
          Browse Products
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1320px] mx-auto px-4 lg:px-6 py-10">
      <h1 className="text-2xl lg:text-3xl font-bold text-[#16211A] mb-8">
        {lang === 'bn' ? 'চেকআউট' : 'Checkout'}
      </h1>

      <form onSubmit={handlePlaceOrder} className="grid lg:grid-cols-[1fr_420px] gap-10 items-start">
        {/* Left: Delivery & Payment Details */}
        <div className="space-y-8">
          <section className="bg-white border border-[#E1E8E3] rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#16211A]">
              1. {lang === 'bn' ? 'ডেলিভারি তথ্য' : 'Delivery Information'}
            </h2>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#526157] mb-1">Full Name *</label>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E1E8E3] text-sm focus:outline-none focus:border-[#14532D]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526157] mb-1">
                  Mobile Number *
                </label>
                <input
                  required
                  placeholder="01XXXXXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E1E8E3] text-sm font-mono focus:outline-none focus:border-[#14532D]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#526157] mb-1">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E1E8E3] text-sm focus:outline-none focus:border-[#14532D]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526157] mb-1">District *</label>
                <select
                  value={district}
                  onChange={(e) => {
                    const d = e.target.value;
                    setDistrict(d);
                    setDeliveryZone(d === 'Dhaka' ? 'inside_dhaka' : 'outside_dhaka');
                  }}
                  className="w-full h-11 px-3 rounded-lg border border-[#E1E8E3] bg-white text-sm"
                >
                  {BD_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526157] mb-1">Area / Thana *</label>
                <input
                  required
                  placeholder="Banani, Dhanmondi..."
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E1E8E3] text-sm focus:outline-none focus:border-[#14532D]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#526157] mb-1">
                Full Delivery Address *
              </label>
              <textarea
                required
                rows={2}
                placeholder="House, road, flat number, nearby landmark"
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                className="w-full p-3.5 rounded-lg border border-[#E1E8E3] text-sm focus:outline-none focus:border-[#14532D]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#526157] mb-1">
                Order Notes (Optional)
              </label>
              <input
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Preferred delivery time or special instruction"
                className="w-full h-11 px-3.5 rounded-lg border border-[#E1E8E3] text-sm focus:outline-none focus:border-[#14532D]"
              />
            </div>
          </section>

          {/* Delivery Zone */}
          <section className="bg-white border border-[#E1E8E3] rounded-xl p-6 space-y-3">
            <h2 className="text-base font-semibold text-[#16211A]">
              2. {lang === 'bn' ? 'ডেলিভারি এরিয়া' : 'Delivery Option'}
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDeliveryZone('inside_dhaka')}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  deliveryZone === 'inside_dhaka'
                    ? 'border-[#14532D] bg-[#F0FDF4]'
                    : 'border-[#E1E8E3] hover:border-[#14532D]'
                }`}
              >
                <div className="flex justify-between font-semibold text-sm text-[#16211A]">
                  <span>Inside Dhaka</span>
                  <span className="font-mono text-[#14532D]">
                    {cartSubtotal >= freeThreshold ? 'Free' : formatBdt(shipping?.insideDhakaCharge ?? 70)}
                  </span>
                </div>
                <p className="text-xs text-[#526157] mt-1">
                  {shipping?.insideDhakaEta || '24–48 hours'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setDeliveryZone('outside_dhaka')}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  deliveryZone === 'outside_dhaka'
                    ? 'border-[#14532D] bg-[#F0FDF4]'
                    : 'border-[#E1E8E3] hover:border-[#14532D]'
                }`}
              >
                <div className="flex justify-between font-semibold text-sm text-[#16211A]">
                  <span>Outside Dhaka</span>
                  <span className="font-mono text-[#14532D]">
                    {formatBdt(shipping?.outsideDhakaCharge ?? 130)}
                  </span>
                </div>
                <p className="text-xs text-[#526157] mt-1">
                  {shipping?.outsideDhakaEta || '3–5 business days'}
                </p>
              </button>
            </div>
          </section>

          {/* Dynamic Payment Methods */}
          <section className="bg-white border border-[#E1E8E3] rounded-xl p-6 space-y-3">
            <h2 className="text-base font-semibold text-[#16211A]">
              3. {lang === 'bn' ? 'পেমেন্ট পদ্ধতি' : 'Payment Method'}
            </h2>
            {paymentMethods.length === 0 ? (
              <p className="text-sm text-[#526157]">
                No payment methods are currently enabled. Please contact store support.
              </p>
            ) : (
              <div className="space-y-2.5">
                {paymentMethods.map((pm) => {
                  const selected = pm.id === activeMethod?.id;
                  const displayNum = pm.merchantNumber || pm.accountNumber;
                  return (
                    <div
                      key={pm.id}
                      className={`rounded-xl border transition-colors ${
                        selected
                          ? 'border-[#14532D] bg-[#F0FDF4]/60'
                          : 'border-[#E1E8E3] hover:border-[#14532D]'
                      }`}
                    >
                      <label className="flex items-start gap-3 p-4 cursor-pointer">
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={selected}
                          onChange={() => {
                            setSelectedMethodId(pm.id);
                            setManualTransactionId('');
                            setSenderNumber('');
                            setPaymentProofUrl('');
                          }}
                          className="mt-1 accent-[#14532D]"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              {pm.logoUrl && (
                                <img
                                  src={pm.logoUrl}
                                  alt={pm.name}
                                  className={`${logoHeightClass(pm.logoSize)} object-contain rounded bg-white border border-[#E1E8E3] p-0.5`}
                                />
                              )}
                              <span className="text-sm font-semibold text-[#16211A]">
                                {pm.name}
                              </span>
                            </div>
                            <span
                              className={`text-[11px] font-medium ${
                                pm.gatewayMode === 'demo_unconfigured'
                                  ? 'text-amber-800'
                                  : 'text-[#14532D]'
                              }`}
                            >
                              {pm.processingType === 'cod'
                                ? 'Pay on Delivery'
                                : pm.processingType === 'manual'
                                  ? 'Manual Verification'
                                  : pm.gatewayMode === 'live'
                                    ? 'Live Gateway'
                                    : 'Demo / Unconfigured'}
                            </span>
                          </div>
                          {pm.description && (
                            <p className="text-xs text-[#526157] mt-1">{pm.description}</p>
                          )}
                          {pm.gatewayNotice && (
                            <p className="text-xs text-amber-800 mt-1.5 flex items-start gap-1">
                              <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                              <span>{pm.gatewayNotice}</span>
                            </p>
                          )}
                        </div>
                      </label>

                      {/* Expanded Manual Mobile Banking / Bank Transfer Fields */}
                      {selected && pm.processingType === 'manual' && (
                        <div className="px-4 pb-4 pt-2 border-t border-[#DCE8DF] space-y-3 text-xs">
                          {(displayNum || pm.bankName) && (
                            <div className="bg-white border border-[#E1E8E3] rounded-lg p-3 space-y-1.5">
                              {displayNum && (
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <span className="text-[#526157]">
                                      {pm.accountType ? `${pm.accountType} Number:` : 'Account Number:'}
                                    </span>{' '}
                                    <span className="font-mono font-bold text-[#14532D] text-sm">
                                      {displayNum}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyNumber(displayNum)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E1E8E3] bg-[#F7F9F7] hover:bg-[#EFF3F0] text-[#16211A] font-medium cursor-pointer"
                                  >
                                    {copiedNum ? (
                                      <Check className="w-3 h-3 text-[#14532D]" />
                                    ) : (
                                      <Copy className="w-3 h-3" />
                                    )}
                                    {copiedNum ? 'Copied' : 'Copy'}
                                  </button>
                                </div>
                              )}
                              {pm.provider === 'bank_transfer' && (
                                <div className="grid sm:grid-cols-2 gap-1.5 pt-1 text-[#16211A]">
                                  {pm.bankName && (
                                    <div>
                                      <span className="text-[#526157]">Bank:</span> {pm.bankName}
                                    </div>
                                  )}
                                  {pm.accountHolderName && (
                                    <div>
                                      <span className="text-[#526157]">Holder:</span>{' '}
                                      {pm.accountHolderName}
                                    </div>
                                  )}
                                  {pm.branchName && (
                                    <div>
                                      <span className="text-[#526157]">Branch:</span>{' '}
                                      {pm.branchName}
                                    </div>
                                  )}
                                  {pm.routingNumber && (
                                    <div className="font-mono">
                                      <span className="text-[#526157] font-sans">Routing:</span>{' '}
                                      {pm.routingNumber}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {pm.instructions && (
                            <p className="text-[#526157] whitespace-pre-line leading-relaxed">
                              {pm.instructions}
                            </p>
                          )}

                          <div className="grid sm:grid-cols-2 gap-3">
                            {(pm.requiresSenderNumber || pm.provider !== 'bank_transfer') && (
                              <div>
                                <label className="block font-medium text-[#16211A] mb-1">
                                  Sender Mobile / Account #{pm.requiresSenderNumber ? ' *' : ''}
                                </label>
                                <input
                                  required={pm.requiresSenderNumber}
                                  value={senderNumber}
                                  onChange={(e) => setSenderNumber(e.target.value)}
                                  placeholder="01XXXXXXXXX"
                                  className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] bg-white font-mono text-sm focus:outline-none focus:border-[#14532D]"
                                />
                              </div>
                            )}
                            {(pm.requiresTransactionId || true) && (
                              <div>
                                <label className="block font-medium text-[#16211A] mb-1">
                                  Transaction ID{pm.requiresTransactionId ? ' *' : ' (Optional)'}
                                </label>
                                <input
                                  required={pm.requiresTransactionId}
                                  value={manualTransactionId}
                                  onChange={(e) => setManualTransactionId(e.target.value)}
                                  placeholder="e.g. BL74K92P1X"
                                  className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] bg-white font-mono text-sm focus:outline-none focus:border-[#14532D]"
                                />
                              </div>
                            )}
                          </div>

                          {(pm.requiresPaymentProof || pm.provider === 'bank_transfer') && (
                            <SingleImageUploader
                              bucket="payment-proofs"
                              value={paymentProofUrl}
                              onChange={setPaymentProofUrl}
                              requireAuthToken={false}
                              label={`Payment Proof Screenshot${pm.requiresPaymentProof ? ' *' : ' (Optional)'}`}
                              placeholder="Upload Payment Receipt / Screenshot"
                              previewClassName="h-14 w-20 object-cover rounded border border-[#E1E8E3] bg-white"
                            />
                          )}

                          <p className="text-[11px] text-amber-800">
                            Manual payments are marked as <strong>Pending Verification</strong> until confirmed by our admin team.
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:sticky lg:top-32 bg-[#F7F9F7] border border-[#E1E8E3] rounded-2xl p-6 space-y-5">
          <h2 className="text-base font-semibold text-[#16211A]">Order Summary</h2>

          <ul className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {cartItems.map((item) => (
              <li key={item.id} className="flex items-center gap-3 text-sm">
                <div className="w-14 h-12 rounded-lg overflow-hidden bg-white border border-[#E1E8E3] shrink-0">
                  <SafeImage src={item.imageUrl} alt={item.nameEn} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-[#16211A] truncate">
                    {localized(lang, item.nameEn, item.nameBn)}
                  </div>
                  <div className="text-xs text-[#526157]">
                    {item.variantLabel} · ×{item.quantity}
                  </div>
                </div>
                <div className="font-mono tabular-nums font-medium shrink-0">
                  {formatBdt(item.lineTotal)}
                </div>
              </li>
            ))}
          </ul>

          {/* Coupon */}
          <div className="pt-4 border-t border-[#E1E8E3]">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#526157]" />
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Coupon (e.g. RAJIN10)"
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#E1E8E3] bg-white text-sm font-mono uppercase focus:outline-none focus:border-[#14532D]"
                />
              </div>
              <button
                type="button"
                onClick={() => void handleApplyCoupon()}
                className="px-4 h-10 rounded-lg border border-[#14532D] text-[#14532D] text-xs font-semibold hover:bg-white cursor-pointer"
              >
                Apply
              </button>
            </div>
            {couponError && <p className="text-xs text-red-600 mt-1.5">{couponError}</p>}
            {appliedCoupon && (
              <p className="text-xs text-[#14532D] mt-1.5 font-medium">
                Applied {appliedCoupon.code}: -{formatBdt(appliedCoupon.discountAmount)}
              </p>
            )}
          </div>

          <div className="space-y-2 pt-4 border-t border-[#E1E8E3] text-sm">
            <div className="flex justify-between text-[#526157]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatBdt(cartSubtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#14532D]">
                <span>Coupon Discount</span>
                <span className="font-mono tabular-nums">-{formatBdt(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#526157]">
              <span>Delivery Charge</span>
              <span className="font-mono tabular-nums">
                {deliveryCharge === 0 ? 'Free' : formatBdt(deliveryCharge)}
              </span>
            </div>
            <div className="flex justify-between pt-3 border-t border-[#E1E8E3] text-base font-bold text-[#16211A]">
              <span>Total Payable</span>
              <span className="font-mono tabular-nums text-[#14532D]">
                {formatBdt(grandTotal)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !activeMethod}
            className="w-full h-12 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#166534] transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? 'Placing Order...'
              : lang === 'bn'
                ? `অর্ডার নিশ্চিত করুন (${formatBdt(grandTotal)})`
                : `Confirm Order · ${formatBdt(grandTotal)}`}
          </button>
        </aside>
      </form>
    </div>
  );
};
