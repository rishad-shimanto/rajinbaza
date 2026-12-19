import React, { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import { formatBdt } from '../../lib/format.ts';
import type { BrandItem, CategoryItem, ProductItem } from '../../types.ts';
import { SafeImage } from '../../components/SafeImage.tsx';
import {
  ProductImageGalleryUploader,
  SingleImageUploader,
  type UploadedImageItem,
} from '../../components/ImageUploader.tsx';

interface ProductsPanelProps {
  products: ProductItem[];
  categories: CategoryItem[];
  brands: BrandItem[];
  onChanged: () => Promise<void>;
  notify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

interface VariantDraft {
  label: string;
  size: string;
  color: string;
  weight: string;
  sku: string;
  price: number;
  discountPrice: string;
  stockQty: number;
  imageUrl: string;
}

const EMPTY_PROD = {
  nameEn: '',
  nameBn: '',
  sku: '',
  regularPrice: 500,
  discountPrice: '',
  stockQty: 25,
  weight: '500g',
  categoryId: 0,
  brandId: '',
  descriptionEn: '',
  descriptionBn: '',
  seoTitle: '',
  seoDescription: '',
  isAvailable: true,
  isFeatured: false,
  isBestSeller: false,
  isNewArrival: true,
  isFlashSale: false,
  isCombo: false,
};

export const AdminProductsPanel: React.FC<ProductsPanelProps> = ({
  products,
  categories,
  brands,
  onChanged,
  notify,
}) => {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(EMPTY_PROD);
  const [images, setImages] = useState<UploadedImageItem[]>([]);
  const [variants, setVariants] = useState<VariantDraft[]>([]);
  const [brandNameDraft, setBrandNameDraft] = useState('');
  const [brandLogoDraft, setBrandLogoDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_PROD, categoryId: categories[0]?.id ?? 0 });
    setImages([]);
    setVariants([]);
    setBrandNameDraft('');
    setBrandLogoDraft('');
    setFormOpen(true);
  };

  const openEdit = (p: ProductItem) => {
    setEditingId(p.id);
    const existingBrand = brands.find((b) => b.id === p.brandId);
    setForm({
      nameEn: p.nameEn,
      nameBn: p.nameBn,
      sku: p.sku,
      regularPrice: p.regularPrice,
      discountPrice: p.discountPrice ? String(p.discountPrice) : '',
      stockQty: p.stockQty,
      weight: p.weight,
      categoryId: p.categoryId,
      brandId: p.brandId ? String(p.brandId) : '',
      descriptionEn: p.descriptionEn,
      descriptionBn: p.descriptionBn,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      isAvailable: p.isAvailable,
      isFeatured: p.isFeatured,
      isBestSeller: p.isBestSeller,
      isNewArrival: p.isNewArrival,
      isFlashSale: p.isFlashSale,
      isCombo: p.isCombo,
    });
    setBrandNameDraft(existingBrand?.name || p.brandName || '');
    setBrandLogoDraft(existingBrand?.logoUrl || p.brandLogoUrl || '');
    setImages(
      p.images.map((img, idx) => ({
        url: img.url,
        altText: img.altText || p.nameEn,
        isThumbnail: Boolean(img.isThumbnail ?? idx === 0),
        isFeatured: Boolean(img.isFeatured),
        sortOrder: img.sortOrder ?? idx,
      })),
    );
    setVariants(
      p.variants.map((v) => ({
        label: v.label,
        size: v.size || '',
        color: v.color || '',
        weight: v.weight || '',
        sku: v.sku || '',
        price: v.price,
        discountPrice: v.discountPrice ? String(v.discountPrice) : '',
        stockQty: v.stockQty,
        imageUrl: v.imageUrl || '',
      })),
    );
    setFormOpen(true);
  };

  const addVariant = () => {
    setVariants((prev) => [
      ...prev,
      {
        label: '',
        size: '',
        color: '',
        weight: '',
        sku: '',
        price: Number(form.regularPrice) || 500,
        discountPrice: '',
        stockQty: 10,
        imageUrl: '',
      },
    ]);
  };

  const updateVariant = (idx: number, patch: Partial<VariantDraft>) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  };

  const removeVariant = (idx: number) => {
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const preparedImages = images.map((img, idx) => ({
        url: img.url,
        altText: img.altText || form.nameEn,
        isThumbnail: Boolean(img.isThumbnail),
        isFeatured: Boolean(img.isFeatured),
        sortOrder: idx,
      }));
      if (preparedImages.length > 0 && !preparedImages.some((i) => i.isThumbnail)) {
        preparedImages[0].isThumbnail = true;
      }

      const preparedVariants = variants
        .filter((v) => v.label.trim().length > 0 && Number(v.price) > 0)
        .map((v) => ({
          label: v.label.trim(),
          size: v.size.trim(),
          color: v.color.trim(),
          weight: v.weight.trim(),
          sku: v.sku.trim(),
          price: Number(v.price),
          discountPrice: v.discountPrice ? Number(v.discountPrice) : null,
          stockQty: Math.max(0, Number(v.stockQty) || 0),
          imageUrl: v.imageUrl,
        }));

      let resolvedBrandId: number | null = form.brandId ? Number(form.brandId) : null;
      const trimmedBrandName = brandNameDraft.trim();
      if (resolvedBrandId) {
        const existingBrand = brands.find((b) => b.id === resolvedBrandId);
        if (
          existingBrand &&
          ((trimmedBrandName && trimmedBrandName !== existingBrand.name) ||
            brandLogoDraft !== (existingBrand.logoUrl || ''))
        ) {
          await authFetch(`/api/admin/brands/${resolvedBrandId}`, {
            method: 'PATCH',
            body: JSON.stringify({
              name: trimmedBrandName || existingBrand.name,
              logoUrl: brandLogoDraft,
            }),
          });
        }
      } else if (trimmedBrandName) {
        const brRes = await authFetch('/api/admin/brands', {
          method: 'POST',
          body: JSON.stringify({
            name: trimmedBrandName,
            logoUrl: brandLogoDraft,
          }),
        });
        if (brRes.ok) {
          const brData = await brRes.json();
          if (brData.brand?.id) resolvedBrandId = Number(brData.brand.id);
        }
      }

      const payload = {
        nameEn: form.nameEn,
        nameBn: form.nameBn,
        sku: form.sku,
        regularPrice: Number(form.regularPrice),
        discountPrice: form.discountPrice ? Number(form.discountPrice) : null,
        stockQty: Number(form.stockQty),
        weight: form.weight,
        categoryId: Number(form.categoryId || categories[0]?.id),
        brandId: resolvedBrandId,
        descriptionEn: form.descriptionEn,
        descriptionBn: form.descriptionBn,
        seoTitle: form.seoTitle,
        seoDescription: form.seoDescription,
        isAvailable: form.isAvailable,
        isFeatured: form.isFeatured,
        isBestSeller: form.isBestSeller,
        isNewArrival: form.isNewArrival,
        isFlashSale: form.isFlashSale,
        isCombo: form.isCombo,
        images: preparedImages,
        variants: preparedVariants,
      };

      const res = await authFetch(
        editingId ? `/api/admin/products/${editingId}` : '/api/admin/products',
        { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify(payload) },
      );
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Could not save product.', 'error');
        return;
      }
      setFormOpen(false);
      await onChanged();
      notify(editingId ? 'Product updated.' : 'Product added.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    const res = await authFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await onChanged();
      notify('Product deleted.');
    }
  };

  const filtered = products.filter(
    (p) =>
      p.nameEn.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[#16211A]">Products ({products.length})</h2>
        <div className="flex gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or SKU..."
            className="h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white text-sm"
          />
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#E1E8E3] rounded-xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#F7F9F7] border-b border-[#E1E8E3] text-xs text-[#526157]">
            <tr>
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">SKU</th>
              <th className="px-4 py-3 font-medium">Price</th>
              <th className="px-4 py-3 font-medium">Stock</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFF3F0]">
            {filtered.map((p) => {
              const thumb = p.images.find((i) => i.isThumbnail)?.url || p.images[0]?.url;
              return (
                <tr key={p.id} className="hover:bg-[#F7F9F7]/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <SafeImage
                        src={thumb}
                        alt={p.nameEn}
                        className="w-11 h-9 rounded-md object-cover shrink-0 bg-[#EFF3F0]"
                      />
                      <div>
                        <div className="font-medium text-[#16211A]">{p.nameEn}</div>
                        <div className="text-xs text-[#526157]">
                          {p.categoryNameEn} · {p.images.length} img
                          {p.variants.length > 0 ? ` · ${p.variants.length} var` : ''}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{p.sku}</td>
                  <td className="px-4 py-3 font-mono tabular-nums">
                    {p.discountPrice ? (
                      <span>
                        <strong className="text-[#14532D]">{formatBdt(p.discountPrice)}</strong>{' '}
                        <span className="text-xs line-through text-[#526157]">
                          {formatBdt(p.regularPrice)}
                        </span>
                      </span>
                    ) : (
                      formatBdt(p.regularPrice)
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums">
                    <span className={p.stockQty <= 10 ? 'text-red-600 font-semibold' : ''}>
                      {p.stockQty}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {p.isAvailable ? 'Active' : 'Hidden'}
                    {p.isFeatured ? ' · Featured' : ''}
                    {p.isBestSeller ? ' · Best Seller' : ''}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="p-1.5 text-[#526157] hover:text-[#14532D] cursor-pointer"
                      aria-label="Edit product"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(p.id)}
                      className="p-1.5 text-[#526157] hover:text-red-600 cursor-pointer"
                      aria-label="Delete product"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="bg-white w-full max-w-3xl rounded-xl border border-[#E1E8E3] shadow-2xl overflow-hidden my-8"
          >
            <div className="px-6 py-4 border-b border-[#E1E8E3] flex justify-between items-center bg-[#F7F9F7]">
              <h3 className="font-semibold text-[#16211A]">
                {editingId ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button type="button" onClick={() => setFormOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-[#526157]" />
              </button>
            </div>
            <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto text-sm">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-[#526157]">Name (English) *</label>
                  <input
                    required
                    value={form.nameEn}
                    onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#526157]">Name (Bengali)</label>
                  <input
                    value={form.nameBn}
                    onChange={(e) => setForm({ ...form, nameBn: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] mt-1"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-medium text-[#526157]">SKU *</label>
                  <input
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] font-mono mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#526157]">Regular (৳) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={form.regularPrice}
                    onChange={(e) => setForm({ ...form, regularPrice: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] font-mono mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#526157]">Discount (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.discountPrice}
                    onChange={(e) => setForm({ ...form, discountPrice: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] font-mono mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#526157]">Stock *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={form.stockQty}
                    onChange={(e) => setForm({ ...form, stockQty: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] font-mono mt-1"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-[#526157]">Category *</label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white mt-1"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-[#526157]">Brand</label>
                  <select
                    value={form.brandId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm({ ...form, brandId: val });
                      const chosen = brands.find((b) => String(b.id) === val);
                      setBrandNameDraft(chosen?.name || '');
                      setBrandLogoDraft(chosen?.logoUrl || '');
                    }}
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white mt-1"
                  >
                    <option value="">None / New Brand</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-[#526157]">Weight / Size</label>
                  <input
                    value={form.weight}
                    onChange={(e) => setForm({ ...form, weight: e.target.value })}
                    placeholder="500g, 1L..."
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] mt-1"
                  />
                </div>
              </div>
              <div className="p-3.5 rounded-xl border border-[#E1E8E3] bg-[#F7F9F7]/60 grid sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="text-xs font-medium text-[#526157]">
                    Brand Name {form.brandId ? '(edit selected)' : '(or create new)'}
                  </label>
                  <input
                    value={brandNameDraft}
                    onChange={(e) => setBrandNameDraft(e.target.value)}
                    placeholder="e.g. RAJIN BAZAR"
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white mt-1"
                  />
                </div>
                <SingleImageUploader
                  bucket="brand-logos"
                  value={brandLogoDraft}
                  onChange={setBrandLogoDraft}
                  label="Product Brand Logo"
                  placeholder="Upload Brand Logo"
                  previewClassName="h-9 max-w-[110px] object-contain bg-white rounded border border-[#E1E8E3] p-0.5"
                  compact
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-[#526157]">Description (English)</label>
                  <textarea
                    rows={2}
                    value={form.descriptionEn}
                    onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-[#E1E8E3] mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#526157]">Description (Bengali)</label>
                  <textarea
                    rows={2}
                    value={form.descriptionBn}
                    onChange={(e) => setForm({ ...form, descriptionBn: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-[#E1E8E3] mt-1"
                  />
                </div>
              </div>

              {/* Product Image Upload System */}
              <div className="p-4 rounded-xl border border-[#E1E8E3] bg-[#F7F9F7]/40">
                <ProductImageGalleryUploader
                  bucket="product-images"
                  images={images}
                  onChange={setImages}
                  defaultAlt={form.nameEn || 'Product image'}
                  label="Product Images (Drag & drop, multi-upload, thumbnail & featured)"
                />
              </div>

              {/* Product Variations with per-variant Image Upload */}
              <div className="p-4 rounded-xl border border-[#E1E8E3] bg-white space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-semibold text-[#16211A]">Product Variations</h4>
                    <p className="text-[11px] text-[#526157]">
                      Optional pack sizes, weights, colors, and dedicated images per variation.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addVariant}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#14532D] text-[#14532D] text-xs font-medium hover:bg-[#F0FDF4] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Variation
                  </button>
                </div>

                {variants.length > 0 && (
                  <div className="space-y-3">
                    {variants.map((v, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg border border-[#E1E8E3] bg-[#F7F9F7]/60 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#14532D]">
                            Variation #{idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeVariant(idx)}
                            className="text-[#526157] hover:text-red-600 cursor-pointer"
                            aria-label="Remove variation"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid sm:grid-cols-4 gap-2">
                          <input
                            placeholder="Label (e.g. 500g Jar)"
                            value={v.label}
                            onChange={(e) => updateVariant(idx, { label: e.target.value })}
                            className="h-8 px-2.5 rounded border border-[#E1E8E3] bg-white text-xs"
                          />
                          <input
                            placeholder="Weight / Size"
                            value={v.weight}
                            onChange={(e) => updateVariant(idx, { weight: e.target.value, size: e.target.value })}
                            className="h-8 px-2.5 rounded border border-[#E1E8E3] bg-white text-xs"
                          />
                          <input
                            placeholder="Color"
                            value={v.color}
                            onChange={(e) => updateVariant(idx, { color: e.target.value })}
                            className="h-8 px-2.5 rounded border border-[#E1E8E3] bg-white text-xs"
                          />
                          <input
                            placeholder="SKU (optional)"
                            value={v.sku}
                            onChange={(e) => updateVariant(idx, { sku: e.target.value })}
                            className="h-8 px-2.5 rounded border border-[#E1E8E3] bg-white text-xs font-mono"
                          />
                        </div>
                        <div className="grid sm:grid-cols-3 gap-2">
                          <input
                            type="number"
                            min={1}
                            placeholder="Price (৳)"
                            value={v.price}
                            onChange={(e) => updateVariant(idx, { price: Number(e.target.value) })}
                            className="h-8 px-2.5 rounded border border-[#E1E8E3] bg-white text-xs font-mono"
                          />
                          <input
                            type="number"
                            min={0}
                            placeholder="Discount (৳)"
                            value={v.discountPrice}
                            onChange={(e) => updateVariant(idx, { discountPrice: e.target.value })}
                            className="h-8 px-2.5 rounded border border-[#E1E8E3] bg-white text-xs font-mono"
                          />
                          <input
                            type="number"
                            min={0}
                            placeholder="Stock qty"
                            value={v.stockQty}
                            onChange={(e) => updateVariant(idx, { stockQty: Number(e.target.value) })}
                            className="h-8 px-2.5 rounded border border-[#E1E8E3] bg-white text-xs font-mono"
                          />
                        </div>
                        <SingleImageUploader
                          bucket="product-images"
                          value={v.imageUrl}
                          onChange={(url) => updateVariant(idx, { imageUrl: url })}
                          placeholder="Upload variation image"
                          previewClassName="h-10 w-10 object-cover bg-white rounded border border-[#E1E8E3]"
                          compact
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-[#526157]">SEO Title</label>
                  <input
                    value={form.seoTitle}
                    onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#526157]">SEO Description</label>
                  <input
                    value={form.seoDescription}
                    onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-[#E1E8E3] mt-1"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-xs">
                {[
                  ['isAvailable', 'Available'],
                  ['isFeatured', 'Featured'],
                  ['isBestSeller', 'Best Seller'],
                  ['isNewArrival', 'New Arrival'],
                  ['isFlashSale', 'Flash Sale'],
                  ['isCombo', 'Combo'],
                ].map(([key, label]) => (
                  <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(form[key as keyof typeof form])}
                      onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                      className="accent-[#14532D]"
                    />
                    {label}
                  </label>
                ))}
              </div>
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
                {saving ? 'Saving...' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
