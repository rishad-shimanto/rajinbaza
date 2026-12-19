import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { localized } from '../lib/format.ts';
import type { ProductItem } from '../types.ts';
import { ProductCard } from '../components/ProductCard.tsx';
import {
  filterStaticProducts,
  isJsonResponse,
  isStaticMode,
} from '../lib/staticCatalog.ts';

export const ShopPage: React.FC = () => {
  const { bootstrap, lang, route, navigate } = useStore();
  const params = useMemo(() => {
    const idx = route.indexOf('?');
    return new URLSearchParams(idx >= 0 ? route.slice(idx + 1) : '');
  }, [route]);

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState(params.get('q') || '');
  const [category, setCategory] = useState(params.get('category') || '');
  const [brand, setBrand] = useState(params.get('brand') || '');
  const [sort, setSort] = useState(params.get('sort') || 'newest');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [page, setPage] = useState(1);
  const limit = 12;

  useEffect(() => {
    setQ(params.get('q') || '');
    setCategory(params.get('category') || '');
    setBrand(params.get('brand') || '');
    setSort(params.get('sort') || 'newest');
    setPage(1);
  }, [params]);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const sp = new URLSearchParams();
        if (q.trim()) sp.set('q', q.trim());
        if (category) sp.set('category', category);
        if (brand) sp.set('brand', brand);
        if (sort) sp.set('sort', sort);
        if (minPrice) sp.set('minPrice', minPrice);
        if (maxPrice) sp.set('maxPrice', maxPrice);
        if (params.get('featured') === 'true') sp.set('featured', 'true');
        if (params.get('bestseller') === 'true') sp.set('bestseller', 'true');
        if (params.get('newarrival') === 'true') sp.set('newarrival', 'true');
        if (params.get('flashsale') === 'true') sp.set('flashsale', 'true');
        if (params.get('combo') === 'true') sp.set('combo', 'true');
        if (params.get('discounted') === 'true') sp.set('discounted', 'true');
        sp.set('page', String(page));
        sp.set('limit', String(limit));

        if (isStaticMode()) {
          const fallback = filterStaticProducts(sp);
          if (active) {
            setProducts(fallback.products);
            setTotal(fallback.total);
          }
          return;
        }

        const res = await fetch(`/api/products?${sp.toString()}`);
        if (!isJsonResponse(res)) {
          const fallback = filterStaticProducts(sp);
          if (active) {
            setProducts(fallback.products);
            setTotal(fallback.total);
          }
          return;
        }
        const data = await res.json();
        if (active) {
          setProducts(data.products ?? []);
          setTotal(Number(data.total ?? 0));
        }
      } catch {
        const sp = new URLSearchParams();
        if (q.trim()) sp.set('q', q.trim());
        if (category) sp.set('category', category);
        if (brand) sp.set('brand', brand);
        if (sort) sp.set('sort', sort);
        if (minPrice) sp.set('minPrice', minPrice);
        if (maxPrice) sp.set('maxPrice', maxPrice);
        if (params.get('featured') === 'true') sp.set('featured', 'true');
        if (params.get('bestseller') === 'true') sp.set('bestseller', 'true');
        if (params.get('newarrival') === 'true') sp.set('newarrival', 'true');
        if (params.get('flashsale') === 'true') sp.set('flashsale', 'true');
        if (params.get('combo') === 'true') sp.set('combo', 'true');
        if (params.get('discounted') === 'true') sp.set('discounted', 'true');
        sp.set('page', String(page));
        sp.set('limit', String(limit));
        const fallback = filterStaticProducts(sp);
        if (active) {
          setProducts(fallback.products);
          setTotal(fallback.total);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [q, category, brand, sort, minPrice, maxPrice, page, params]);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const categories = bootstrap?.categories ?? [];
  const brands = bootstrap?.brands ?? [];

  const clearFilters = () => {
    setQ('');
    setCategory('');
    setBrand('');
    setMinPrice('');
    setMaxPrice('');
    setSort('newest');
    setPage(1);
    navigate('/shop');
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 lg:px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E1E8E3]">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold text-[#16211A]">
            {lang === 'bn' ? 'সব পণ্য' : 'Shop All Products'}
          </h1>
          <p className="text-sm text-[#526157] mt-1 font-mono tabular-nums">
            {total} {lang === 'bn' ? 'টি পণ্য পাওয়া গেছে' : 'products available'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="text-xs text-[#526157] hidden sm:inline">
            {lang === 'bn' ? 'সাজান:' : 'Sort:'}
          </label>
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="h-10 px-3 rounded-lg border border-[#E1E8E3] bg-white text-sm text-[#16211A] focus:outline-none focus:border-[#14532D]"
          >
            <option value="newest">{lang === 'bn' ? 'নতুন পণ্য' : 'Newest First'}</option>
            <option value="popular">{lang === 'bn' ? 'জনপ্রিয়' : 'Best Selling'}</option>
            <option value="price_asc">{lang === 'bn' ? 'দাম: কম থেকে বেশি' : 'Price: Low to High'}</option>
            <option value="price_desc">{lang === 'bn' ? 'দাম: বেশি থেকে কম' : 'Price: High to Low'}</option>
            <option value="rating">{lang === 'bn' ? 'সর্বোচ্চ রেটিং' : 'Top Rated'}</option>
          </select>
        </div>
      </div>

      <div className="grid lg:grid-cols-[240px_1fr] gap-8 mt-8">
        {/* Sidebar Filters */}
        <aside className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#16211A]">
              <SlidersHorizontal className="w-4 h-4 text-[#14532D]" />
              <span>{lang === 'bn' ? 'ফিল্টার' : 'Filters'}</span>
            </div>
            {(q || category || brand || minPrice || maxPrice) && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 text-xs text-[#14532D] hover:underline cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#526157] mb-2">
              {lang === 'bn' ? 'অনুসন্ধান' : 'Search'}
            </label>
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder={lang === 'bn' ? 'পণ্যের নাম বা SKU' : 'Name or SKU...'}
              className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] text-sm focus:outline-none focus:border-[#14532D]"
            />
          </div>

          <div>
            <div className="text-xs font-semibold text-[#526157] mb-2">
              {lang === 'bn' ? 'ক্যাটাগরি' : 'Categories'}
            </div>
            <ul className="space-y-1 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCategory('');
                    setPage(1);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg cursor-pointer ${
                    !category ? 'bg-[#EFF3F0] text-[#14532D] font-semibold' : 'text-[#526157] hover:bg-[#F7F9F7]'
                  }`}
                >
                  {lang === 'bn' ? 'সকল ক্যাটাগরি' : 'All Categories'}
                </button>
              </li>
              {categories.map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setCategory(cat.slug);
                      setPage(1);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg cursor-pointer ${
                      cat.parentId ? 'pl-5 text-xs' : ''
                    } ${
                      category === cat.slug
                        ? 'bg-[#EFF3F0] text-[#14532D] font-semibold'
                        : 'text-[#526157] hover:bg-[#F7F9F7]'
                    }`}
                  >
                    {localized(lang, cat.nameEn, cat.nameBn)}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {brands.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-[#526157] mb-2">
                {lang === 'bn' ? 'ব্র্যান্ড' : 'Brands'}
              </div>
              <select
                value={brand}
                onChange={(e) => {
                  setBrand(e.target.value);
                  setPage(1);
                }}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] bg-white text-sm"
              >
                <option value="">{lang === 'bn' ? 'সব ব্র্যান্ড' : 'All Brands'}</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.slug}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <div className="text-xs font-semibold text-[#526157] mb-2">
              {lang === 'bn' ? 'মূল্য সীমা (৳)' : 'Price Range (৳)'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => {
                  setMinPrice(e.target.value);
                  setPage(1);
                }}
                placeholder="Min"
                className="h-9 px-2.5 rounded-lg border border-[#E1E8E3] text-sm font-mono"
              />
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(1);
                }}
                placeholder="Max"
                className="h-9 px-2.5 rounded-lg border border-[#E1E8E3] text-sm font-mono"
              />
            </div>
          </div>
        </aside>

        {/* Product Grid */}
        <div>
          {loading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="aspect-[4/5] rounded-xl bg-[#EFF3F0] animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-[#F7F9F7] border border-[#E1E8E3] rounded-xl p-12 text-center">
              <h3 className="text-base font-semibold text-[#16211A]">
                {lang === 'bn' ? 'কোনো পণ্য পাওয়া যায়নি' : 'No products match your filters'}
              </h3>
              <p className="text-sm text-[#526157] mt-1">
                {lang === 'bn'
                  ? 'অনুগ্রহ করে ফিল্টার পরিবর্তন করুন।'
                  : 'Try adjusting your search or clearing filters.'}
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 px-4 py-2 rounded-lg bg-[#14532D] text-white text-sm font-medium cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="p-2 rounded-lg border border-[#E1E8E3] disabled:opacity-40 cursor-pointer"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-4 text-sm font-mono tabular-nums text-[#526157]">
                    {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="p-2 rounded-lg border border-[#E1E8E3] disabled:opacity-40 cursor-pointer"
                    aria-label="Next page"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
