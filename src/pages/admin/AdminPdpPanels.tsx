import React, { useState } from 'react';
import { Pencil, Phone, ShoppingBag, Trash2, X } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import type { BrandItem, ProductPageSettings } from '../../types.ts';
import { SingleImageUploader } from '../../components/ImageUploader.tsx';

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
}

const WhatsAppMiniIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="w-4 h-4 shrink-0">
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Z" />
  </svg>
);

export const AdminProductPageSettingsPanel: React.FC<ProductPageSettingsPanelProps> = ({
  value,
  onChange,
  onSave,
}) => {
  const [saving, setSaving] = useState(false);

  const handleSaveClick = async () => {
    setSaving(true);
    try {
      await onSave();
    } finally {
      setSaving(false);
    }
  };

  const buttonFields: Array<{
    title: string;
    labelKey: 'addToCartLabel' | 'buyNowLabel' | 'whatsappLabel' | 'callLabel';
    colorKey: 'addToCartBg' | 'buyNowBg' | 'whatsappBg' | 'callBg';
  }> = [
    { title: 'Add to Cart Button', labelKey: 'addToCartLabel', colorKey: 'addToCartBg' },
    { title: 'Buy Now Button', labelKey: 'buyNowLabel', colorKey: 'buyNowBg' },
    { title: 'Order on WhatsApp Button', labelKey: 'whatsappLabel', colorKey: 'whatsappBg' },
    { title: 'Call for Order Button', labelKey: 'callLabel', colorKey: 'callBg' },
  ];

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-bold text-[#16211A]">Product Page Buttons &amp; Brand Display</h2>
        <p className="text-xs text-[#526157] mt-0.5">
          Customize WhatsApp &amp; Call numbers, button labels, colors, and brand logo visibility across every product details page.
        </p>
      </div>

      <div className="bg-white border border-[#E1E8E3] rounded-xl p-6 space-y-5 text-sm">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-[#526157]">WhatsApp Number (with country code)</label>
            <input
              value={value.whatsappNumber}
              onChange={(e) => onChange({ ...value, whatsappNumber: e.target.value })}
              placeholder="8801700000000"
              className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] font-mono mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#526157]">Call For Order Number</label>
            <input
              value={value.callPhoneNumber}
              onChange={(e) => onChange({ ...value, callPhoneNumber: e.target.value })}
              placeholder="+880 1700-000000"
              className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] font-mono mt-1"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#16211A] cursor-pointer">
          <input
            type="checkbox"
            checked={value.showBrand !== false}
            onChange={(e) => onChange({ ...value, showBrand: e.target.checked })}
            className="accent-[#14532D]"
          />
          Show Brand Logo &amp; Name below action buttons on Product Details pages
        </label>

        <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#EFF3F0]">
          {buttonFields.map((bf) => (
            <div key={bf.labelKey} className="space-y-2 p-3.5 rounded-lg bg-[#F7F9F7] border border-[#E1E8E3]">
              <div className="text-xs font-semibold text-[#16211A]">{bf.title}</div>
              <input
                value={value[bf.labelKey]}
                onChange={(e) => onChange({ ...value, [bf.labelKey]: e.target.value })}
                placeholder="Button label"
                className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white text-xs"
              />
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={/^#[0-9A-Fa-f]{6}$/.test(value[bf.colorKey]) ? value[bf.colorKey] : '#14532D'}
                  onChange={(e) => onChange({ ...value, [bf.colorKey]: e.target.value })}
                  className="h-9 w-12 rounded border border-[#E1E8E3] cursor-pointer bg-white"
                  aria-label={`${bf.title} color`}
                />
                <input
                  value={value[bf.colorKey]}
                  onChange={(e) => onChange({ ...value, [bf.colorKey]: e.target.value })}
                  placeholder="#14532D"
                  className="flex-1 h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white font-mono text-xs uppercase"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Live 2x2 Preview */}
        <div className="pt-4 border-t border-[#EFF3F0] space-y-2">
          <div className="text-xs font-semibold text-[#526157]">Live Button Grid Preview</div>
          <div className="grid grid-cols-2 gap-3 max-w-md bg-white p-4 rounded-xl border border-[#E5E7EB]">
            <div
              style={{ backgroundColor: value.addToCartBg }}
              className="h-11 px-3 rounded-lg text-white font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span className="truncate">{value.addToCartLabel}</span>
            </div>
            <div
              style={{ backgroundColor: value.buyNowBg }}
              className="h-11 px-3 rounded-lg text-white font-bold text-xs flex items-center justify-center"
            >
              <span className="truncate">{value.buyNowLabel}</span>
            </div>
            <div
              style={{ backgroundColor: value.whatsappBg }}
              className="h-11 px-3 rounded-lg text-white font-semibold text-xs flex items-center justify-center gap-1.5"
            >
              <WhatsAppMiniIcon />
              <span className="truncate">{value.whatsappLabel}</span>
            </div>
            <div
              style={{ backgroundColor: value.callBg }}
              className="h-11 px-3 rounded-lg text-white font-semibold text-xs flex items-center justify-center gap-1.5"
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span className="truncate">{value.callLabel}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSaveClick()}
          className="px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Product Page Settings'}
        </button>
      </div>
    </div>
  );
};
