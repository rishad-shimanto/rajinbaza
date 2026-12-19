import React, { useMemo, useState } from 'react';
import { Check, Package, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatBdt, formatDateShort } from '../lib/format.ts';
import type { OrderView } from '../types.ts';

const TRACK_STEPS = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];
const STEP_LABELS: Record<string, string> = {
  Pending: 'Order Placed',
  Confirmed: 'Order Confirmed',
  Processing: 'Processing',
  Shipped: 'Shipped',
  Delivered: 'Delivered',
};

export const TrackOrderPage: React.FC = () => {
  const { route } = useStore();
  const initialOrder = useMemo(() => {
    const idx = route.indexOf('?');
    return new URLSearchParams(idx >= 0 ? route.slice(idx + 1) : '').get('order') || '';
  }, [route]);

  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [phone, setPhone] = useState('');
  const [order, setOrder] = useState<OrderView | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setOrder(null);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(orderNumber.trim())}&phone=${encodeURIComponent(phone.trim())}`,
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Order not found.');
        return;
      }
      setOrder(data.order);
    } catch {
      setError('Unable to track order right now.');
    } finally {
      setLoading(false);
    }
  };

  const activeIdx = order ? TRACK_STEPS.indexOf(order.orderStatus) : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 lg:px-6 py-12">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-[#16211A]">Track Your Order</h1>
        <p className="text-sm text-[#526157] mt-2">
          Enter your RAJIN BAZAR Order ID and mobile number to see live delivery progress.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="bg-[#F7F9F7] border border-[#E1E8E3] rounded-2xl p-6 grid sm:grid-cols-[1fr_1fr_auto] gap-3"
      >
        <input
          required
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
          placeholder="Order ID (e.g. RB-2026-123456)"
          className="h-11 px-3.5 rounded-lg border border-[#E1E8E3] bg-white text-sm font-mono uppercase focus:outline-none focus:border-[#14532D]"
        />
        <input
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Mobile Number"
          className="h-11 px-3.5 rounded-lg border border-[#E1E8E3] bg-white text-sm font-mono focus:outline-none focus:border-[#14532D]"
        />
        <button
          type="submit"
          disabled={loading}
          className="h-11 px-6 rounded-lg bg-[#14532D] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#166534] cursor-pointer"
        >
          <Search className="w-4 h-4" />
          <span>{loading ? 'Checking...' : 'Track'}</span>
        </button>
      </form>

      {error && (
        <div className="mt-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {order && (
        <div className="mt-8 bg-white border border-[#E1E8E3] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E1E8E3]">
            <div>
              <div className="text-xs text-[#526157]">Order ID</div>
              <div className="font-mono text-xl font-bold text-[#14532D]">{order.orderNumber}</div>
              <div className="text-xs text-[#526157] mt-0.5">
                Placed on {formatDateShort(order.createdAt)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-[#526157]">Status</div>
              <div className="text-base font-semibold text-[#16211A]">{order.orderStatus}</div>
              <div className="text-xs text-[#526157]">
                Payment: <span className="font-semibold text-[#16211A]">{order.paymentStatus}</span> (
                {order.paymentMethodName || order.paymentMethod.toUpperCase()})
              </div>
              {order.payment?.transactionId && order.payment?.mode === 'manual' && (
                <div className="text-[11px] font-mono text-[#526157] mt-0.5">
                  TxID: {order.payment.transactionId}
                </div>
              )}
            </div>
          </div>

          {['Cancelled', 'Returned'].includes(order.orderStatus) ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-center gap-2">
              <Package className="w-5 h-5" />
              <span>This order has been marked as {order.orderStatus}.</span>
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-2 py-2">
              {TRACK_STEPS.map((step, i) => {
                const done = activeIdx >= i;
                return (
                  <div key={step} className="text-center">
                    <div
                      className={`w-9 h-9 rounded-full mx-auto flex items-center justify-center border text-xs font-mono ${
                        done
                          ? 'bg-[#14532D] text-white border-[#14532D]'
                          : 'bg-white text-[#526157] border-[#E1E8E3]'
                      }`}
                    >
                      {done ? <Check className="w-4 h-4" /> : i + 1}
                    </div>
                    <div
                      className={`mt-2 text-[11px] sm:text-xs font-medium ${
                        done ? 'text-[#14532D]' : 'text-[#526157]'
                      }`}
                    >
                      {STEP_LABELS[step]}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-4 border-t border-[#E1E8E3] space-y-2 text-sm">
            {(order.items ?? []).map((it) => (
              <div key={it.id} className="flex justify-between">
                <span>
                  {it.productName} <span className="text-[#526157]">× {it.quantity}</span>
                </span>
                <span className="font-mono tabular-nums">{formatBdt(it.lineTotal)}</span>
              </div>
            ))}
            <div className="flex justify-between pt-3 border-t border-[#EFF3F0] font-bold">
              <span>Total Amount</span>
              <span className="font-mono tabular-nums text-[#14532D]">
                {formatBdt(order.totalAmount)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
