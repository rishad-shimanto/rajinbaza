import type { Lang } from '../types.ts';

export function formatBdt(amount: number, symbol = '৳'): string {
  const num = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${symbol}${num.toLocaleString('en-BD')}`;
}

export function discountPercent(regular: number, discounted?: number | null): number {
  if (!discounted || discounted >= regular || regular <= 0) return 0;
  return Math.round(((regular - discounted) / regular) * 100);
}

export function effectivePrice(regular: number, discounted?: number | null): number {
  return discounted && discounted > 0 && discounted < regular ? discounted : regular;
}

export function localized(lang: Lang, en?: string | null, bn?: string | null): string {
  if (lang === 'bn' && bn && bn.trim().length > 0) return bn;
  return en ?? '';
}

export function safeUrl(url?: string | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/')) {
    const base = import.meta.env.BASE_URL || '/';
    const prefix = base.endsWith('/') ? base : `${base}/`;
    return `${prefix}${trimmed.slice(1)}`;
  }
  if (trimmed.startsWith('./') || trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function formatDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const BD_DISTRICTS = [
  'Dhaka',
  'Gazipur',
  'Narayanganj',
  'Savar',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Barishal',
  'Rangpur',
  'Mymensingh',
  'Cumilla',
  'Bogura',
  'Jessore',
  'Cox\'s Bazar',
  'Dinajpur',
  'Pabna',
  'Natore',
  'Tangail',
  'Faridpur',
  'Kushtia',
  'Noakhali',
  'Feni',
  'Brahmanbaria',
  'Sirajganj',
];

export const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Returned',
] as const;

export const PAYMENT_STATUSES = [
  'Pending',
  'Pending Verification',
  'Paid',
  'Failed',
  'Rejected',
  'Refunded',
] as const;
