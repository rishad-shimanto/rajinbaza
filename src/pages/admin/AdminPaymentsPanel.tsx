import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Eye,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import { formatBdt, formatDateShort } from '../../lib/format.ts';
import type { PaymentMethodItem, PaymentTransactionItem } from '../../types.ts';
import { SingleImageUploader } from '../../components/ImageUploader.tsx';

interface AdminPaymentsPanelProps {
  onChanged: () => Promise<void>;
  notify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const EMPTY_FORM = {
  name: '',
  provider: 'custom',
  logoUrl: '',
  logoSize: 'md' as 'sm' | 'md' | 'lg',
  description: '',
  accountNumber: '',
  merchantNumber: '',
  accountType: 'Personal',
  bankName: '',
  accountHolderName: '',
  branchName: '',
  routingNumber: '',
  instructions: '',
  requiresTransactionId: true,
  requiresSenderNumber: true,
  requiresPaymentProof: false,
  processingType: 'manual' as 'manual' | 'automatic' | 'cod',
  isActive: true,
  displayOrder: 10,
};

function logoHeightClass(size?: string): string {
  if (size === 'sm') return 'h-6 max-w-[72px]';
  if (size === 'lg') return 'h-12 max-w-[132px]';
  return 'h-8 max-w-[96px]';
}

export const AdminPaymentsPanel: React.FC<AdminPaymentsPanelProps> = ({
  onChanged,
  notify,
}) => {
  const [tab, setTab] = useState<'methods' | 'transactions'>('methods');
  const [methods, setMethods] = useState<PaymentMethodItem[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransactionItem[]>([]);
  const [txFilter, setTxFilter] = useState<'Pending Verification' | 'Approved' | 'Rejected' | 'all'>(
    'Pending Verification',
  );
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [verifyModal, setVerifyModal] = useState<{
    tx: PaymentTransactionItem;
    decision: 'Approved' | 'Rejected';
  } | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [verifying, setVerifying] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, tRes] = await Promise.all([
        authFetch('/api/admin/payment-methods'),
        authFetch(`/api/admin/payment-transactions?status=${encodeURIComponent(txFilter)}`),
      ]);
      if (mRes.ok) {
        const md = await mRes.json();
        setMethods(md.paymentMethods ?? []);
      }
      if (tRes.ok) {
        const td = await tRes.json();
        setTransactions(td.transactions ?? []);
      }
    } catch (err) {
      console.error('Load payment settings error:', err);
    } finally {
      setLoading(false);
    }
  }, [txFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, displayOrder: methods.length + 1 });
    setFormOpen(true);
  };

  const openEdit = (pm: PaymentMethodItem) => {
    setEditingId(pm.id);
    setForm({
      name: pm.name,
      provider: pm.provider || 'custom',
      logoUrl: pm.logoUrl || '',
      logoSize: (['sm', 'md', 'lg'].includes(pm.logoSize) ? pm.logoSize : 'md') as
        | 'sm'
        | 'md'
        | 'lg',
      description: pm.description || '',
      accountNumber: pm.accountNumber || '',
      merchantNumber: pm.merchantNumber || '',
      accountType: pm.accountType || 'Personal',
      bankName: pm.bankName || '',
      accountHolderName: pm.accountHolderName || '',
      branchName: pm.branchName || '',
      routingNumber: pm.routingNumber || '',
      instructions: pm.instructions || '',
      requiresTransactionId: Boolean(pm.requiresTransactionId),
      requiresSenderNumber: Boolean(pm.requiresSenderNumber),
      requiresPaymentProof: Boolean(pm.requiresPaymentProof),
      processingType: (['manual', 'automatic', 'cod'].includes(pm.processingType)
        ? pm.processingType
        : 'manual') as 'manual' | 'automatic' | 'cod',
      isActive: Boolean(pm.isActive),
      displayOrder: Number(pm.displayOrder) || 0,
    });
    setFormOpen(true);
  };

  const handleSaveMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch(
        editingId ? `/api/admin/payment-methods/${editingId}` : '/api/admin/payment-methods',
        {
          method: editingId ? 'PATCH' : 'POST',
          body: JSON.stringify({
            ...form,
            displayOrder: Number(form.displayOrder) || 0,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Could not save payment method.', 'error');
        return;
      }
      setFormOpen(false);
      await Promise.all([loadData(), onChanged()]);
      notify(editingId ? 'Payment method updated.' : 'Custom payment method added.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (pm: PaymentMethodItem) => {
    const res = await authFetch(`/api/admin/payment-methods/${pm.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !pm.isActive }),
    });
    if (res.ok) {
      await Promise.all([loadData(), onChanged()]);
      notify(`${pm.name} ${pm.isActive ? 'disabled' : 'enabled'}.`);
    } else {
      notify('Could not toggle payment method.', 'error');
    }
  };

  const handleDeleteMethod = async (pm: PaymentMethodItem) => {
    const res = await authFetch(`/api/admin/payment-methods/${pm.id}`, { method: 'DELETE' });
    if (res.ok) {
      await Promise.all([loadData(), onChanged()]);
      notify(`${pm.name} deleted.`);
    } else {
      notify('Could not delete payment method.', 'error');
    }
  };

  const handleConfirmVerify = async () => {
    if (!verifyModal) return;
    setVerifying(true);
    try {
      const res = await authFetch(
        `/api/admin/payment-transactions/${verifyModal.tx.id}/verify`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            decision: verifyModal.decision,
            adminNotes: adminNotes.trim(),
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Could not verify transaction.', 'error');
        return;
      }
      setVerifyModal(null);
      setAdminNotes('');
      await Promise.all([loadData(), onChanged()]);
      notify(
        `Payment ${verifyModal.decision.toLowerCase()} for ${verifyModal.tx.orderNumber || 'order'}.`,
      );
    } finally {
      setVerifying(false);
    }
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case 'Approved':
      case 'Paid':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'Rejected':
      case 'Failed':
        return 'bg-red-50 text-red-800 border-red-200';
      case 'Pending Verification':
        return 'bg-amber-50 text-amber-900 border-amber-200';
      default:
        return 'bg-[#EFF3F0] text-[#526157] border-[#E1E8E3]';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#16211A]">Payment Settings &amp; Verification</h2>
          <p className="text-xs text-[#526157] mt-0.5">
            Configure manual mobile banking, bank transfer, COD, card methods, custom logos, and verify customer payments. API secrets stay strictly on the server.
          </p>
        </div>
        {tab === 'methods' && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add New Payment Method
          </button>
        )}
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-2 border-b border-[#E1E8E3]">
        <button
          type="button"
          onClick={() => setTab('methods')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 cursor-pointer transition-colors ${
            tab === 'methods'
              ? 'border-[#14532D] text-[#14532D]'
              : 'border-transparent text-[#526157] hover:text-[#16211A]'
          }`}
        >
          Payment Methods ({methods.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('transactions')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 cursor-pointer transition-colors ${
            tab === 'transactions'
              ? 'border-[#14532D] text-[#14532D]'
              : 'border-transparent text-[#526157] hover:text-[#16211A]'
          }`}
        >
          Transaction History &amp; Verification
        </button>
      </div>

      {tab === 'methods' && (
        <div className="bg-white border border-[#E1E8E3] rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F7F9F7] border-b border-[#E1E8E3] text-xs text-[#526157]">
              <tr>
                <th className="px-4 py-3 font-medium">Method &amp; Logo</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Account / Gateway Details</th>
                <th className="px-4 py-3 font-medium">Order</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFF3F0]">
              {loading && methods.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#526157]">
                    Loading payment methods...
                  </td>
                </tr>
              ) : (
                methods.map((pm) => (
                  <tr key={pm.id} className="hover:bg-[#F7F9F7]/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {pm.logoUrl ? (
                          <img
                            src={pm.logoUrl}
                            alt={pm.name}
                            className={`${logoHeightClass(pm.logoSize)} object-contain rounded border border-[#E1E8E3] bg-white p-0.5 shrink-0`}
                          />
                        ) : (
                          <div className="w-10 h-8 rounded border border-[#E1E8E3] bg-[#F7F9F7] flex items-center justify-center text-[#526157] shrink-0">
                            <CreditCard className="w-4 h-4" />
                          </div>
                        )}
                        <div>
                          <div className="font-semibold text-[#16211A]">{pm.name}</div>
                          <div className="text-[11px] text-[#526157] uppercase">{pm.provider}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="capitalize font-medium text-[#16211A]">
                        {pm.processingType}
                      </span>
                      {pm.processingType === 'manual' && (
                        <div className="text-[11px] text-[#526157]">
                          {[
                            pm.requiresTransactionId && 'TxID',
                            pm.requiresSenderNumber && 'Sender#',
                            pm.requiresPaymentProof && 'Proof',
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'No proof required'}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#526157]">
                      {pm.processingType === 'automatic' ? (
                        <div
                          className={`inline-flex items-center gap-1 ${
                            pm.gatewayConfigured ? 'text-[#14532D]' : 'text-amber-800'
                          }`}
                        >
                          {!pm.gatewayConfigured && <ShieldAlert className="w-3.5 h-3.5 shrink-0" />}
                          <span>
                            {pm.gatewayConfigured
                              ? 'Live server credentials configured'
                              : 'Credentials not configured (Pending mode)'}
                          </span>
                        </div>
                      ) : pm.provider === 'bank_transfer' ? (
                        <div>
                          <div className="text-[#16211A] font-medium">
                            {pm.bankName || 'Set bank name'}
                          </div>
                          <div className="font-mono">{pm.accountNumber || '—'}</div>
                        </div>
                      ) : pm.processingType === 'cod' ? (
                        <span>Pay cash on delivery</span>
                      ) : (
                        <div className="font-mono">
                          {pm.merchantNumber || pm.accountNumber || (
                            <span className="text-amber-700 font-sans">Set number</span>
                          )}
                          {pm.accountType ? ` (${pm.accountType})` : ''}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{pm.displayOrder}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(pm)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                          pm.isActive
                            ? 'bg-emerald-50 text-[#14532D] border-emerald-200'
                            : 'bg-[#EFF3F0] text-[#526157] border-[#E1E8E3]'
                        }`}
                      >
                        {pm.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(pm)}
                        className="p-1.5 text-[#526157] hover:text-[#14532D] cursor-pointer"
                        aria-label="Edit payment method"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteMethod(pm)}
                        className="p-1.5 text-[#526157] hover:text-red-600 cursor-pointer"
                        aria-label="Delete payment method"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'transactions' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['Pending Verification', 'Pending Verification'],
                ['Approved', 'Approved'],
                ['Rejected', 'Rejected'],
                ['all', 'All Transactions'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTxFilter(key)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                  txFilter === key
                    ? 'bg-[#14532D] text-white border-[#14532D]'
                    : 'bg-white text-[#526157] border-[#E1E8E3] hover:border-[#14532D]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="bg-white border border-[#E1E8E3] rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F7F9F7] border-b border-[#E1E8E3] text-xs text-[#526157]">
                <tr>
                  <th className="px-4 py-3 font-medium">Order / Date</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Method &amp; Amount</th>
                  <th className="px-4 py-3 font-medium">TxID / Sender / Proof</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Verify</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF3F0]">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-[#526157]">
                      No transactions in this filter.
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#F7F9F7]/60">
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-[#14532D]">
                          {tx.orderNumber || `#${tx.orderId}`}
                        </div>
                        <div className="text-[11px] text-[#526157]">
                          {formatDateShort(tx.createdAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-medium text-[#16211A]">{tx.customerName || '—'}</div>
                        <div className="font-mono text-[#526157]">{tx.customerPhone || '—'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-medium text-[#16211A]">
                          {tx.paymentMethodName}
                        </div>
                        <div className="font-mono font-semibold text-[#14532D]">
                          {formatBdt(tx.amount)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs space-y-0.5">
                        <div className="font-mono text-[#16211A]">
                          TxID: {tx.transactionId || '—'}
                        </div>
                        {tx.senderNumber && (
                          <div className="font-mono text-[#526157]">
                            From: {tx.senderNumber}
                          </div>
                        )}
                        {tx.paymentProofUrl && (
                          <button
                            type="button"
                            onClick={() => setProofPreviewUrl(tx.paymentProofUrl)}
                            className="inline-flex items-center gap-1 text-[#14532D] font-medium hover:underline cursor-pointer mt-0.5"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View Proof
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadge(
                            tx.paymentStatus,
                          )}`}
                        >
                          {tx.paymentStatus}
                        </span>
                        {tx.adminNotes && (
                          <div className="text-[11px] text-[#526157] mt-1 max-w-[180px] truncate">
                            {tx.adminNotes}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex gap-1.5">
                          {tx.paymentStatus !== 'Approved' && (
                            <button
                              type="button"
                              onClick={() => {
                                setAdminNotes('');
                                setVerifyModal({ tx, decision: 'Approved' });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#14532D] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Approve
                            </button>
                          )}
                          {tx.paymentStatus !== 'Rejected' && (
                            <button
                              type="button"
                              onClick={() => {
                                setAdminNotes('');
                                setVerifyModal({ tx, decision: 'Rejected' });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 bg-white text-red-700 text-[11px] font-semibold hover:bg-red-50 cursor-pointer"
                            >
                              <XCircle className="w-3 h-3" />
                              Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Payment Method Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveMethod}
            className="bg-white w-full max-w-2xl rounded-xl border border-[#E1E8E3] shadow-2xl overflow-hidden my-8"
          >
            <div className="px-6 py-4 border-b border-[#E1E8E3] flex justify-between items-center bg-[#F7F9F7]">
              <h3 className="font-semibold text-[#16211A]">
                {editingId ? 'Edit Payment Method' : 'Add Custom Payment Method'}
              </h3>
              <button type="button" onClick={() => setFormOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-[#526157]" />
              </button>
            </div>
            <div className="p-6 space-y-4 max-h-[76vh] overflow-y-auto text-sm">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-[#526157]">
                    Payment Method Name *
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. bKash Personal, Upay, City Bank"
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#526157]">Payment Provider</label>
                  <select
                    value={form.provider}
                    onChange={(e) => setForm({ ...form, provider: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white mt-1"
                  >
                    <option value="bkash">bKash</option>
                    <option value="nagad">Nagad</option>
                    <option value="rocket">Rocket</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="card">Card (Visa / Mastercard / Amex)</option>
                    <option value="cod">Cash on Delivery</option>
                    <option value="custom">Custom Provider</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-[1fr_140px] gap-3 items-start">
                <SingleImageUploader
                  bucket="payment-logos"
                  value={form.logoUrl}
                  onChange={(url) => setForm({ ...form, logoUrl: url })}
                  label="Payment Logo Upload (saved permanently)"
                  placeholder="Upload Logo"
                  previewClassName={`${logoHeightClass(form.logoSize)} object-contain rounded bg-white border border-[#E1E8E3] p-0.5`}
                />
                <div>
                  <label className="text-xs font-medium text-[#526157]">Logo Size</label>
                  <select
                    value={form.logoSize}
                    onChange={(e) =>
                      setForm({ ...form, logoSize: e.target.value as 'sm' | 'md' | 'lg' })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white mt-1"
                  >
                    <option value="sm">Small</option>
                    <option value="md">Medium</option>
                    <option value="lg">Large</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-[#526157]">Description</label>
                <input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Short checkout subtitle shown to customers"
                  className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] mt-1"
                />
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-[#526157]">Processing Type</label>
                  <select
                    value={form.processingType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        processingType: e.target.value as 'manual' | 'automatic' | 'cod',
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white mt-1"
                  >
                    <option value="manual">Manual Verification</option>
                    <option value="automatic">Automatic Gateway</option>
                    <option value="cod">Cash on Delivery</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-[#526157]">Display Order</label>
                  <input
                    type="number"
                    min={0}
                    value={form.displayOrder}
                    onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] font-mono mt-1"
                  />
                </div>
                <div className="flex items-end pb-1.5">
                  <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                      className="accent-[#14532D]"
                    />
                    Active on Checkout
                  </label>
                </div>
              </div>

              {form.processingType === 'manual' && (
                <>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-medium text-[#526157]">Account Number</label>
                      <input
                        value={form.accountNumber}
                        onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                        placeholder="01XXXXXXXXX"
                        className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] font-mono mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-[#526157]">
                        Merchant Number
                      </label>
                      <input
                        value={form.merchantNumber}
                        onChange={(e) => setForm({ ...form, merchantNumber: e.target.value })}
                        placeholder="Optional merchant #"
                        className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] font-mono mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-[#526157]">Account Type</label>
                      <input
                        value={form.accountType}
                        onChange={(e) => setForm({ ...form, accountType: e.target.value })}
                        placeholder="Personal / Merchant / Agent"
                        className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] mt-1"
                      />
                    </div>
                  </div>

                  {form.provider === 'bank_transfer' && (
                    <div className="p-3.5 rounded-lg border border-[#E1E8E3] bg-[#F7F9F7] grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-[#526157]">Bank Name</label>
                        <input
                          value={form.bankName}
                          onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                          className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-[#526157]">
                          Account Holder Name
                        </label>
                        <input
                          value={form.accountHolderName}
                          onChange={(e) =>
                            setForm({ ...form, accountHolderName: e.target.value })
                          }
                          className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-[#526157]">Branch Name</label>
                        <input
                          value={form.branchName}
                          onChange={(e) => setForm({ ...form, branchName: e.target.value })}
                          className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-[#526157]">Routing Number</label>
                        <input
                          value={form.routingNumber}
                          onChange={(e) => setForm({ ...form, routingNumber: e.target.value })}
                          className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white font-mono mt-1"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-medium text-[#526157]">
                      Payment Instructions
                    </label>
                    <textarea
                      rows={3}
                      value={form.instructions}
                      onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                      placeholder="Step-by-step instructions shown to customers at checkout..."
                      className="w-full p-2.5 rounded-lg border border-[#E1E8E3] mt-1"
                    />
                  </div>

                  <div className="flex flex-wrap gap-4 text-xs">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.requiresTransactionId}
                        onChange={(e) =>
                          setForm({ ...form, requiresTransactionId: e.target.checked })
                        }
                        className="accent-[#14532D]"
                      />
                      Transaction ID Required
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.requiresSenderNumber}
                        onChange={(e) =>
                          setForm({ ...form, requiresSenderNumber: e.target.checked })
                        }
                        className="accent-[#14532D]"
                      />
                      Sender Mobile Required
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.requiresPaymentProof}
                        onChange={(e) =>
                          setForm({ ...form, requiresPaymentProof: e.target.checked })
                        }
                        className="accent-[#14532D]"
                      />
                      Payment Proof Upload Required
                    </label>
                  </div>
                </>
              )}

              {form.processingType === 'automatic' && (
                <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  Automatic online payment gateways read merchant credentials exclusively from server environment variables (`BKASH_*`, `NAGAD_*`, `SSLCOMMERZ_*`). No API keys are stored in this form or exposed to the frontend.
                </div>
              )}
            </div>
            <div className="px-6 py-4 border-t border-[#E1E8E3] flex justify-end gap-2 bg-[#F7F9F7]">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#E1E8E3] bg-white text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Payment Method'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Proof Image Lightbox */}
      {proofPreviewUrl && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 flex items-center justify-center p-4"
          onClick={() => setProofPreviewUrl(null)}
        >
          <div
            className="bg-white rounded-xl max-w-2xl w-full p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center">
              <span className="text-sm font-semibold text-[#16211A]">Payment Proof</span>
              <button type="button" onClick={() => setProofPreviewUrl(null)} className="cursor-pointer">
                <X className="w-5 h-5 text-[#526157]" />
              </button>
            </div>
            <img
              src={proofPreviewUrl}
              alt="Customer payment proof"
              className="max-h-[75vh] w-full object-contain rounded-lg bg-[#F7F9F7]"
            />
          </div>
        </div>
      )}

      {/* Approve / Reject Verification Modal */}
      {verifyModal && (
        <div className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E1E8E3] shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-[#16211A]">
              {verifyModal.decision === 'Approved' ? 'Approve Payment' : 'Reject Payment'}
            </h3>
            <p className="text-xs text-[#526157]">
              Order <strong className="font-mono">{verifyModal.tx.orderNumber}</strong> ·{' '}
              {verifyModal.tx.paymentMethodName} ·{' '}
              <strong className="font-mono">{formatBdt(verifyModal.tx.amount)}</strong>
              {verifyModal.tx.transactionId ? ` · TxID: ${verifyModal.tx.transactionId}` : ''}
            </p>
            <div>
              <label className="text-xs font-medium text-[#526157]">
                Admin Note (optional — shown to customer on rejection)
              </label>
              <textarea
                rows={2}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder={
                  verifyModal.decision === 'Approved'
                    ? 'Verified against merchant statement'
                    : 'Transaction ID did not match'
                }
                className="w-full p-2.5 rounded-lg border border-[#E1E8E3] text-xs mt-1"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVerifyModal(null)}
                className="px-4 py-2 rounded-lg border border-[#E1E8E3] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={verifying}
                onClick={() => void handleConfirmVerify()}
                className={`px-4 py-2 rounded-lg text-white text-xs font-semibold cursor-pointer ${
                  verifyModal.decision === 'Approved' ? 'bg-[#14532D]' : 'bg-red-700'
                }`}
              >
                {verifying
                  ? 'Saving...'
                  : verifyModal.decision === 'Approved'
                    ? 'Confirm Approval'
                    : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
