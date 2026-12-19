import React from 'react';
import { Printer, X } from 'lucide-react';
import { formatBdt, formatDateShort } from '../lib/format.ts';
import type { OrderView, SiteSettings } from '../types.ts';

interface InvoiceModalProps {
  order: OrderView;
  site?: SiteSettings | null;
  onClose: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({ order, site, onClose }) => {
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-2xl rounded-xl shadow-2xl border border-[#E1E8E3] overflow-hidden my-8">
        <div className="no-print flex items-center justify-between px-6 py-4 border-b border-[#E1E8E3] bg-[#F7F9F7]">
          <h3 className="text-base font-semibold text-[#16211A]">
            Invoice · <span className="font-mono">{order.orderNumber}</span>
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print Invoice
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-[#E1E8E3] text-[#526157] cursor-pointer"
              aria-label="Close invoice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-8 text-sm text-[#16211A]">
          <div className="flex flex-wrap justify-between gap-4 pb-6 border-b border-[#E1E8E3]">
            <div>
              <div className="text-xl font-bold tracking-tight text-[#14532D]">
                {site?.siteName || 'RAJIN BAZAR'}
              </div>
              <p className="text-xs text-[#526157] mt-1">{site?.address}</p>
              <p className="text-xs text-[#526157]">
                {site?.phone} · {site?.email}
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-[#526157]">Invoice Number</div>
              <div className="font-mono font-semibold text-base">{order.orderNumber}</div>
              <div className="text-xs text-[#526157] mt-1">
                {formatDateShort(order.createdAt)}
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-6 py-6 border-b border-[#E1E8E3]">
            <div>
              <div className="text-xs text-[#526157] mb-1">Bill & Deliver To</div>
              <div className="font-semibold">{order.customerName}</div>
              <div className="text-[#526157]">{order.phone}</div>
              {order.email && <div className="text-[#526157]">{order.email}</div>}
              <div className="text-[#526157] mt-1">
                {order.fullAddress}, {order.area}, {order.district}
              </div>
            </div>
            <div className="sm:text-right">
              <div className="text-xs text-[#526157] mb-1">Order & Payment</div>
              <div>
                Method: <span className="font-medium uppercase">{order.paymentMethod}</span>
              </div>
              <div>
                Payment Status: <span className="font-medium">{order.paymentStatus}</span>
              </div>
              <div>
                Order Status: <span className="font-medium">{order.orderStatus}</span>
              </div>
              {order.payment?.transactionId && (
                <div className="font-mono text-xs text-[#526157] mt-1">
                  TX: {order.payment.transactionId}
                </div>
              )}
            </div>
          </div>

          <table className="w-full text-left mt-6 border-collapse">
            <thead>
              <tr className="border-b border-[#E1E8E3] text-xs text-[#526157]">
                <th className="py-2 font-medium">Item</th>
                <th className="py-2 font-medium text-right">Qty</th>
                <th className="py-2 font-medium text-right">Price</th>
                <th className="py-2 font-medium text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {(order.items ?? []).map((item, idx) => (
                <tr key={item.id || idx} className="border-b border-[#EFF3F0]">
                  <td className="py-3">
                    <div className="font-medium">{item.productName}</div>
                    <div className="text-xs text-[#526157]">
                      {item.variantLabel} {item.sku ? `· ${item.sku}` : ''}
                    </div>
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums">{item.quantity}</td>
                  <td className="py-3 text-right font-mono tabular-nums">
                    {formatBdt(item.unitPrice)}
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums font-medium">
                    {formatBdt(item.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-6 flex justify-end">
            <div className="w-full max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between text-[#526157]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatBdt(order.subtotal)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-[#14532D]">
                  <span>Discount {order.couponCode ? `(${order.couponCode})` : ''}</span>
                  <span className="font-mono tabular-nums">-{formatBdt(order.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#526157]">
                <span>
                  Delivery ({order.deliveryZone === 'inside_dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'})
                </span>
                <span className="font-mono tabular-nums">
                  {order.deliveryCharge === 0 ? 'Free' : formatBdt(order.deliveryCharge)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E1E8E3] text-base font-bold">
                <span>Total Payable</span>
                <span className="font-mono tabular-nums text-[#14532D]">
                  {formatBdt(order.totalAmount)}
                </span>
              </div>
            </div>
          </div>

          <p className="mt-8 pt-4 border-t border-[#EFF3F0] text-center text-xs text-[#526157]">
            Thank you for shopping pure with {site?.siteName || 'RAJIN BAZAR'}.
          </p>
        </div>
      </div>
    </div>
  );
};
