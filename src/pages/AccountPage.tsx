import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Heart,
  LogOut,
  MapPin,
  Package,
  Printer,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { authFetch, updateUserPassword } from '../lib/firebase.ts';
import { BD_DISTRICTS, formatBdt, formatDateShort } from '../lib/format.ts';
import type { AddressItem, OrderView, ProductItem } from '../types.ts';
import { ProductCard } from '../components/ProductCard.tsx';
import { InvoiceModal } from '../components/InvoiceModal.tsx';

type TabKey = 'orders' | 'wishlist' | 'addresses' | 'profile' | 'notifications';

export const AccountPage: React.FC = () => {
  const {
    bootstrap,
    user,
    authReady,
    route,
    navigate,
    openAuthModal,
    handleLogout,
    refreshUser,
    notify,
  } = useStore();

  const initialTab = useMemo(() => {
    const idx = route.indexOf('?');
    const t = new URLSearchParams(idx >= 0 ? route.slice(idx + 1) : '').get('tab');
    return (['orders', 'wishlist', 'addresses', 'profile', 'notifications'].includes(t || '')
      ? t
      : 'orders') as TabKey;
  }, [route]);

  const [tab, setTab] = useState<TabKey>(initialTab);
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [wishlist, setWishlist] = useState<ProductItem[]>([]);
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [notifications, setNotifications] = useState<
    Array<{ id: number; title: string; message: string; isRead: boolean; createdAt: string }>
  >([]);
  const [invoiceOrder, setInvoiceOrder] = useState<OrderView | null>(null);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    fullName: '',
    phone: '',
    district: 'Dhaka',
    area: '',
    fullAddress: '',
    isDefault: true,
  });

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName || '');
    setPhone(user.phone || '');
    setAddrForm((f) => ({ ...f, fullName: user.fullName || '', phone: user.phone || '' }));

    const load = async () => {
      try {
        const [oRes, wRes, aRes, nRes] = await Promise.all([
          authFetch('/api/account/orders'),
          authFetch('/api/account/wishlist'),
          authFetch('/api/account/addresses'),
          authFetch('/api/account/notifications'),
        ]);
        if (oRes.ok) setOrders((await oRes.json()).orders ?? []);
        if (wRes.ok) setWishlist((await wRes.json()).products ?? []);
        if (aRes.ok) setAddresses((await aRes.json()).addresses ?? []);
        if (nRes.ok) setNotifications((await nRes.json()).notifications ?? []);
      } catch (err) {
        console.error('Account load error:', err);
      }
    };
    void load();
  }, [user]);

  if (authReady && !user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#16211A]">Sign in to your account</h1>
        <p className="text-sm text-[#526157] mt-2">
          Track orders, manage delivery addresses, view your wishlist, and update your profile.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="px-6 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium cursor-pointer"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('register')}
            className="px-6 py-2.5 rounded-lg border border-[#E1E8E3] text-sm font-medium cursor-pointer"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/account/profile', {
      method: 'PATCH',
      body: JSON.stringify({ fullName, phone }),
    });
    if (res.ok) {
      await refreshUser();
      notify('Profile updated.');
    } else {
      notify('Could not update profile.', 'error');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateUserPassword(newPassword);
      setNewPassword('');
      notify('Password updated successfully.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Re-login required to change password.', 'error');
    }
  };

  const handleCancelOrder = async (id: number) => {
    const res = await authFetch(`/api/account/orders/${id}/cancel`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Could not cancel order.', 'error');
      return;
    }
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, orderStatus: 'Cancelled' } : o)));
    notify('Order cancelled and stock restored.');
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/account/addresses', {
      method: 'POST',
      body: JSON.stringify(addrForm),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Could not save address.', 'error');
      return;
    }
    setAddresses((prev) => [data.address, ...prev]);
    setAddrForm((f) => ({ ...f, area: '', fullAddress: '' }));
    notify('Address saved.');
  };

  const handleDeleteAddress = async (id: number) => {
    const res = await authFetch(`/api/account/addresses/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      notify('Address removed.');
    }
  };

  const markNotificationsRead = async () => {
    await authFetch('/api/account/notifications/read', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await refreshUser();
  };

  const isAdmin = Boolean(user && ['super_admin', 'admin', 'staff'].includes(user.roleName));

  return (
    <div className="max-w-[1320px] mx-auto px-4 lg:px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E1E8E3]">
        <div>
          <h1 className="text-2xl font-bold text-[#16211A]">My Account</h1>
          <p className="text-sm text-[#526157]">
            {user?.fullName} · {user?.email}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-xs font-medium cursor-pointer"
            >
              Open Admin Panel
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E1E8E3] text-xs font-medium text-[#16211A] hover:bg-[#F7F9F7] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[240px_1fr] gap-8 mt-8">
        <aside className="space-y-1">
          {[
            { key: 'orders', label: 'Order History', icon: Package },
            { key: 'wishlist', label: 'Wishlist', icon: Heart },
            { key: 'addresses', label: 'Delivery Addresses', icon: MapPin },
            { key: 'profile', label: 'Profile & Password', icon: UserIcon },
            { key: 'notifications', label: 'Notifications', icon: Bell },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key as TabKey)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
                  tab === item.key
                    ? 'bg-[#14532D] text-white'
                    : 'text-[#526157] hover:bg-[#F7F9F7] hover:text-[#16211A]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        <div>
          {tab === 'orders' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#16211A]">Order History</h2>
              {orders.length === 0 ? (
                <div className="bg-[#F7F9F7] border border-[#E1E8E3] rounded-xl p-10 text-center">
                  <p className="text-sm text-[#526157]">You haven’t placed any orders yet.</p>
                  <button
                    type="button"
                    onClick={() => navigate('/shop')}
                    className="mt-4 px-5 py-2 rounded-lg bg-[#14532D] text-white text-xs font-medium cursor-pointer"
                  >
                    Start Shopping
                  </button>
                </div>
              ) : (
                orders.map((o) => (
                  <div
                    key={o.id}
                    className="bg-white border border-[#E1E8E3] rounded-xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFF3F0]">
                      <div>
                        <div className="font-mono font-bold text-[#14532D]">{o.orderNumber}</div>
                        <div className="text-xs text-[#526157]">
                          {formatDateShort(o.createdAt)} ·{' '}
                          {o.paymentMethodName || o.paymentMethod.toUpperCase()} · Payment:{' '}
                          <span className="font-semibold text-[#16211A]">{o.paymentStatus}</span>
                          {o.payment?.transactionId && o.payment?.mode === 'manual'
                            ? ` · TxID: ${o.payment.transactionId}`
                            : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-[#16211A]">{o.orderStatus}</span>
                        <span className="font-mono font-bold text-[#14532D]">
                          {formatBdt(o.totalAmount)}
                        </span>
                      </div>
                    </div>
                    <div className="text-xs text-[#526157] space-y-1">
                      {(o.items ?? []).map((it) => (
                        <div key={it.id} className="flex justify-between">
                          <span>
                            {it.productName} × {it.quantity}
                          </span>
                          <span className="font-mono">{formatBdt(it.lineTotal)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setInvoiceOrder(o)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E1E8E3] text-xs font-medium hover:bg-[#F7F9F7] cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Invoice
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/track?order=${o.orderNumber}`)}
                        className="px-3 py-1.5 rounded-lg border border-[#E1E8E3] text-xs font-medium hover:bg-[#F7F9F7] cursor-pointer"
                      >
                        Track
                      </button>
                      {['Pending', 'Confirmed'].includes(o.orderStatus) && (
                        <button
                          type="button"
                          onClick={() => void handleCancelOrder(o.id)}
                          className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-medium hover:bg-red-50 cursor-pointer"
                        >
                          Cancel Order
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'wishlist' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#16211A]">Saved Wishlist</h2>
              {wishlist.length === 0 ? (
                <p className="text-sm text-[#526157] bg-[#F7F9F7] p-8 rounded-xl border border-[#E1E8E3]">
                  Your wishlist is empty.
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {wishlist.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'addresses' && (
            <div className="space-y-6">
              <h2 className="text-lg font-bold text-[#16211A]">Delivery Addresses</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {addresses.map((a) => (
                  <div key={a.id} className="bg-white border border-[#E1E8E3] rounded-xl p-4">
                    <div className="flex justify-between items-start">
                      <div className="font-semibold text-sm text-[#16211A]">
                        {a.label} {a.isDefault ? '· Default' : ''}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteAddress(a.id)}
                        className="text-[#526157] hover:text-red-600 cursor-pointer"
                        aria-label="Delete address"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#16211A] mt-1">{a.fullName} · {a.phone}</p>
                    <p className="text-xs text-[#526157] mt-1">
                      {a.fullAddress}, {a.area}, {a.district}
                    </p>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddAddress}
                className="bg-[#F7F9F7] border border-[#E1E8E3] rounded-xl p-6 space-y-3"
              >
                <h3 className="text-sm font-semibold text-[#16211A]">Add New Address</h3>
                <div className="grid sm:grid-cols-3 gap-3">
                  <input
                    required
                    value={addrForm.label}
                    onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                    placeholder="Label (Home, Office)"
                    className="h-10 px-3 rounded-lg border border-[#E1E8E3] bg-white text-sm"
                  />
                  <input
                    required
                    value={addrForm.fullName}
                    onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })}
                    placeholder="Recipient Name"
                    className="h-10 px-3 rounded-lg border border-[#E1E8E3] bg-white text-sm"
                  />
                  <input
                    required
                    value={addrForm.phone}
                    onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                    placeholder="Mobile Number"
                    className="h-10 px-3 rounded-lg border border-[#E1E8E3] bg-white text-sm font-mono"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <select
                    value={addrForm.district}
                    onChange={(e) => setAddrForm({ ...addrForm, district: e.target.value })}
                    className="h-10 px-3 rounded-lg border border-[#E1E8E3] bg-white text-sm"
                  >
                    {BD_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    value={addrForm.area}
                    onChange={(e) => setAddrForm({ ...addrForm, area: e.target.value })}
                    placeholder="Area / Thana"
                    className="h-10 px-3 rounded-lg border border-[#E1E8E3] bg-white text-sm"
                  />
                </div>
                <input
                  required
                  value={addrForm.fullAddress}
                  onChange={(e) => setAddrForm({ ...addrForm, fullAddress: e.target.value })}
                  placeholder="House, Road, Flat number"
                  className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] bg-white text-sm"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Address
                </button>
              </form>
            </div>
          )}

          {tab === 'profile' && (
            <div className="grid md:grid-cols-2 gap-6">
              <form
                onSubmit={handleSaveProfile}
                className="bg-white border border-[#E1E8E3] rounded-xl p-6 space-y-4"
              >
                <h2 className="text-base font-bold text-[#16211A]">Edit Profile</h2>
                <div>
                  <label className="block text-xs font-medium text-[#526157] mb-1">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526157] mb-1">Phone</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] text-sm font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Changes
                </button>
              </form>

              <form
                onSubmit={handlePasswordChange}
                className="bg-white border border-[#E1E8E3] rounded-xl p-6 space-y-4"
              >
                <h2 className="text-base font-bold text-[#16211A]">Change Password</h2>
                <div>
                  <label className="block text-xs font-medium text-[#526157] mb-1">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full h-10 px-3 rounded-lg border border-[#E1E8E3] text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg border border-[#14532D] text-[#14532D] text-xs font-semibold hover:bg-[#F0FDF4] cursor-pointer"
                >
                  Update Password
                </button>
              </form>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-bold text-[#16211A]">Notifications</h2>
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void markNotificationsRead()}
                    className="text-xs text-[#14532D] hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="text-sm text-[#526157]">No notifications yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-4 rounded-xl border ${
                        n.isRead ? 'bg-white border-[#EFF3F0]' : 'bg-[#F0FDF4] border-[#DCFCE7]'
                      }`}
                    >
                      <div className="text-sm font-semibold text-[#16211A]">{n.title}</div>
                      <p className="text-xs text-[#526157] mt-1">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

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
