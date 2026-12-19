import React, { useState } from 'react';
import { Pencil, ShoppingBag, Trash2, X } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import type { BrandItem, ProductPageSettings } from '../../types.ts';
import { SingleImageUploader } from '../../components/ImageUploader.tsx';
import {
  buildWhatsAppOrderMessage,
  CALL_ICON_OPTIONS,
  DEFAULT_COUNTRY_CODE,
  DEFAULT_WHATSAPP_MESSAGE_TEMPLATE,
  formatTelHref,
  formatWhatsAppDigits,
  isValidCountryCode,
  isValidPhoneNumber,
  WHATSAPP_ICON_OPTIONS,
} from '../../lib/contactButtons.ts';
import { CallIconRenderer, WhatsAppIconRenderer } from '../../components/OrderButtonIcon.tsx';

interface BrandsPanelProps {
  brands: BrandItem[];
  onChanged: () => Promise<void>;
  notify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const AdminBrandsPanel: React.FC<BrandsPanelProps> = ({ brands, onChanged, notify }) => {
  const [newForm, setNewForm] = useState({ name: '', description: '', logoUrl: '' });
  const [editing, setEditing] = useState<BrandItem | null>(null);
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch('/api/admin/brands', {
        method: 'POST',
        body: JSON.stringify(newForm),
      });
      if (res.ok) {
        setNewForm({ name: '', description: '', logoUrl: '' });
        await onChanged();
        notify('Brand added.');
      } else {
        const d = await res.json();
        notify(d.error || 'Could not add brand.', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await authFetch(`/api/admin/brands/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editing.name,
          description: editing.description,
          logoUrl: editing.logoUrl,
        }),
      });
      if (res.ok) {
        setEditing(null);
        await onChanged();
        notify('Brand updated.');
      } else {
        const d = await res.json();
        notify(d.error || 'Could not update brand.', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#16211A]">Brands &amp; Brand Logos</h2>
        <p className="text-xs text-[#526157] mt-0.5">
          Upload and manage brand logos displayed below the action buttons on every product details page.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="bg-white border border-[#E1E8E3] rounded-xl p-5 space-y-4 text-sm"
      >
        <div className="grid sm:grid-cols-2 gap-3">
          <input
            required
            placeholder="Brand name *"
            value={newForm.name}
            onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
            className="h-9 px-3 rounded-lg border border-[#E1E8E3]"
          />
          <input
            placeholder="Short description (optional)"
            value={newForm.description}
            onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
            className="h-9 px-3 rounded-lg border border-[#E1E8E3]"
          />
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex-1 min-w-[240px]">
            <SingleImageUploader
              bucket="brand-logos"
              value={newForm.logoUrl}
              onChange={(url) => setNewForm({ ...newForm, logoUrl: url })}
              label="Brand Logo"
              placeholder="Upload Brand Logo"
              previewClassName="h-10 max-w-[120px] object-contain bg-white rounded border border-[#E1E8E3] p-0.5"
              compact
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="h-9 px-5 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
          >
            {saving ? 'Adding...' : 'Add Brand'}
          </button>
        </div>
      </form>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {brands.map((b) => (
          <div
            key={b.id}
            className="bg-white border border-[#E1E8E3] rounded-xl p-4 flex justify-between items-start gap-3"
          >
            <div className="flex items-start gap-3 min-w-0">
              {b.logoUrl ? (
                <img
                  src={b.logoUrl}
                  alt={b.name}
                  className="h-10 w-16 object-contain rounded border border-[#E1E8E3] bg-white p-0.5 shrink-0"
                />
              ) : (
                <div className="h-10 w-16 rounded border border-dashed border-[#CBD5CE] bg-[#F7F9F7] flex items-center justify-center text-[10px] text-[#526157] shrink-0">
                  No logo
                </div>
              )}
              <div className="min-w-0">
                <div className="font-semibold text-[#16211A] truncate">{b.name}</div>
                {b.description && (
                  <p className="text-xs text-[#526157] mt-0.5 line-clamp-2">{b.description}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setEditing({ ...b })}
                className="p-1.5 text-[#526157] hover:text-[#14532D] cursor-pointer"
                aria-label="Edit brand"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await authFetch(`/api/admin/brands/${b.id}`, { method: 'DELETE' });
                  if (!res.ok) notify('Brand has linked products.', 'error');
                  else {
                    await onChanged();
                    notify('Brand deleted.');
                  }
                }}
                className="p-1.5 text-[#526157] hover:text-red-600 cursor-pointer"
                aria-label="Delete brand"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-[95] bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-xl border border-[#E1E8E3] shadow-2xl max-w-md w-full overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#E1E8E3] flex justify-between items-center bg-[#F7F9F7]">
              <h3 className="font-semibold text-[#16211A]">Edit Brand</h3>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer">
                <X className="w-5 h-5 text-[#526157]" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <div>
                <label className="text-xs font-medium text-[#526157]">Brand Name *</label>
                <input
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[#526157]">Description</label>
                <input
                  value={editing.description || ''}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] mt-1"
                />
              </div>
              <SingleImageUploader
                bucket="brand-logos"
                value={editing.logoUrl || ''}
                onChange={(url) => setEditing({ ...editing, logoUrl: url })}
                label="Brand Logo (saved permanently)"
                placeholder="Upload Logo"
                previewClassName="h-12 max-w-[140px] object-contain bg-white rounded border border-[#E1E8E3] p-0.5"
              />
            </div>
            <div className="px-5 py-4 border-t border-[#E1E8E3] flex justify-end gap-2 bg-[#F7F9F7]">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-lg border border-[#E1E8E3] bg-white text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Brand'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

interface ProductPageSettingsPanelProps {
  value: ProductPageSettings;
  onChange: (next: ProductPageSettings) => void;
  onSave: () => Promise<void>;
  mode?: 'contact_only' | 'full';
}

const MESSAGE_PLACEHOLDERS = [
  { token: '{product_name}', label: 'Product Name' },
  { token: '{product_price}', label: 'Product Price' },
  { token: '{quantity}', label: 'Quantity' },
  { token: '{product_link}', label: 'Product Link' },
];

export const AdminProductPageSettingsPanel: React.FC<ProductPageSettingsPanelProps> = ({
  value,
  onChange,
  onSave,
  mode = 'full',
}) => {
  const [saving, setSaving] = useState(false);

  const waValid = isValidPhoneNumber(value.whatsappNumber);
  const ccValid = isValidCountryCode(value.whatsappCountryCode);
  const callValid = isValidPhoneNumber(value.callPhoneNumber);
  const waColorValid = /^#[0-9A-Fa-f]{6}$/.test(value.whatsappBg || '');
  const callColorValid = /^#[0-9A-Fa-f]{6}$/.test(value.callBg || '');
  const cartColorValid = /^#[0-9A-Fa-f]{6}$/.test(value.addToCartBg || '');
  const buyColorValid = /^#[0-9A-Fa-f]{6}$/.test(value.buyNowBg || '');

  const hasValidationError =
    !waValid ||
    !ccValid ||
    !callValid ||
    !waColorValid ||
    !callColorValid ||
    (mode === 'full' && (!cartColorValid || !buyColorValid));

  const waDigitsPreview = formatWhatsAppDigits(
    value.whatsappNumber,
    value.whatsappCountryCode || DEFAULT_COUNTRY_CODE,
  );
  const telHrefPreview = formatTelHref(
    value.callPhoneNumber,
    value.whatsappCountryCode || DEFAULT_COUNTRY_CODE,
  );
  const showWaPreview = value.whatsappEnabled !== false && Boolean(waDigitsPreview);
  const showCallPreview = value.callEnabled !== false && Boolean(telHrefPreview);

  const handleSaveClick = async () => {
    if (hasValidationError) return;
    setSaving(true);
    try {
      await onSave();
    } finally {
      setSaving(false);
    }
  };

  const insertToken = (token: string) => {
    const current = value.whatsappMessageTemplate ?? '';
    const next = current ? `${current}${current.endsWith(' ') || current.endsWith('\n') ? '' : ' '}${token}` : token;
    onChange({ ...value, whatsappMessageTemplate: next });
  };

  const sampleMessage = buildWhatsAppOrderMessage(value.whatsappMessageTemplate, {
    productName: 'Sample Product',
    productPrice: '৳1,090',
    quantity: 1,
    productLink: `${typeof window !== 'undefined' ? window.location.origin : ''}/product/sample`,
  });

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-[#16211A]">
          {mode === 'contact_only'
            ? 'Contact & Order Buttons'
            : 'Product Page Buttons & Brand Display'}
        </h2>
        <p className="text-xs text-[#526157] mt-0.5">
          Changes saved here are stored permanently in the database and automatically update every product details page. Leaving a phone number empty hides its button.
        </p>
      </div>

      {/* WhatsApp Settings Card */}
      <section className="bg-white border border-[#E1E8E3] rounded-xl p-6 space-y-5 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFF3F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#DCFCE7] text-[#15803D] flex items-center justify-center">
              <WhatsAppIconRenderer icon={value.whatsappIcon || 'whatsapp'} className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#16211A]">WhatsApp Settings</h3>
              <p className="text-xs text-[#526157]">
                Controls the Order On WhatsApp button across product pages and storefront support.
              </p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#16211A] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={value.whatsappEnabled !== false}
              onChange={(e) => onChange({ ...value, whatsappEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#14532D]"
            />
            <span>{value.whatsappEnabled !== false ? 'Enabled' : 'Disabled'}</span>
          </label>
        </div>

        <div className="grid sm:grid-cols-[130px_1fr_1fr] gap-4">
          <div>
            <label className="block text-xs font-medium text-[#526157] mb-1">
              Country Code
            </label>
            <input
              value={value.whatsappCountryCode ?? DEFAULT_COUNTRY_CODE}
              onChange={(e) => onChange({ ...value, whatsappCountryCode: e.target.value })}
              placeholder="+880"
              className={`w-full h-10 px-3 rounded-lg border font-mono text-sm ${
                ccValid ? 'border-[#E1E8E3]' : 'border-red-400 bg-red-50'
              }`}
            />
            {!ccValid && (
              <p className="text-[11px] text-red-600 mt-1">Use format like +880.</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#526157] mb-1">
              WhatsApp Number
            </label>
            <input
              value={value.whatsappNumber}
              onChange={(e) => onChange({ ...value, whatsappNumber: e.target.value })}
              placeholder="Enter your WhatsApp number"
              className={`w-full h-10 px-3 rounded-lg border font-mono text-sm ${
                waValid ? 'border-[#E1E8E3]' : 'border-red-400 bg-red-50'
              }`}
            />
            {!waValid ? (
              <p className="text-[11px] text-red-600 mt-1">
                Enter a valid phone number (7–15 digits).
              </p>
            ) : !value.whatsappNumber.trim() ? (
              <p className="text-[11px] text-amber-700 mt-1">
                Empty number — WhatsApp button will be hidden on product pages.
              </p>
            ) : (
              <p className="text-[11px] text-[#526157] mt-1 font-mono truncate">
                wa.me/{waDigitsPreview}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#526157] mb-1">
              WhatsApp Button Text
            </label>
            <input
              value={value.whatsappLabel}
              onChange={(e) => onChange({ ...value, whatsappLabel: e.target.value })}
              placeholder="Order On WhatsApp"
              maxLength={50}
              className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] text-sm"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#526157] mb-1">
              WhatsApp Button Background Color
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={waColorValid ? value.whatsappBg : '#16A34A'}
                onChange={(e) => onChange({ ...value, whatsappBg: e.target.value.toUpperCase() })}
                className="h-10 w-14 rounded-lg border border-[#E1E8E3] cursor-pointer bg-white"
                aria-label="WhatsApp button color"
              />
              <input
                value={value.whatsappBg}
                onChange={(e) => onChange({ ...value, whatsappBg: e.target.value })}
                placeholder="#16A34A"
                className={`flex-1 h-10 px-3 rounded-lg border font-mono text-xs uppercase ${
                  waColorValid ? 'border-[#E1E8E3]' : 'border-red-400 bg-red-50'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#526157] mb-1">
              WhatsApp Icon
            </label>
            <select
              value={value.whatsappIcon || 'whatsapp'}
              onChange={(e) => onChange({ ...value, whatsappIcon: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] bg-white text-sm"
            >
              {WHATSAPP_ICON_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-medium text-[#526157]">
              Custom WhatsApp Order Message
            </label>
            <button
              type="button"
              onClick={() =>
                onChange({ ...value, whatsappMessageTemplate: DEFAULT_WHATSAPP_MESSAGE_TEMPLATE })
              }
              className="text-[11px] font-medium text-[#14532D] hover:underline cursor-pointer"
            >
              Reset Default Message
            </button>
          </div>
          <textarea
            rows={7}
            value={value.whatsappMessageTemplate ?? DEFAULT_WHATSAPP_MESSAGE_TEMPLATE}
            onChange={(e) => onChange({ ...value, whatsappMessageTemplate: e.target.value })}
            className="w-full p-3 rounded-lg border border-[#E1E8E3] font-mono text-xs leading-relaxed focus:outline-none focus:border-[#14532D]"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-[#526157] mr-1">Insert placeholder:</span>
            {MESSAGE_PLACEHOLDERS.map((p) => (
              <button
                key={p.token}
                type="button"
                onClick={() => insertToken(p.token)}
                className="px-2 py-1 rounded border border-[#E1E8E3] bg-[#F7F9F7] hover:bg-[#EFF3F0] font-mono text-[11px] text-[#14532D] cursor-pointer"
                title={`Insert ${p.label}`}
              >
                {p.token}
              </button>
            ))}
          </div>
          <details className="text-xs text-[#526157] pt-1">
            <summary className="cursor-pointer font-medium hover:text-[#14532D]">
              Preview generated message
            </summary>
            <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-[#F7F9F7] border border-[#E1E8E3] p-3 font-mono text-[11px] text-[#16211A]">
              {sampleMessage}
            </pre>
          </details>
        </div>
      </section>

      {/* Call For Order Settings Card */}
      <section className="bg-white border border-[#E1E8E3] rounded-xl p-6 space-y-5 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFF3F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-[#1E3A8A] flex items-center justify-center">
              <CallIconRenderer icon={value.callIcon || 'phone'} className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#16211A]">Call For Order Settings</h3>
              <p className="text-xs text-[#526157]">
                Controls the tel: phone dialer button on every product details page.
              </p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#16211A] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={value.callEnabled !== false}
              onChange={(e) => onChange({ ...value, callEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#14532D]"
            />
            <span>{value.callEnabled !== false ? 'Enabled' : 'Disabled'}</span>
          </label>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#526157] mb-1">
              Phone Number
            </label>
            <input
              value={value.callPhoneNumber}
              onChange={(e) => onChange({ ...value, callPhoneNumber: e.target.value })}
              placeholder="Enter your order phone number"
              className={`w-full h-10 px-3 rounded-lg border font-mono text-sm ${
                callValid ? 'border-[#E1E8E3]' : 'border-red-400 bg-red-50'
              }`}
            />
            {!callValid ? (
              <p className="text-[11px] text-red-600 mt-1">
                Enter a valid phone number (7–15 digits).
              </p>
            ) : !value.callPhoneNumber.trim() ? (
              <p className="text-[11px] text-amber-700 mt-1">
                Empty number — Call button will be hidden on product pages.
              </p>
            ) : (
              <p className="text-[11px] text-[#526157] mt-1 font-mono truncate">
                {telHrefPreview}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#526157] mb-1">
              Call Button Text
            </label>
            <input
              value={value.callLabel}
              onChange={(e) => onChange({ ...value, callLabel: e.target.value })}
              placeholder="Call For Order"
              maxLength={50}
              className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] text-sm"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#526157] mb-1">
              Call Button Background Color
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={callColorValid ? value.callBg : '#1E3A8A'}
                onChange={(e) => onChange({ ...value, callBg: e.target.value.toUpperCase() })}
                className="h-10 w-14 rounded-lg border border-[#E1E8E3] cursor-pointer bg-white"
                aria-label="Call button color"
              />
              <input
                value={value.callBg}
                onChange={(e) => onChange({ ...value, callBg: e.target.value })}
                placeholder="#1E3A8A"
                className={`flex-1 h-10 px-3 rounded-lg border font-mono text-xs uppercase ${
                  callColorValid ? 'border-[#E1E8E3]' : 'border-red-400 bg-red-50'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#526157] mb-1">
              Phone Icon
            </label>
            <select
              value={value.callIcon || 'phone'}
              onChange={(e) => onChange({ ...value, callIcon: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] bg-white text-sm"
            >
              {CALL_ICON_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Optional Cart/Buy Now/Brand display settings (shown in Product Page Buttons tab) */}
      {mode === 'full' && (
        <section className="bg-white border border-[#E1E8E3] rounded-xl p-6 space-y-4 text-sm">
          <h3 className="text-base font-semibold text-[#16211A]">
            Cart, Buy Now &amp; Brand Display
          </h3>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#16211A] cursor-pointer">
            <input
              type="checkbox"
              checked={value.showBrand !== false}
              onChange={(e) => onChange({ ...value, showBrand: e.target.checked })}
              className="accent-[#14532D]"
            />
            Show Brand Logo &amp; Name below action buttons on Product Details pages
          </label>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2 p-3.5 rounded-lg bg-[#F7F9F7] border border-[#E1E8E3]">
              <div className="text-xs font-semibold text-[#16211A]">Add to Cart Button</div>
              <input
                value={value.addToCartLabel}
                onChange={(e) => onChange({ ...value, addToCartLabel: e.target.value })}
                className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white text-xs"
              />
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={cartColorValid ? value.addToCartBg : '#F97316'}
                  onChange={(e) => onChange({ ...value, addToCartBg: e.target.value.toUpperCase() })}
                  className="h-9 w-12 rounded border border-[#E1E8E3] cursor-pointer bg-white"
                />
                <input
                  value={value.addToCartBg}
                  onChange={(e) => onChange({ ...value, addToCartBg: e.target.value })}
                  className="flex-1 h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white font-mono text-xs uppercase"
                />
              </div>
            </div>
            <div className="space-y-2 p-3.5 rounded-lg bg-[#F7F9F7] border border-[#E1E8E3]">
              <div className="text-xs font-semibold text-[#16211A]">Buy Now Button</div>
              <input
                value={value.buyNowLabel}
                onChange={(e) => onChange({ ...value, buyNowLabel: e.target.value })}
                className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white text-xs"
              />
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={buyColorValid ? value.buyNowBg : '#14532D'}
                  onChange={(e) => onChange({ ...value, buyNowBg: e.target.value.toUpperCase() })}
                  className="h-9 w-12 rounded border border-[#E1E8E3] cursor-pointer bg-white"
                />
                <input
                  value={value.buyNowBg}
                  onChange={(e) => onChange({ ...value, buyNowBg: e.target.value })}
                  className="flex-1 h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white font-mono text-xs uppercase"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Live Preview + Save */}
      <div className="bg-white border border-[#E1E8E3] rounded-xl p-6 space-y-4">
        <div className="text-xs font-semibold text-[#526157]">
          Live Product Page Button Preview
        </div>
        <div className="grid grid-cols-2 gap-3 max-w-md bg-white p-4 rounded-xl border border-[#E5E7EB]">
          {mode === 'full' && (
            <>
              <div
                style={{ backgroundColor: cartColorValid ? value.addToCartBg : '#F97316' }}
                className="h-11 px-3 rounded-lg text-white font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span className="truncate">{value.addToCartLabel || 'ADD TO CART'}</span>
              </div>
              <div
                style={{ backgroundColor: buyColorValid ? value.buyNowBg : '#14532D' }}
                className="h-11 px-3 rounded-lg text-white font-bold text-xs flex items-center justify-center"
              >
                <span className="truncate">{value.buyNowLabel || 'BUY NOW'}</span>
              </div>
            </>
          )}
          {showWaPreview ? (
            <div
              style={{ backgroundColor: waColorValid ? value.whatsappBg : '#16A34A' }}
              className="h-11 px-3 rounded-lg text-white font-semibold text-xs flex items-center justify-center gap-1.5"
            >
              <WhatsAppIconRenderer icon={value.whatsappIcon || 'whatsapp'} className="w-4 h-4 shrink-0" />
              <span className="truncate">{value.whatsappLabel || 'Order On WhatsApp'}</span>
            </div>
          ) : (
            <div className="h-11 px-3 rounded-lg border border-dashed border-[#CBD5CE] text-[11px] text-[#526157] flex items-center justify-center">
              WhatsApp hidden
            </div>
          )}
          {showCallPreview ? (
            <div
              style={{ backgroundColor: callColorValid ? value.callBg : '#1E3A8A' }}
              className="h-11 px-3 rounded-lg text-white font-semibold text-xs flex items-center justify-center gap-1.5"
            >
              <CallIconRenderer icon={value.callIcon || 'phone'} className="w-4 h-4 shrink-0" />
              <span className="truncate">{value.callLabel || 'Call For Order'}</span>
            </div>
          ) : (
            <div className="h-11 px-3 rounded-lg border border-dashed border-[#CBD5CE] text-[11px] text-[#526157] flex items-center justify-center">
              Call hidden
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            disabled={saving || hasValidationError}
            onClick={() => void handleSaveClick()}
            className="px-6 py-2.5 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Contact & Order Buttons'}
          </button>
          {hasValidationError && (
            <span className="text-xs text-red-600">
              Please fix the highlighted validation errors before saving.
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
