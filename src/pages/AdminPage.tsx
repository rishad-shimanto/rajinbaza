import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Area,
  AreaChart,
} from 'recharts';
import {
  Award,
  BarChart3,
  Download,
  FolderTree,
  Home,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Package,
  Printer,
  Settings,
  Shield,
  ShoppingCart,
  Star,
  Tag,
  Trash2,
  Truck,
  UserCircle,
  Users,
  Wallet,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import { formatBdt, formatDateShort, ORDER_STATUSES, PAYMENT_STATUSES } from '../lib/format.ts';
import type {
  BannerItem,
  BrandItem,
  CategoryItem,
  CouponItem,
  HomepageSettings,
  OrderView,
  ProductItem,
  ReviewItem,
  ShippingSettings,
  SiteSettings,
} from '../types.ts';
import { AdminProductsPanel } from './admin/AdminCatalogPanels.tsx';
import { AdminPaymentsPanel } from './admin/AdminPaymentsPanel.tsx';
import { AdminBrandsPanel, AdminProductPageSettingsPanel } from './admin/AdminPdpPanels.tsx';
import { InvoiceModal } from '../components/InvoiceModal.tsx';
import type { ProductPageSettings } from '../types.ts';

type AdminSection =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'brands'
  | 'orders'
  | 'customers'
  | 'users'
  | 'payments'
  | 'shipping'
  | 'coupons'
  | 'homepage'
  | 'product_page'
  | 'banners'
  | 'reviews'
  | 'reports'
  | 'settings'
  | 'profile';

interface DashboardData {
  stats: {
    totalSales: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    totalProducts: number;
    totalCustomers: number;
    lowStockCount: number;
  };
  lowStockProducts: Array<{
    id: number;
    nameEn: string;
    sku: string;
    stockQty: number;
    regularPrice: number;
  }>;
  recentOrders: OrderView[];
  revenueSeries: Array<{ date: string; revenue: number; orders: number }>;
  statusBreakdown: Array<{ status: string; count: number }>;
}

interface AdminUserRow {
  id: number;
  email: string;
  roleId: number;
  roleName: string;
  isBlocked: boolean;
  fullName: string;
  phone: string;
  orderCount: number;
  totalSpent: number;
  createdAt: string;
}

const SIDEBAR_ITEMS: Array<{ key: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'products', label: 'Products', icon: Package },
  { key: 'categories', label: 'Categories', icon: FolderTree },
  { key: 'brands', label: 'Brands', icon: Award },
  { key: 'orders', label: 'Orders', icon: ShoppingCart },
  { key: 'customers', label: 'Customers', icon: Users },
  { key: 'users', label: 'User Management', icon: Shield },
  { key: 'payments', label: 'Payment Settings', icon: Wallet },
  { key: 'shipping', label: 'Shipping Settings', icon: Truck },
  { key: 'coupons', label: 'Coupons & Discounts', icon: Tag },
  { key: 'homepage', label: 'Homepage Management', icon: Home },
  { key: 'product_page', label: 'Product Page Buttons', icon: Package },
  { key: 'banners', label: 'Banner Management', icon: ImageIcon },
  { key: 'reviews', label: 'Reviews', icon: Star },
  { key: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
  { key: 'settings', label: 'Website Settings', icon: Settings },
  { key: 'profile', label: 'Admin Profile', icon: UserCircle },
];

export const AdminPage: React.FC = () => {
  const { user, authReady, openAuthModal, handleLogout, refreshBootstrap, bootstrap, navigate, notify } =
    useStore();

  const [section, setSection] = useState<AdminSection>('dashboard');
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [brands, setBrands] = useState<BrandItem[]>([]);
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRow[]>([]);
  const [roles, setRoles] = useState<Array<{ id: number; name: string; description: string }>>([]);
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [siteForm, setSiteForm] = useState<SiteSettings | null>(null);
  const [shippingForm, setShippingForm] = useState<ShippingSettings | null>(null);
  const [homepageForm, setHomepageForm] = useState<HomepageSettings | null>(null);
  const [productPageForm, setProductPageForm] = useState<ProductPageSettings | null>(null);
  const [settingsTab, setSettingsTab] = useState<'general' | 'contact_buttons'>('general');
  const [invoiceOrder, setInvoiceOrder] = useState<OrderView | null>(null);

  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState('all');

  const [catForm, setCatForm] = useState({ nameEn: '', nameBn: '', parentId: '', imageUrl: '' });
  const [couponForm, setCouponForm] = useState({
    code: '',
    discountType: 'percent',
    discountValue: 10,
    minOrderAmount: 500,
    maxUsage: '',
  });
  const [bannerForm, setBannerForm] = useState({
    titleEn: '',
    titleBn: '',
    subtitleEn: '',
    ctaLabelEn: 'Shop Now',
    ctaLink: '/shop',
    imageUrl: '/src/assets/images/hero_organic_pantry_1797673772877.jpg',
    placement: 'hero',
  });

  const isAdmin = Boolean(user && ['super_admin', 'admin', 'staff'].includes(user.roleName));

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [
        dRes,
        pRes,
        cRes,
        bRes,
        oRes,
        uRes,
        rRes,
        cpRes,
        bnRes,
        rvRes,
        stRes,
        shRes,
        hpRes,
        ppRes,
      ] = await Promise.all([
        authFetch('/api/admin/dashboard'),
        authFetch('/api/admin/products'),
        authFetch('/api/admin/categories'),
        authFetch('/api/admin/brands'),
        authFetch('/api/admin/orders'),
        authFetch('/api/admin/users'),
        authFetch('/api/admin/roles'),
        authFetch('/api/admin/coupons'),
        authFetch('/api/admin/banners'),
        authFetch('/api/admin/reviews'),
        authFetch('/api/admin/settings/site'),
        authFetch('/api/admin/settings/shipping'),
        authFetch('/api/admin/settings/homepage'),
        authFetch('/api/admin/settings/product_page'),
      ]);
      if (dRes.ok) setDashboard(await dRes.json());
      if (pRes.ok) setProducts((await pRes.json()).products ?? []);
      if (cRes.ok) setCategories((await cRes.json()).categories ?? []);
      if (bRes.ok) setBrands((await bRes.json()).brands ?? []);
      if (oRes.ok) setOrders((await oRes.json()).orders ?? []);
      if (uRes.ok) setAdminUsers((await uRes.json()).users ?? []);
      if (rRes.ok) setRoles((await rRes.json()).roles ?? []);
      if (cpRes.ok) setCoupons((await cpRes.json()).coupons ?? []);
      if (bnRes.ok) setBanners((await bnRes.json()).banners ?? []);
      if (rvRes.ok) setReviews((await rvRes.json()).reviews ?? []);
      if (stRes.ok) setSiteForm((await stRes.json()).value);
      if (shRes.ok) setShippingForm((await shRes.json()).value);
      if (hpRes.ok) setHomepageForm((await hpRes.json()).value);
      if (ppRes.ok) setProductPageForm((await ppRes.json()).value);
    } catch (err) {
      console.error('Admin load error:', err);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!authReady) {
    return <div className="p-16 text-center text-sm text-[#526157]">Loading admin panel...</div>;
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-[#16211A]">Admin Panel</h1>
        <p className="text-sm text-[#526157] mt-2">
          Sign in with your administrator account to manage RAJIN BAZAR.
        </p>
        <button
          type="button"
          onClick={() => openAuthModal('login')}
          className="mt-6 px-6 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-[#16211A]">Access Restricted</h1>
        <p className="text-sm text-[#526157] mt-2">
          Your account ({user.email}) does not have administrator permissions.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-6 px-6 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium cursor-pointer"
        >
          Back to Storefront
        </button>
      </div>
    );
  }

  const updateOrderStatus = async (
    orderId: number,
    patch: { orderStatus?: string; paymentStatus?: string },
  ) => {
    const res = await authFetch(`/api/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await loadAll();
      notify('Order updated.');
    } else {
      notify('Failed to update order.', 'error');
    }
  };

  const exportCsv = async () => {
    const res = await authFetch('/api/admin/orders/export/csv');
    if (!res.ok) {
      notify('CSV export failed.', 'error');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rajin-bazar-orders.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveSettings = async (key: string, value: unknown) => {
    const res = await authFetch(`/api/admin/settings/${key}`, {
      method: 'PATCH',
      body: JSON.stringify(value),
    });
    if (res.ok) {
      await Promise.all([loadAll(), refreshBootstrap()]);
      notify('Settings saved to database.');
    } else {
      const data = await res.json().catch(() => ({}));
      notify(data.error || 'Failed to save settings.', 'error');
    }
  };

  const filteredOrders = orders.filter((o) => {
    const matchStatus = orderFilter === 'all' || o.orderStatus === orderFilter;
    const matchQ =
      !orderSearch.trim() ||
      o.orderNumber.toLowerCase().includes(orderSearch.toLowerCase()) ||
      o.customerName.toLowerCase().includes(orderSearch.toLowerCase()) ||
      o.phone.includes(orderSearch);
    return matchStatus && matchQ;
  });

  return (
    <div className="min-h-screen bg-[#F7F9F7] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="no-print lg:w-64 bg-[#0A2A16] text-white shrink-0 flex flex-col">
        <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="font-bold text-lg tracking-tight">RAJIN BAZAR</div>
            <div className="text-[11px] text-white/60">Admin Dashboard</div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-xs text-white/75 hover:text-white underline cursor-pointer"
          >
            Store
          </button>
        </div>
        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-y-auto flex-1">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSection(item.key)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  section === item.key
                    ? 'bg-white text-[#14532D]'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-white/75 hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0 cursor-pointer lg:mt-4"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Logout</span>
          </button>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 lg:p-8 min-w-0">
        {section === 'dashboard' && dashboard && (
          <div className="space-y-6">
            <h1 className="text-2xl font-bold text-[#16211A]">Dashboard Overview</h1>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Total Sales', value: formatBdt(dashboard.stats.totalSales) },
                { label: 'Total Orders', value: String(dashboard.stats.totalOrders) },
                { label: 'Pending Orders', value: String(dashboard.stats.pendingOrders) },
                { label: 'Completed Orders', value: String(dashboard.stats.completedOrders) },
                { label: 'Total Products', value: String(dashboard.stats.totalProducts) },
                { label: 'Total Customers', value: String(dashboard.stats.totalCustomers) },
                { label: 'Low Stock Alerts', value: String(dashboard.stats.lowStockCount) },
              ].map((stat) => (
                <div key={stat.label} className="bg-white border border-[#E1E8E3] rounded-xl p-5">
                  <div className="text-xs text-[#526157]">{stat.label}</div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-[#14532D] mt-1">
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white border border-[#E1E8E3] rounded-xl p-5">
                <h2 className="text-sm font-semibold text-[#16211A] mb-4">Revenue Analytics</h2>
                {dashboard.revenueSeries.length === 0 ? (
                  <p className="text-sm text-[#526157] py-16 text-center">
                    No order revenue recorded yet. Placed orders appear here automatically.
                  </p>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={dashboard.revenueSeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EFF3F0" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#14532D"
                          fill="#DCFCE7"
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="bg-white border border-[#E1E8E3] rounded-xl p-5">
                <h2 className="text-sm font-semibold text-[#16211A] mb-3">Low Stock Products</h2>
                {dashboard.lowStockProducts.length === 0 ? (
                  <p className="text-sm text-[#526157]">All products are well stocked.</p>
                ) : (
                  <ul className="divide-y divide-[#EFF3F0] text-sm">
                    {dashboard.lowStockProducts.map((lp) => (
                      <li key={lp.id} className="py-2.5 flex justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium text-[#16211A] truncate">{lp.nameEn}</div>
                          <div className="text-xs font-mono text-[#526157]">{lp.sku}</div>
                        </div>
                        <span className="font-mono font-bold text-red-600 shrink-0">
                          {lp.stockQty} left
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {section === 'products' && (
          <AdminProductsPanel
            products={products}
            categories={categories}
            brands={brands}
            onChanged={async () => {
              await Promise.all([loadAll(), refreshBootstrap()]);
            }}
            notify={notify}
          />
        )}

        {section === 'categories' && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold text-[#16211A]">Categories & Subcategories</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await authFetch('/api/admin/categories', {
                  method: 'POST',
                  body: JSON.stringify({
                    nameEn: catForm.nameEn,
                    nameBn: catForm.nameBn,
                    parentId: catForm.parentId ? Number(catForm.parentId) : null,
                    imageUrl: catForm.imageUrl,
                  }),
                });
                if (res.ok) {
                  setCatForm({ nameEn: '', nameBn: '', parentId: '', imageUrl: '' });
                  await Promise.all([loadAll(), refreshBootstrap()]);
                  notify('Category created.');
                }
              }}
              className="bg-white border border-[#E1E8E3] rounded-xl p-5 grid sm:grid-cols-5 gap-3"
            >
              <input
                required
                placeholder="Name (English)"
                value={catForm.nameEn}
                onChange={(e) => setCatForm({ ...catForm, nameEn: e.target.value })}
                className="h-9 px-3 rounded-lg border border-[#E1E8E3] text-sm"
              />
              <input
                placeholder="Name (Bengali)"
                value={catForm.nameBn}
                onChange={(e) => setCatForm({ ...catForm, nameBn: e.target.value })}
                className="h-9 px-3 rounded-lg border border-[#E1E8E3] text-sm"
              />
              <select
                value={catForm.parentId}
                onChange={(e) => setCatForm({ ...catForm, parentId: e.target.value })}
                className="h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white text-sm"
              >
                <option value="">Top-Level Category</option>
                {categories
                  .filter((c) => !c.parentId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      Sub of: {c.nameEn}
                    </option>
                  ))}
              </select>
              <input
                placeholder="Image URL"
                value={catForm.imageUrl}
                onChange={(e) => setCatForm({ ...catForm, imageUrl: e.target.value })}
                className="h-9 px-3 rounded-lg border border-[#E1E8E3] text-sm"
              />
              <button
                type="submit"
                className="h-9 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
              >
                Add Category
              </button>
            </form>

            <div className="bg-white border border-[#E1E8E3] rounded-xl overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F7F9F7] border-b border-[#E1E8E3] text-xs text-[#526157]">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Visibility</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFF3F0]">
                  {categories.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-medium">
                        {c.nameEn} {c.nameBn ? `· ${c.nameBn}` : ''}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#526157]">
                        {c.parentId ? 'Subcategory' : 'Primary'}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={async () => {
                            await authFetch(`/api/admin/categories/${c.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ isVisible: !c.isVisible }),
                            });
                            await Promise.all([loadAll(), refreshBootstrap()]);
                          }}
                          className="text-xs font-medium text-[#14532D] underline cursor-pointer"
                        >
                          {c.isVisible ? 'Visible' : 'Hidden'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await authFetch(`/api/admin/categories/${c.id}`, {
                              method: 'DELETE',
                            });
                            if (!res.ok) notify('Remove assigned products first.', 'error');
                            else await Promise.all([loadAll(), refreshBootstrap()]);
                          }}
                          className="text-[#526157] hover:text-red-600 cursor-pointer"
                          aria-label="Delete category"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'brands' && (
          <AdminBrandsPanel
            brands={brands}
            onChanged={async () => {
              await Promise.all([loadAll(), refreshBootstrap()]);
            }}
            notify={notify}
          />
        )}

        {section === 'orders' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-[#16211A]">Orders ({filteredOrders.length})</h2>
              <div className="flex flex-wrap gap-2">
                <input
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Order ID, name, phone..."
                  className="h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white text-sm"
                />
                <select
                  value={orderFilter}
                  onChange={(e) => setOrderFilter(e.target.value)}
                  className="h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white text-sm"
                >
                  <option value="all">All Statuses</option>
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void exportCsv()}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#E1E8E3] rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F7F9F7] border-b border-[#E1E8E3] text-xs text-[#526157]">
                  <tr>
                    <th className="px-4 py-3">Order ID</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Order Status</th>
                    <th className="px-4 py-3 text-right">Invoice</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFF3F0]">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-[#526157]">
                        No orders found.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3">
                          <div className="font-mono font-semibold text-[#14532D]">
                            {o.orderNumber}
                          </div>
                          <div className="text-xs text-[#526157]">{formatDateShort(o.createdAt)}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium">{o.customerName}</div>
                          <div className="text-xs font-mono text-[#526157]">
                            {o.phone} · {o.district}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums font-semibold">
                          {formatBdt(o.totalAmount)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-xs font-medium mb-1">
                            {o.paymentMethodName || o.paymentMethod.toUpperCase()}{' '}
                            {o.payment?.mode === 'demo_unconfigured' ? '(Demo)' : ''}
                          </div>
                          <select
                            value={o.paymentStatus}
                            onChange={(e) =>
                              void updateOrderStatus(o.id, { paymentStatus: e.target.value })
                            }
                            className="h-8 px-2 rounded border border-[#E1E8E3] text-xs bg-white"
                          >
                            {PAYMENT_STATUSES.map((ps) => (
                              <option key={ps} value={ps}>
                                {ps}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={o.orderStatus}
                            onChange={(e) =>
                              void updateOrderStatus(o.id, { orderStatus: e.target.value })
                            }
                            className="h-8 px-2 rounded border border-[#E1E8E3] text-xs bg-white"
                          >
                            {ORDER_STATUSES.map((os) => (
                              <option key={os} value={os}>
                                {os}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setInvoiceOrder(o)}
                            className="p-2 rounded-lg hover:bg-[#EFF3F0] text-[#14532D] cursor-pointer"
                            aria-label="Print invoice"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(section === 'customers' || section === 'users') && (
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-[#16211A]">
              {section === 'customers' ? 'Customers' : 'User Management & Roles'}
            </h2>
            <div className="bg-white border border-[#E1E8E3] rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F7F9F7] border-b border-[#E1E8E3] text-xs text-[#526157]">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Orders</th>
                    <th className="px-4 py-3">Spent</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3 text-right">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFF3F0]">
                  {adminUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium">{u.fullName || u.email}</div>
                        <div className="text-xs text-[#526157]">{u.email}</div>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">{u.orderCount}</td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {formatBdt(u.totalSpent)}
                      </td>
                      <td className="px-4 py-3">
                        {section === 'users' && user.roleName === 'super_admin' ? (
                          <select
                            value={u.roleId}
                            onChange={async (e) => {
                              const res = await authFetch(`/api/admin/users/${u.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ roleId: Number(e.target.value) }),
                              });
                              if (res.ok) {
                                await loadAll();
                                notify('Role updated.');
                              }
                            }}
                            className="h-8 px-2 rounded border border-[#E1E8E3] text-xs bg-white"
                          >
                            {roles.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs font-medium">{u.roleName}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await authFetch(`/api/admin/users/${u.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ isBlocked: !u.isBlocked }),
                            });
                            await loadAll();
                            notify(u.isBlocked ? 'User unblocked.' : 'User blocked.');
                          }}
                          className={`text-xs font-medium underline cursor-pointer ${
                            u.isBlocked ? 'text-[#14532D]' : 'text-red-700'
                          }`}
                        >
                          {u.isBlocked ? 'Unblock' : 'Block'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'payments' && (
          <AdminPaymentsPanel
            onChanged={async () => {
              await Promise.all([loadAll(), refreshBootstrap()]);
            }}
            notify={notify}
          />
        )}

        {section === 'shipping' && shippingForm && (
          <div className="space-y-5 max-w-xl">
            <h2 className="text-xl font-bold text-[#16211A]">Shipping Settings</h2>
            <div className="bg-white border border-[#E1E8E3] rounded-xl p-6 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-[#526157]">Inside Dhaka (৳)</label>
                  <input
                    type="number"
                    value={shippingForm.insideDhakaCharge}
                    onChange={(e) =>
                      setShippingForm({
                        ...shippingForm,
                        insideDhakaCharge: Number(e.target.value),
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] font-mono mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#526157]">Outside Dhaka (৳)</label>
                  <input
                    type="number"
                    value={shippingForm.outsideDhakaCharge}
                    onChange={(e) =>
                      setShippingForm({
                        ...shippingForm,
                        outsideDhakaCharge: Number(e.target.value),
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] font-mono mt-1"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-[#526157]">
                  Free Inside-Dhaka Delivery Threshold (৳)
                </label>
                <input
                  type="number"
                  value={shippingForm.freeDeliveryThreshold}
                  onChange={(e) =>
                    setShippingForm({
                      ...shippingForm,
                      freeDeliveryThreshold: Number(e.target.value),
                    })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] font-mono mt-1"
                />
              </div>
              <button
                type="button"
                onClick={() => void saveSettings('shipping', shippingForm)}
                className="px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
              >
                Save Shipping Rates
              </button>
            </div>
          </div>
        )}

        {section === 'coupons' && (
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-[#16211A]">Coupons & Discounts</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await authFetch('/api/admin/coupons', {
                  method: 'POST',
                  body: JSON.stringify({
                    code: couponForm.code,
                    discountType: couponForm.discountType,
                    discountValue: Number(couponForm.discountValue),
                    minOrderAmount: Number(couponForm.minOrderAmount),
                    maxUsage: couponForm.maxUsage ? Number(couponForm.maxUsage) : null,
                  }),
                });
                if (res.ok) {
                  setCouponForm({
                    code: '',
                    discountType: 'percent',
                    discountValue: 10,
                    minOrderAmount: 500,
                    maxUsage: '',
                  });
                  await loadAll();
                  notify('Coupon created.');
                } else {
                  notify('Could not create coupon.', 'error');
                }
              }}
              className="bg-white border border-[#E1E8E3] rounded-xl p-5 grid sm:grid-cols-6 gap-3"
            >
              <input
                required
                placeholder="CODE"
                value={couponForm.code}
                onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
                className="h-9 px-3 rounded-lg border border-[#E1E8E3] font-mono text-sm uppercase"
              />
              <select
                value={couponForm.discountType}
                onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value })}
                className="h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white text-sm"
              >
                <option value="percent">Percent (%)</option>
                <option value="fixed">Fixed (৳)</option>
              </select>
              <input
                type="number"
                required
                min={1}
                placeholder="Value"
                value={couponForm.discountValue}
                onChange={(e) =>
                  setCouponForm({ ...couponForm, discountValue: Number(e.target.value) })
                }
                className="h-9 px-3 rounded-lg border border-[#E1E8E3] font-mono text-sm"
              />
              <input
                type="number"
                min={0}
                placeholder="Min order"
                value={couponForm.minOrderAmount}
                onChange={(e) =>
                  setCouponForm({ ...couponForm, minOrderAmount: Number(e.target.value) })
                }
                className="h-9 px-3 rounded-lg border border-[#E1E8E3] font-mono text-sm"
              />
              <input
                type="number"
                min={1}
                placeholder="Max uses"
                value={couponForm.maxUsage}
                onChange={(e) => setCouponForm({ ...couponForm, maxUsage: e.target.value })}
                className="h-9 px-3 rounded-lg border border-[#E1E8E3] font-mono text-sm"
              />
              <button
                type="submit"
                className="h-9 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
              >
                Create
              </button>
            </form>

            <div className="bg-white border border-[#E1E8E3] rounded-xl overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F7F9F7] border-b border-[#E1E8E3] text-xs text-[#526157]">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Discount</th>
                    <th className="px-4 py-3">Min Order</th>
                    <th className="px-4 py-3">Usage</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFF3F0]">
                  {coupons.map((cp) => (
                    <tr key={cp.id}>
                      <td className="px-4 py-3 font-mono font-semibold text-[#14532D]">
                        {cp.code}
                      </td>
                      <td className="px-4 py-3 font-mono">
                        {cp.discountType === 'percent'
                          ? `${cp.discountValue}%`
                          : formatBdt(cp.discountValue)}
                      </td>
                      <td className="px-4 py-3 font-mono">{formatBdt(cp.minOrderAmount)}</td>
                      <td className="px-4 py-3 font-mono">
                        {cp.usedCount} / {cp.maxUsage ?? '∞'}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={async () => {
                            await authFetch(`/api/admin/coupons/${cp.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ isActive: !cp.isActive }),
                            });
                            await loadAll();
                          }}
                          className="text-xs underline text-[#14532D] cursor-pointer"
                        >
                          {cp.isActive ? 'Active' : 'Disabled'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await authFetch(`/api/admin/coupons/${cp.id}`, { method: 'DELETE' });
                            await loadAll();
                          }}
                          className="text-[#526157] hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'homepage' && homepageForm && (
          <div className="space-y-5 max-w-xl">
            <h2 className="text-xl font-bold text-[#16211A]">Homepage Management</h2>
            <div className="bg-white border border-[#E1E8E3] rounded-xl p-6 space-y-3 text-sm">
              {[
                ['showFeaturedCategories', 'Show Featured Categories'],
                ['showFlashSale', 'Show Flash Sale Section'],
                ['showBestSellers', 'Show Best Selling Products'],
                ['showCombos', 'Show Special Combo Offers'],
                ['showNewArrivals', 'Show New Arrivals'],
                ['showFeaturedProducts', 'Show Featured Products'],
                ['showDiscounted', 'Show Discounted Deals'],
                ['showReviews', 'Show Customer Reviews'],
              ].map(([k, label]) => (
                <label key={k} className="flex items-center justify-between py-1 cursor-pointer">
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(homepageForm[k as keyof HomepageSettings])}
                    onChange={(e) =>
                      setHomepageForm({ ...homepageForm, [k]: e.target.checked })
                    }
                    className="accent-[#14532D]"
                  />
                </label>
              ))}
              <button
                type="button"
                onClick={() => void saveSettings('homepage', homepageForm)}
                className="mt-4 px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
              >
                Save Homepage Layout
              </button>
            </div>
          </div>
        )}

        {section === 'product_page' && productPageForm && (
          <AdminProductPageSettingsPanel
            value={productPageForm}
            onChange={setProductPageForm}
            onSave={async () => {
              await saveSettings('product_page', productPageForm);
            }}
          />
        )}

        {section === 'banners' && (
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-[#16211A]">Banner Management</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await authFetch('/api/admin/banners', {
                  method: 'POST',
                  body: JSON.stringify(bannerForm),
                });
                if (res.ok) {
                  setBannerForm({ ...bannerForm, titleEn: '', titleBn: '', subtitleEn: '' });
                  await Promise.all([loadAll(), refreshBootstrap()]);
                  notify('Banner added.');
                }
              }}
              className="bg-white border border-[#E1E8E3] rounded-xl p-5 grid sm:grid-cols-2 gap-3 text-sm"
            >
              <input
                required
                placeholder="Title (English)"
                value={bannerForm.titleEn}
                onChange={(e) => setBannerForm({ ...bannerForm, titleEn: e.target.value })}
                className="h-9 px-3 rounded-lg border border-[#E1E8E3]"
              />
              <input
                placeholder="Title (Bengali)"
                value={bannerForm.titleBn}
                onChange={(e) => setBannerForm({ ...bannerForm, titleBn: e.target.value })}
                className="h-9 px-3 rounded-lg border border-[#E1E8E3]"
              />
              <input
                placeholder="Subtitle"
                value={bannerForm.subtitleEn}
                onChange={(e) => setBannerForm({ ...bannerForm, subtitleEn: e.target.value })}
                className="h-9 px-3 rounded-lg border border-[#E1E8E3]"
              />
              <input
                required
                placeholder="Image URL"
                value={bannerForm.imageUrl}
                onChange={(e) => setBannerForm({ ...bannerForm, imageUrl: e.target.value })}
                className="h-9 px-3 rounded-lg border border-[#E1E8E3] font-mono text-xs"
              />
              <select
                value={bannerForm.placement}
                onChange={(e) => setBannerForm({ ...bannerForm, placement: e.target.value })}
                className="h-9 px-3 rounded-lg border border-[#E1E8E3] bg-white"
              >
                <option value="hero">Hero Slider</option>
                <option value="promo">Promo Banner</option>
              </select>
              <button
                type="submit"
                className="h-9 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
              >
                Add Banner
              </button>
            </form>

            <div className="space-y-3">
              {banners.map((b) => (
                <div
                  key={b.id}
                  className="bg-white border border-[#E1E8E3] rounded-xl p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="font-semibold text-sm">{b.titleEn}</div>
                    <div className="text-xs text-[#526157]">Placement: {b.placement}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={async () => {
                        await authFetch(`/api/admin/banners/${b.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ isActive: !b.isActive }),
                        });
                        await Promise.all([loadAll(), refreshBootstrap()]);
                      }}
                      className="text-xs underline text-[#14532D] cursor-pointer"
                    >
                      {b.isActive ? 'Active' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await authFetch(`/api/admin/banners/${b.id}`, { method: 'DELETE' });
                        await Promise.all([loadAll(), refreshBootstrap()]);
                      }}
                      className="text-[#526157] hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'reviews' && (
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-[#16211A]">Reviews Moderation</h2>
            <div className="bg-white border border-[#E1E8E3] rounded-xl divide-y divide-[#EFF3F0]">
              {reviews.map((r) => (
                <div key={r.id} className="p-4 flex items-start justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold">
                      {r.reviewerName} · {r.rating}/5 ·{' '}
                      <span className="font-normal text-[#526157]">{r.productName}</span>
                    </div>
                    <p className="text-xs text-[#526157] mt-1">{r.comment}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await authFetch(`/api/admin/reviews/${r.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ isApproved: !r.isApproved }),
                        });
                        await loadAll();
                      }}
                      className="text-xs underline text-[#14532D] cursor-pointer"
                    >
                      {r.isApproved ? 'Approved' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await authFetch(`/api/admin/reviews/${r.id}`, { method: 'DELETE' });
                        await loadAll();
                      }}
                      className="text-[#526157] hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'reports' && dashboard && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold text-[#16211A]">Reports & Analytics</h2>
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#E1E8E3] rounded-xl p-5">
                <h3 className="text-sm font-semibold mb-4">Orders by Status</h3>
                {dashboard.statusBreakdown.length === 0 ? (
                  <p className="text-sm text-[#526157] py-12 text-center">No order data yet.</p>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dashboard.statusBreakdown}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EFF3F0" />
                        <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#14532D" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
              <div className="bg-white border border-[#E1E8E3] rounded-xl p-5">
                <h3 className="text-sm font-semibold mb-4">Daily Revenue (৳)</h3>
                {dashboard.revenueSeries.length === 0 ? (
                  <p className="text-sm text-[#526157] py-12 text-center">No revenue data yet.</p>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={dashboard.revenueSeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EFF3F0" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Area type="monotone" dataKey="revenue" stroke="#15803D" fill="#DCFCE7" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {section === 'settings' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E1E8E3] pb-4">
              <div>
                <h2 className="text-xl font-bold text-[#16211A]">Website Settings</h2>
                <p className="text-xs text-[#526157] mt-0.5">
                  Manage general store information and Contact &amp; Order Button settings.
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-[#E1E8E3] bg-white p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setSettingsTab('general')}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                    settingsTab === 'general'
                      ? 'bg-[#14532D] text-white'
                      : 'text-[#526157] hover:bg-[#F7F9F7]'
                  }`}
                >
                  General Settings
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsTab('contact_buttons')}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                    settingsTab === 'contact_buttons'
                      ? 'bg-[#14532D] text-white'
                      : 'text-[#526157] hover:bg-[#F7F9F7]'
                  }`}
                >
                  Contact &amp; Order Buttons
                </button>
              </div>
            </div>

            {settingsTab === 'contact_buttons' && productPageForm && (
              <AdminProductPageSettingsPanel
                mode="contact_only"
                value={productPageForm}
                onChange={setProductPageForm}
                onSave={async () => {
                  await saveSettings('product_page', productPageForm);
                }}
              />
            )}

            {settingsTab === 'general' && siteForm && (
              <div className="max-w-2xl bg-white border border-[#E1E8E3] rounded-xl p-6 space-y-4 text-sm">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-[#526157]">Website Name</label>
                    <input
                      value={siteForm.siteName}
                      onChange={(e) => setSiteForm({ ...siteForm, siteName: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#526157]">Email</label>
                    <input
                      value={siteForm.email}
                      onChange={(e) => setSiteForm({ ...siteForm, email: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] mt-1"
                    />
                  </div>
                </div>
                <div className="rounded-lg bg-[#F7F9F7] border border-[#E1E8E3] px-4 py-3 text-xs text-[#526157] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    WhatsApp &amp; Call For Order numbers are managed in{' '}
                    <strong className="text-[#16211A]">Contact &amp; Order Buttons</strong>.
                  </span>
                  <button
                    type="button"
                    onClick={() => setSettingsTab('contact_buttons')}
                    className="font-semibold text-[#14532D] hover:underline cursor-pointer"
                  >
                    Open Contact &amp; Order Buttons
                  </button>
                </div>
                <div>
                  <label className="text-xs font-medium text-[#526157]">Announcement Bar (EN)</label>
                  <input
                    value={siteForm.announcementEn}
                    onChange={(e) => setSiteForm({ ...siteForm, announcementEn: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#526157]">Business Address</label>
                  <input
                    value={siteForm.address}
                    onChange={(e) => setSiteForm({ ...siteForm, address: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#526157]">Footer Description</label>
                  <textarea
                    rows={2}
                    value={siteForm.footerTextEn}
                    onChange={(e) => setSiteForm({ ...siteForm, footerTextEn: e.target.value })}
                    className="w-full p-3 rounded-lg border border-[#E1E8E3] mt-1"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void saveSettings('site', siteForm)}
                  className="px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Website Settings
                </button>
              </div>
            )}
          </div>
        )}

        {section === 'profile' && (
          <div className="max-w-lg bg-white border border-[#E1E8E3] rounded-xl p-6 space-y-3">
            <h2 className="text-xl font-bold text-[#16211A]">Admin Profile</h2>
            <div className="text-sm space-y-1">
              <p>
                <span className="text-[#526157]">Name:</span> <strong>{user.fullName}</strong>
              </p>
              <p>
                <span className="text-[#526157]">Email:</span> {user.email}
              </p>
              <p>
                <span className="text-[#526157]">Role:</span>{' '}
                <span className="font-mono text-[#14532D] font-semibold">{user.roleName}</span>
              </p>
            </div>
          </div>
        )}
      </main>

      {invoiceOrder && (
        <InvoiceModal
          order={invoiceOrder}
          site={bootstrap?.site}
          onClose={() => setInvoiceOrder(null)}
        />
      )}
    </div>
  );
};
