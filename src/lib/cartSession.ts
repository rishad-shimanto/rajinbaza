const CART_KEY = 'rajin_bazar_cart_session';
const RECENT_KEY = 'rajin_bazar_recently_viewed';

export function getCartSessionKey(): string {
  try {
    let key = localStorage.getItem(CART_KEY);
    if (!key) {
      key = `rb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(CART_KEY, key);
    }
    return key;
  } catch {
    return 'rb_ephemeral_session';
  }
}

export function getRecentlyViewedSlugs(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string').slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function pushRecentlyViewedSlug(slug: string): void {
  try {
    const current = getRecentlyViewedSlugs().filter((s) => s !== slug);
    localStorage.setItem(RECENT_KEY, JSON.stringify([slug, ...current].slice(0, 8)));
  } catch {
    // ignore storage errors
  }
}
