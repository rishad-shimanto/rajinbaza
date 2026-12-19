import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  brands,
  cartItems,
  carts,
  categories,
  productImages,
  products,
  productVariants,
  settings,
} from '../db/schema.ts';
import { ensureSeedData } from '../db/seed.ts';

let seedPromise: Promise<void> | null = null;

export async function runSeedOnce(): Promise<void> {
  if (!seedPromise) {
    seedPromise = ensureSeedData().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  await seedPromise;
}

export async function getSettingValue<T extends Record<string, unknown>>(
  key: string,
  fallback: T,
): Promise<T> {
  const rows = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  if (!rows[0] || !rows[0].value) return fallback;
  return { ...fallback, ...(rows[0].value as T) };
}

export async function hydrateProducts(
  rows: Array<typeof products.$inferSelect>,
) {
  if (!rows.length) return [];
  const productIds = rows.map((r) => r.id);
  const categoryIds = Array.from(new Set(rows.map((r) => r.categoryId)));
  const brandIds = Array.from(
    new Set(rows.map((r) => r.brandId).filter((id): id is number => id !== null)),
  );

  const [imgRows, varRows, catRows, brandRows] = await Promise.all([
    db
      .select()
      .from(productImages)
      .where(inArray(productImages.productId, productIds))
      .orderBy(desc(productImages.isThumbnail), asc(productImages.sortOrder), asc(productImages.id)),
    db
      .select()
      .from(productVariants)
      .where(inArray(productVariants.productId, productIds))
      .orderBy(asc(productVariants.id)),
    categoryIds.length
      ? db.select().from(categories).where(inArray(categories.id, categoryIds))
      : Promise.resolve([]),
    brandIds.length
      ? db.select().from(brands).where(inArray(brands.id, brandIds))
      : Promise.resolve([]),
  ]);

  const imgMap = new Map<number, typeof imgRows>();
  for (const img of imgRows) {
    const arr = imgMap.get(img.productId) ?? [];
    arr.push(img);
    imgMap.set(img.productId, arr);
  }
  const varMap = new Map<number, typeof varRows>();
  for (const v of varRows) {
    const arr = varMap.get(v.productId) ?? [];
    arr.push(v);
    varMap.set(v.productId, arr);
  }
  const catMap = new Map(catRows.map((c) => [c.id, c]));
  const brandMap = new Map(brandRows.map((b) => [b.id, b]));

  return rows.map((p) => {
    const cat = catMap.get(p.categoryId);
    const br = p.brandId ? brandMap.get(p.brandId) : undefined;
    return {
      ...p,
      categoryNameEn: cat?.nameEn ?? '',
      categoryNameBn: cat?.nameBn ?? '',
      categorySlug: cat?.slug ?? '',
      brandName: br?.name ?? '',
      brandLogoUrl: br?.logoUrl ?? '',
      images: imgMap.get(p.id) ?? [],
      variants: varMap.get(p.id) ?? [],
    };
  });
}

export async function getOrCreateCart(
  userId: number | null,
  sessionKey: string | null,
): Promise<typeof carts.$inferSelect> {
  if (userId) {
    const existing = await db
      .select()
      .from(carts)
      .where(eq(carts.userId, userId))
      .limit(1);
    if (existing[0]) return existing[0];
    const [created] = await db.insert(carts).values({ userId }).returning();
    return created;
  }

  const safeKey = sessionKey && sessionKey.length >= 8 ? sessionKey.slice(0, 80) : null;
  if (!safeKey) {
    throw new Error('Missing cart session key.');
  }
  const existing = await db
    .select()
    .from(carts)
    .where(eq(carts.sessionKey, safeKey))
    .limit(1);
  if (existing[0]) return existing[0];
  const inserted = await db
    .insert(carts)
    .values({ sessionKey: safeKey })
    .onConflictDoNothing({ target: carts.sessionKey })
    .returning();
  if (inserted[0]) return inserted[0];
  const retry = await db
    .select()
    .from(carts)
    .where(eq(carts.sessionKey, safeKey))
    .limit(1);
  return retry[0];
}

export async function buildCartView(cartId: number) {
  const items = await db
    .select()
    .from(cartItems)
    .where(eq(cartItems.cartId, cartId))
    .orderBy(desc(cartItems.id));

  if (!items.length) {
    return { items: [], subtotal: 0, itemCount: 0 };
  }

  const productIds = Array.from(new Set(items.map((i) => i.productId)));
  const prodRows = await db
    .select()
    .from(products)
    .where(inArray(products.id, productIds));
  const hydrated = await hydrateProducts(prodRows);
  const prodMap = new Map(hydrated.map((p) => [p.id, p]));

  const viewItems = items
    .map((item) => {
      const prod = prodMap.get(item.productId);
      if (!prod) return null;
      const variant = item.variantId
        ? prod.variants.find((v) => v.id === item.variantId)
        : undefined;
      const regularPrice = variant ? variant.price : prod.regularPrice;
      const disc = variant ? variant.discountPrice : prod.discountPrice;
      const unitPrice = disc && disc > 0 && disc < regularPrice ? disc : regularPrice;
      const stockQty = variant ? variant.stockQty : prod.stockQty;
      const imageUrl = prod.images[0]?.url ?? '';
      return {
        id: item.id,
        productId: prod.id,
        variantId: variant?.id ?? null,
        quantity: item.quantity,
        nameEn: prod.nameEn,
        nameBn: prod.nameBn,
        slug: prod.slug,
        sku: variant?.sku || prod.sku,
        variantLabel: variant?.label || prod.weight || '',
        unitPrice,
        regularPrice,
        stockQty,
        imageUrl,
        lineTotal: unitPrice * item.quantity,
      };
    })
    .filter((i): i is NonNullable<typeof i> => i !== null);

  const subtotal = viewItems.reduce((sum, i) => sum + i.lineTotal, 0);
  const itemCount = viewItems.reduce((sum, i) => sum + i.quantity, 0);
  return { items: viewItems, subtotal, itemCount };
}

export function sanitizeSlug(input: string, fallbackPrefix = 'item'): string {
  const clean = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (clean) return clean;
  return `${fallbackPrefix}-${Date.now().toString(36)}`;
}

export function csvEscape(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export async function recalcProductRating(productId: number) {
  const [agg] = await db
    .select({
      avg: sql<string>`COALESCE(ROUND(AVG(rating)::numeric, 2), 0)::text`,
      cnt: sql<number>`COUNT(*)::int`,
    })
    .from(sql`reviews`)
    .where(sql`product_id = ${productId} AND is_approved = true`);

  await db
    .update(products)
    .set({
      ratingAvg: agg?.avg ?? '0.00',
      reviewCount: agg?.cnt ?? 0,
      updatedAt: new Date(),
    })
    .where(eq(products.id, productId));
}
