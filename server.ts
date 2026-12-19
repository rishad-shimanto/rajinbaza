import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  addresses,
  banners,
  brands,
  cartItems,
  carts,
  categories,
  coupons,
  newsletterSubscribers,
  notifications,
  orderItems,
  orders,
  paymentMethods,
  payments,
  paymentTransactions,
  productImages,
  products,
  productVariants,
  profiles,
  reviews,
  roles,
  settings,
  users,
  wishlists,
} from './src/db/schema.ts';
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  generateTransactionId,
  getGatewayCapabilities,
  initiateServerPayment,
  isBkashConfigured,
  isCardConfigured,
  type PaymentMethodKey,
} from './src/lib/payments.ts';
import {
  buildCartView,
  csvEscape,
  getOrCreateCart,
  getSettingValue,
  hydrateProducts,
  recalcProductRating,
  runSeedOnce,
  sanitizeSlug,
} from './src/server/helpers.ts';
import {
  createMediaAndPaymentsRouter,
  enrichPaymentMethod,
} from './src/server/mediaAndPayments.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Lazy one-time database seed on first API call (no eager startup probe)
app.use('/api', async (_req, _res, next) => {
  try {
    await runSeedOnce();
    next();
  } catch (err) {
    console.error('Seed initialization warning:', err);
    next();
  }
});

// Mount persistent media storage buckets and dynamic payment management APIs
app.use(createMediaAndPaymentsRouter());

const DEFAULT_SHIPPING = {
  insideDhakaCharge: 70,
  outsideDhakaCharge: 130,
  freeDeliveryThreshold: 2000,
  insideDhakaEta: '24–48 hours',
  outsideDhakaEta: '3–5 business days',
};

const DEFAULT_PAYMENTS = { cod: true, bkash: true, nagad: true, card: true };

const DEFAULT_SITE = {
  siteName: 'RAJIN BAZAR',
  taglineEn: 'Pure Organic Foods & Pantry Essentials',
  taglineBn: 'খাঁটি অর্গানিক খাবার ও নিত্যপ্রয়োজনীয় পণ্য',
  announcementEn: 'Free delivery inside Dhaka on orders over ৳2,000 · Nationwide Cash on Delivery',
  announcementBn: '৳২,০০০+ অর্ডারে ঢাকায় ফ্রি ডেলিভারি · সারাদেশে ক্যাশ অন ডেলিভারি',
  phone: '',
  whatsapp: '',
  email: 'support@rajinbazar.com.bd',
  address: 'House 24, Road 11, Banani, Dhaka-1213, Bangladesh',
  currency: 'BDT',
  currencySymbol: '৳',
  defaultLanguage: 'en',
  facebookUrl: 'https://facebook.com',
  instagramUrl: 'https://instagram.com',
  youtubeUrl: 'https://youtube.com',
  footerTextEn:
    'RAJIN BAZAR sources single-origin raw honey, wood-pressed oils, desi ghee, authentic spices, and wholesome groceries directly from verified farmers across Bangladesh.',
  footerTextBn:
    'রাজিন বাজার বাংলাদেশের বিশ্বস্ত কৃষক ও খামারিদের কাছ থেকে সরাসরি সংগৃহীত খাঁটি মধু, কাঠের ঘানির তেল, দেশি ঘি ও মশলা পৌঁছে দেয় আপনার ঘরে।',
};

const DEFAULT_HOMEPAGE = {
  showFlashSale: true,
  showFeaturedCategories: true,
  showBestSellers: true,
  showNewArrivals: true,
  showFeaturedProducts: true,
  showCombos: true,
  showDiscounted: true,
  showRecommended: true,
  showReviews: true,
  showNewsletter: true,
  flashSaleEndIso: new Date(Date.now() + 18 * 60 * 60 * 1000).toISOString(),
};

const DEFAULT_WHATSAPP_TEMPLATE = [
  'Hello, I want to order this product.',
  '',
  'Product Name: {product_name}',
  'Product Price: {product_price}',
  'Quantity: {quantity}',
  'Product Link: {product_link}',
  '',
  'Please confirm my order.',
].join('\n');

function isValidOptionalPhone(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return true;
  if (!/^\+?[\d\s\-()]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D+/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

const DEFAULT_PRODUCT_PAGE = {
  whatsappEnabled: true,
  whatsappNumber: '',
  whatsappCountryCode: '+880',
  whatsappLabel: 'Order On WhatsApp',
  whatsappBg: '#16A34A',
  whatsappIcon: 'whatsapp',
  whatsappMessageTemplate: DEFAULT_WHATSAPP_TEMPLATE,
  callEnabled: true,
  callPhoneNumber: '',
  callLabel: 'Call For Order',
  callBg: '#1E3A8A',
  callIcon: 'phone',
  showBrand: true,
  addToCartLabel: 'ADD TO CART',
  addToCartBg: '#F97316',
  buyNowLabel: 'BUY NOW',
  buyNowBg: '#14532D',
};

const productPageSettingsSchema = z.object({
  whatsappEnabled: z.boolean().default(true),
  whatsappNumber: z
    .string()
    .trim()
    .max(40)
    .default('')
    .refine(isValidOptionalPhone, 'Invalid WhatsApp phone number format (use 7–15 digits).'),
  whatsappCountryCode: z
    .string()
    .trim()
    .max(6)
    .default('+880')
    .refine((v) => !v || /^\+?\d{1,4}$/.test(v), 'Invalid country code (e.g. +880).'),
  whatsappLabel: z.string().trim().min(1).max(50).default('Order On WhatsApp'),
  whatsappBg: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'WhatsApp color must be a 6-digit hex code.').default('#16A34A'),
  whatsappIcon: z
    .enum(['whatsapp', 'message-circle', 'message-square', 'send', 'none'])
    .default('whatsapp'),
  whatsappMessageTemplate: z.string().max(1500).default(DEFAULT_WHATSAPP_TEMPLATE),
  callEnabled: z.boolean().default(true),
  callPhoneNumber: z
    .string()
    .trim()
    .max(40)
    .default('')
    .refine(isValidOptionalPhone, 'Invalid Call phone number format (use 7–15 digits).'),
  callLabel: z.string().trim().min(1).max(50).default('Call For Order'),
  callBg: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Call color must be a 6-digit hex code.').default('#1E3A8A'),
  callIcon: z
    .enum(['phone', 'phone-call', 'phone-forwarded', 'headset', 'none'])
    .default('phone'),
  showBrand: z.boolean().default(true),
  addToCartLabel: z.string().trim().min(1).max(50).default('ADD TO CART'),
  addToCartBg: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Add to Cart color must be a 6-digit hex code.').default('#F97316'),
  buyNowLabel: z.string().trim().min(1).max(50).default('BUY NOW'),
  buyNowBg: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Buy Now color must be a 6-digit hex code.').default('#14532D'),
});

function safeImageUrl(val: unknown): string {
  const s = String(val ?? '').trim();
  if (!s) return '';
  if (s.startsWith('/')) return s;
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' || u.protocol === 'http:') return s;
  } catch {
    return '';
  }
  return '';
}

function getCallbackBaseUrl(req: express.Request): string {
  const envUrl = process.env['APP_URL'];
  if (envUrl && envUrl.startsWith('http')) return envUrl.replace(/\/$/, '');
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const code = Math.floor(100000 + Math.random() * 900000);
  return `RB-${year}-${code}`;
}

// ==========================================
// 1. PUBLIC STOREFRONT ROUTES
// ==========================================

app.get('/api/bootstrap', async (_req, res) => {
  try {
    const [site, shipping, homepage, productPage, paymentMap, activeMethods, bannerRows, catRows, brandRows] =
      await Promise.all([
        getSettingValue('site', DEFAULT_SITE),
        getSettingValue('shipping', DEFAULT_SHIPPING),
        getSettingValue('homepage', DEFAULT_HOMEPAGE),
        getSettingValue('product_page', DEFAULT_PRODUCT_PAGE),
        getSettingValue('payments', DEFAULT_PAYMENTS),
        db
          .select()
          .from(paymentMethods)
          .where(eq(paymentMethods.isActive, true))
          .orderBy(asc(paymentMethods.displayOrder), asc(paymentMethods.id)),
        db
          .select()
          .from(banners)
          .where(eq(banners.isActive, true))
          .orderBy(asc(banners.sortOrder), asc(banners.id)),
        db
          .select()
          .from(categories)
          .where(eq(categories.isVisible, true))
          .orderBy(asc(categories.sortOrder), asc(categories.id)),
        db
          .select()
          .from(brands)
          .where(eq(brands.isActive, true))
          .orderBy(asc(brands.name)),
      ]);

    res.json({
      site,
      shipping,
      homepage,
      productPage,
      gateways: getGatewayCapabilities(paymentMap as Record<string, boolean>),
      paymentMethods: activeMethods.map(enrichPaymentMethod),
      banners: bannerRows,
      categories: catRows,
      brands: brandRows,
    });
  } catch (err) {
    console.error('Bootstrap error:', err);
    res.status(500).json({ error: 'Unable to load storefront configuration.' });
  }
});

app.get('/api/search/suggestions', async (req, res) => {
  try {
    const q = String(req.query.q ?? '').trim();
    if (q.length < 1) {
      res.json({ suggestions: [] });
      return;
    }
    const pattern = `%${q}%`;
    const rows = await db
      .select()
      .from(products)
      .where(
        and(
          eq(products.isAvailable, true),
          or(
            ilike(products.nameEn, pattern),
            ilike(products.nameBn, pattern),
            ilike(products.sku, pattern),
          ),
        ),
      )
      .limit(6);

    const hydrated = await hydrateProducts(rows);
    res.json({
      suggestions: hydrated.map((p) => ({
        id: p.id,
        slug: p.slug,
        nameEn: p.nameEn,
        nameBn: p.nameBn,
        regularPrice: p.regularPrice,
        discountPrice: p.discountPrice,
        imageUrl: p.images[0]?.url ?? '',
        categoryNameEn: p.categoryNameEn,
      })),
    });
  } catch (err) {
    console.error('Search suggestion error:', err);
    res.status(500).json({ error: 'Search failed.' });
  }
});

app.get('/api/products', async (req, res) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const categoryParam = String(req.query.category ?? '').trim();
    const brandParam = String(req.query.brand ?? '').trim();
    const sortParam = String(req.query.sort ?? 'newest').trim();
    const page = Math.max(1, Number(req.query.page ?? 1) || 1);
    const limit = Math.min(48, Math.max(1, Number(req.query.limit ?? 24) || 24));
    const minPrice = req.query.minPrice ? Number(req.query.minPrice) : null;
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;

    const conditions = [eq(products.isAvailable, true)];

    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(products.nameEn, pattern),
          ilike(products.nameBn, pattern),
          ilike(products.descriptionEn, pattern),
          ilike(products.sku, pattern),
        )!,
      );
    }

    if (categoryParam) {
      if (/^\d+$/.test(categoryParam)) {
        conditions.push(eq(products.categoryId, Number(categoryParam)));
      } else {
        const [cat] = await db
          .select()
          .from(categories)
          .where(eq(categories.slug, categoryParam))
          .limit(1);
        if (cat) {
          const childCats = await db
            .select()
            .from(categories)
            .where(eq(categories.parentId, cat.id));
          const ids = [cat.id, ...childCats.map((c) => c.id)];
          conditions.push(inArray(products.categoryId, ids));
        } else {
          res.json({ products: [], total: 0, page, limit });
          return;
        }
      }
    }

    if (brandParam) {
      if (/^\d+$/.test(brandParam)) {
        conditions.push(eq(products.brandId, Number(brandParam)));
      } else {
        const [br] = await db
          .select()
          .from(brands)
          .where(eq(brands.slug, brandParam))
          .limit(1);
        if (br) conditions.push(eq(products.brandId, br.id));
      }
    }

    if (req.query.featured === 'true') conditions.push(eq(products.isFeatured, true));
    if (req.query.bestseller === 'true') conditions.push(eq(products.isBestSeller, true));
    if (req.query.newarrival === 'true') conditions.push(eq(products.isNewArrival, true));
    if (req.query.flashsale === 'true') conditions.push(eq(products.isFlashSale, true));
    if (req.query.combo === 'true') conditions.push(eq(products.isCombo, true));
    if (req.query.discounted === 'true') {
      conditions.push(
        sql`${products.discountPrice} IS NOT NULL AND ${products.discountPrice} < ${products.regularPrice}`,
      );
    }

    if (minPrice !== null && Number.isFinite(minPrice)) {
      conditions.push(
        gte(sql`COALESCE(${products.discountPrice}, ${products.regularPrice})`, minPrice),
      );
    }
    if (maxPrice !== null && Number.isFinite(maxPrice)) {
      conditions.push(
        lte(sql`COALESCE(${products.discountPrice}, ${products.regularPrice})`, maxPrice),
      );
    }

    const whereClause = and(...conditions);

    let orderByClause;
    switch (sortParam) {
      case 'price_asc':
        orderByClause = asc(sql`COALESCE(${products.discountPrice}, ${products.regularPrice})`);
        break;
      case 'price_desc':
        orderByClause = desc(sql`COALESCE(${products.discountPrice}, ${products.regularPrice})`);
        break;
      case 'rating':
        orderByClause = desc(products.ratingAvg);
        break;
      case 'popular':
        orderByClause = desc(products.isBestSeller);
        break;
      default:
        orderByClause = desc(products.createdAt);
    }

    const [{ total }] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(products)
      .where(whereClause);

    const rows = await db
      .select()
      .from(products)
      .where(whereClause)
      .orderBy(orderByClause, desc(products.id))
      .limit(limit)
      .offset((page - 1) * limit);

    const hydrated = await hydrateProducts(rows);
    res.json({ products: hydrated, total, page, limit });
  } catch (err) {
    console.error('Products fetch error:', err);
    res.status(500).json({ error: 'Unable to load products.' });
  }
});

app.get('/api/products/:slugOrId', async (req, res) => {
  try {
    const key = req.params.slugOrId;
    const isId = /^\d+$/.test(key);
    const rows = await db
      .select()
      .from(products)
      .where(isId ? eq(products.id, Number(key)) : eq(products.slug, key))
      .limit(1);

    if (!rows[0]) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const [product] = await hydrateProducts(rows);
    const [reviewRows, relatedRows] = await Promise.all([
      db
        .select()
        .from(reviews)
        .where(and(eq(reviews.productId, product.id), eq(reviews.isApproved, true)))
        .orderBy(desc(reviews.createdAt)),
      db
        .select()
        .from(products)
        .where(
          and(
            eq(products.isAvailable, true),
            eq(products.categoryId, product.categoryId),
            sql`${products.id} <> ${product.id}`,
          ),
        )
        .limit(4),
    ]);

    const related = await hydrateProducts(relatedRows);
    res.json({ product, reviews: reviewRows, related });
  } catch (err) {
    console.error('Product detail error:', err);
    res.status(500).json({ error: 'Unable to load product details.' });
  }
});

app.get('/api/reviews/recent', async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: reviews.id,
        productId: reviews.productId,
        reviewerName: reviews.reviewerName,
        rating: reviews.rating,
        comment: reviews.comment,
        isVerifiedPurchase: reviews.isVerifiedPurchase,
        isApproved: reviews.isApproved,
        createdAt: reviews.createdAt,
        productName: products.nameEn,
      })
      .from(reviews)
      .innerJoin(products, eq(reviews.productId, products.id))
      .where(eq(reviews.isApproved, true))
      .orderBy(desc(reviews.createdAt))
      .limit(6);

    res.json({ reviews: rows });
  } catch (err) {
    console.error('Recent reviews error:', err);
    res.status(500).json({ error: 'Unable to load reviews.' });
  }
});

app.post('/api/newsletter', async (req, res) => {
  try {
    const parsed = z.object({ email: z.string().email() }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    await db
      .insert(newsletterSubscribers)
      .values({ email: parsed.data.email.toLowerCase() })
      .onConflictDoNothing({ target: newsletterSubscribers.email });
    res.json({ ok: true, message: 'Thank you for subscribing to RAJIN BAZAR updates.' });
  } catch (err) {
    console.error('Newsletter error:', err);
    res.status(500).json({ error: 'Could not subscribe right now.' });
  }
});

// ==========================================
// 2. PERSISTENT SHOPPING CART
// ==========================================

app.get('/api/cart', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const sessionKey = (req.headers['x-cart-session'] as string) || null;
    if (!req.appUser && !sessionKey) {
      res.json({ items: [], subtotal: 0, itemCount: 0 });
      return;
    }
    const cart = await getOrCreateCart(req.appUser?.id ?? null, sessionKey);
    const view = await buildCartView(cart.id);
    res.json(view);
  } catch (err) {
    console.error('Get cart error:', err);
    res.status(500).json({ error: 'Unable to load shopping cart.' });
  }
});

app.post('/api/cart/items', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = z
      .object({
        productId: z.number().int().positive(),
        variantId: z.number().int().positive().nullable().optional(),
        quantity: z.number().int().min(1).max(99).default(1),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid cart item payload.' });
      return;
    }
    const sessionKey = (req.headers['x-cart-session'] as string) || null;
    const cart = await getOrCreateCart(req.appUser?.id ?? null, sessionKey);
    const { productId, quantity } = parsed.data;
    const variantId = parsed.data.variantId ?? null;

    const existing = await db
      .select()
      .from(cartItems)
      .where(
        and(
          eq(cartItems.cartId, cart.id),
          eq(cartItems.productId, productId),
          variantId === null
            ? sql`${cartItems.variantId} IS NULL`
            : eq(cartItems.variantId, variantId),
        ),
      )
      .limit(1);

    if (existing[0]) {
      await db
        .update(cartItems)
        .set({ quantity: Math.min(99, existing[0].quantity + quantity) })
        .where(eq(cartItems.id, existing[0].id));
    } else {
      await db.insert(cartItems).values({ cartId: cart.id, productId, variantId, quantity });
    }

    await db.update(carts).set({ updatedAt: new Date() }).where(eq(carts.id, cart.id));
    const view = await buildCartView(cart.id);
    res.json(view);
  } catch (err) {
    console.error('Add cart item error:', err);
    res.status(500).json({ error: 'Unable to update cart.' });
  }
});

app.patch('/api/cart/items/:id', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const itemId = Number(req.params.id);
    const parsed = z.object({ quantity: z.number().int().min(0).max(99) }).safeParse(req.body);
    if (!Number.isInteger(itemId) || !parsed.success) {
      res.status(400).json({ error: 'Invalid quantity.' });
      return;
    }
    const sessionKey = (req.headers['x-cart-session'] as string) || null;
    const cart = await getOrCreateCart(req.appUser?.id ?? null, sessionKey);

    if (parsed.data.quantity === 0) {
      await db
        .delete(cartItems)
        .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)));
    } else {
      await db
        .update(cartItems)
        .set({ quantity: parsed.data.quantity })
        .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)));
    }

    const view = await buildCartView(cart.id);
    res.json(view);
  } catch (err) {
    console.error('Patch cart error:', err);
    res.status(500).json({ error: 'Unable to update cart item.' });
  }
});

app.delete('/api/cart/items/:id', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const itemId = Number(req.params.id);
    const sessionKey = (req.headers['x-cart-session'] as string) || null;
    const cart = await getOrCreateCart(req.appUser?.id ?? null, sessionKey);
    await db
      .delete(cartItems)
      .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)));
    const view = await buildCartView(cart.id);
    res.json(view);
  } catch (err) {
    console.error('Delete cart item error:', err);
    res.status(500).json({ error: 'Unable to remove cart item.' });
  }
});

app.post('/api/cart/merge', requireAuth, async (req: AuthRequest, res) => {
  try {
    const sessionKey = String(req.body?.sessionKey ?? '').trim();
    const userCart = await getOrCreateCart(req.appUser!.id, null);

    if (sessionKey) {
      const [guestCart] = await db
        .select()
        .from(carts)
        .where(eq(carts.sessionKey, sessionKey))
        .limit(1);

      if (guestCart && guestCart.id !== userCart.id) {
        const guestItems = await db
          .select()
          .from(cartItems)
          .where(eq(cartItems.cartId, guestCart.id));
        for (const gi of guestItems) {
          const existing = await db
            .select()
            .from(cartItems)
            .where(
              and(
                eq(cartItems.cartId, userCart.id),
                eq(cartItems.productId, gi.productId),
                gi.variantId === null
                  ? sql`${cartItems.variantId} IS NULL`
                  : eq(cartItems.variantId, gi.variantId),
              ),
            )
            .limit(1);
          if (existing[0]) {
            await db
              .update(cartItems)
              .set({ quantity: Math.min(99, existing[0].quantity + gi.quantity) })
              .where(eq(cartItems.id, existing[0].id));
          } else {
            await db.insert(cartItems).values({
              cartId: userCart.id,
              productId: gi.productId,
              variantId: gi.variantId,
              quantity: gi.quantity,
            });
          }
        }
        await db.delete(carts).where(eq(carts.id, guestCart.id));
      }
    }

    const view = await buildCartView(userCart.id);
    res.json(view);
  } catch (err) {
    console.error('Cart merge error:', err);
    res.status(500).json({ error: 'Unable to merge cart.' });
  }
});

// ==========================================
// 3. COUPONS, CHECKOUT, PAYMENTS & TRACKING
// ==========================================

app.post('/api/coupons/validate', async (req, res) => {
  try {
    const parsed = z
      .object({
        code: z.string().min(1).max(40),
        subtotal: z.number().min(0),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid coupon code.' });
      return;
    }

    const code = parsed.data.code.trim().toUpperCase();
    const [coupon] = await db
      .select()
      .from(coupons)
      .where(and(eq(coupons.code, code), eq(coupons.isActive, true)))
      .limit(1);

    if (!coupon) {
      res.status(404).json({ error: 'Coupon code not found or inactive.' });
      return;
    }
    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
      res.status(400).json({ error: 'This coupon has expired.' });
      return;
    }
    if (coupon.maxUsage !== null && coupon.usedCount >= coupon.maxUsage) {
      res.status(400).json({ error: 'This coupon has reached its usage limit.' });
      return;
    }
    if (parsed.data.subtotal < coupon.minOrderAmount) {
      res.status(400).json({
        error: `Minimum order amount for ${code} is ৳${coupon.minOrderAmount}.`,
      });
      return;
    }

    const discountAmount =
      coupon.discountType === 'percent'
        ? Math.round((parsed.data.subtotal * coupon.discountValue) / 100)
        : Math.min(parsed.data.subtotal, coupon.discountValue);

    res.json({
      valid: true,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      discountAmount,
    });
  } catch (err) {
    console.error('Coupon validate error:', err);
    res.status(500).json({ error: 'Could not validate coupon.' });
  }
});

app.post('/api/orders', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      customerName: z.string().min(2).max(120),
      phone: z.string().min(8).max(20),
      email: z.string().email().or(z.literal('')).optional(),
      district: z.string().min(2).max(60),
      area: z.string().min(2).max(80),
      fullAddress: z.string().min(5).max(300),
      deliveryZone: z.enum(['inside_dhaka', 'outside_dhaka']),
      paymentMethodId: z.number().int().positive().optional(),
      paymentMethod: z.string().max(60).optional(),
      manualTransactionId: z.string().max(120).optional().default(''),
      senderNumber: z.string().max(40).optional().default(''),
      paymentProofUrl: z.string().max(400).optional().default(''),
      couponCode: z.string().max(40).optional(),
      orderNotes: z.string().max(500).optional(),
      items: z
        .array(
          z.object({
            productId: z.number().int().positive(),
            variantId: z.number().int().positive().nullable().optional(),
            quantity: z.number().int().min(1).max(99),
          }),
        )
        .min(1),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Please check your checkout details and try again.',
        details: parsed.error.flatten(),
      });
      return;
    }

    const data = parsed.data;

    // Resolve active dynamic payment method from database
    let chosenMethod: typeof paymentMethods.$inferSelect | undefined;
    if (data.paymentMethodId) {
      const [pm] = await db
        .select()
        .from(paymentMethods)
        .where(eq(paymentMethods.id, data.paymentMethodId))
        .limit(1);
      chosenMethod = pm;
    } else if (data.paymentMethod) {
      const key = data.paymentMethod.trim().toLowerCase();
      const allActive = await db
        .select()
        .from(paymentMethods)
        .where(eq(paymentMethods.isActive, true))
        .orderBy(asc(paymentMethods.displayOrder), asc(paymentMethods.id));
      chosenMethod = allActive.find(
        (m) => m.slug.toLowerCase() === key || m.provider.toLowerCase() === key,
      );
    }

    if (!chosenMethod || !chosenMethod.isActive) {
      res.status(400).json({
        error: 'Selected payment method is unavailable or disabled. Please choose another method.',
      });
      return;
    }

    const manualTxId = data.manualTransactionId.trim();
    const senderNum = data.senderNumber.trim();
    const proofUrl = safeImageUrl(data.paymentProofUrl);

    if (chosenMethod.processingType === 'manual') {
      if (chosenMethod.requiresTransactionId && manualTxId.length < 3) {
        res.status(400).json({
          error: `Please enter your ${chosenMethod.name} Transaction ID.`,
        });
        return;
      }
      if (chosenMethod.requiresSenderNumber && senderNum.length < 6) {
        res.status(400).json({
          error: `Please enter the sender mobile/account number for ${chosenMethod.name}.`,
        });
        return;
      }
      if (chosenMethod.requiresPaymentProof && !proofUrl) {
        res.status(400).json({
          error: `Please upload a payment proof image for ${chosenMethod.name}.`,
        });
        return;
      }
    }

    const shippingCfg = await getSettingValue('shipping', DEFAULT_SHIPPING);

    // Server-authoritative product lookup & pricing
    const productIds = Array.from(new Set(data.items.map((i) => i.productId)));
    const prodRows = await db
      .select()
      .from(products)
      .where(inArray(products.id, productIds));
    const hydrated = await hydrateProducts(prodRows);
    const prodMap = new Map(hydrated.map((p) => [p.id, p]));

    let subtotal = 0;
    const preparedItems: Array<{
      productId: number;
      variantId: number | null;
      productName: string;
      variantLabel: string;
      sku: string;
      unitPrice: number;
      quantity: number;
      lineTotal: number;
      imageUrl: string;
    }> = [];

    for (const item of data.items) {
      const prod = prodMap.get(item.productId);
      if (!prod || !prod.isAvailable) {
        res.status(400).json({ error: 'One or more products are no longer available.' });
        return;
      }
      const variant = item.variantId
        ? prod.variants.find((v) => v.id === item.variantId)
        : undefined;
      const stock = variant ? variant.stockQty : prod.stockQty;
      if (stock < item.quantity) {
        res.status(400).json({
          error: `Insufficient stock for ${prod.nameEn} (${stock} left).`,
        });
        return;
      }
      const regularPrice = variant ? variant.price : prod.regularPrice;
      const disc = variant ? variant.discountPrice : prod.discountPrice;
      const unitPrice = disc && disc > 0 && disc < regularPrice ? disc : regularPrice;
      const lineTotal = unitPrice * item.quantity;
      subtotal += lineTotal;
      preparedItems.push({
        productId: prod.id,
        variantId: variant?.id ?? null,
        productName: prod.nameEn,
        variantLabel: variant?.label || prod.weight || '',
        sku: variant?.sku || prod.sku,
        unitPrice,
        quantity: item.quantity,
        lineTotal,
        imageUrl: variant?.imageUrl || prod.images[0]?.url || '',
      });
    }

    // Server-side coupon validation
    let discountAmount = 0;
    let appliedCouponCode = '';
    if (data.couponCode && data.couponCode.trim()) {
      const code = data.couponCode.trim().toUpperCase();
      const [coupon] = await db
        .select()
        .from(coupons)
        .where(and(eq(coupons.code, code), eq(coupons.isActive, true)))
        .limit(1);
      if (
        coupon &&
        (!coupon.expiresAt || new Date(coupon.expiresAt).getTime() >= Date.now()) &&
        (coupon.maxUsage === null || coupon.usedCount < coupon.maxUsage) &&
        subtotal >= coupon.minOrderAmount
      ) {
        discountAmount =
          coupon.discountType === 'percent'
            ? Math.round((subtotal * coupon.discountValue) / 100)
            : Math.min(subtotal, coupon.discountValue);
        appliedCouponCode = coupon.code;
      }
    }

    const freeThreshold = Number(shippingCfg.freeDeliveryThreshold ?? 2000);
    const baseDelivery =
      data.deliveryZone === 'inside_dhaka'
        ? Number(shippingCfg.insideDhakaCharge ?? 70)
        : Number(shippingCfg.outsideDhakaCharge ?? 130);
    const deliveryCharge =
      data.deliveryZone === 'inside_dhaka' && subtotal >= freeThreshold ? 0 : baseDelivery;

    const totalAmount = Math.max(0, subtotal - discountAmount + deliveryCharge);
    const orderNumber = generateOrderNumber();
    const methodKey = chosenMethod.provider || chosenMethod.slug;
    const generatedTxId = generateTransactionId(methodKey);

    let finalPaymentStatus: 'Pending' | 'Pending Verification' | 'Failed' = 'Pending';
    let finalTxId = generatedTxId;
    let paymentMode: string = chosenMethod.processingType;
    let gatewayPaymentId = '';
    let redirectUrl: string | undefined;
    let paymentMessage = '';
    let rawResponse: Record<string, unknown> = {};

    if (chosenMethod.processingType === 'manual') {
      // Never auto-mark manual payments as Paid without admin verification
      finalPaymentStatus = 'Pending Verification';
      finalTxId = manualTxId || generatedTxId;
      paymentMode = 'manual';
      paymentMessage = `Your ${chosenMethod.name} payment details have been submitted and are Pending Verification by our team.`;
      rawResponse = {
        manualSubmission: true,
        senderNumber: senderNum,
        paymentProofUrl: proofUrl,
        submittedTransactionId: manualTxId,
      };
    } else if (chosenMethod.processingType === 'cod' || chosenMethod.provider === 'cod') {
      finalPaymentStatus = 'Pending';
      paymentMode = 'cod';
      paymentMessage = 'Order placed with Cash on Delivery.';
      rawResponse = { method: 'cod' };
    } else {
      // Automatic server-side gateway check
      const supportedGateway = ['bkash', 'nagad', 'card'].includes(chosenMethod.provider)
        ? (chosenMethod.provider as PaymentMethodKey)
        : null;

      if (supportedGateway) {
        const gwResult = await initiateServerPayment({
          method: supportedGateway,
          amount: totalAmount,
          orderNumber,
          transactionId: generatedTxId,
          customerName: data.customerName,
          phone: data.phone,
          email: data.email ?? '',
          address: data.fullAddress,
          district: data.district,
          callbackBaseUrl: getCallbackBaseUrl(req),
        });
        finalPaymentStatus = gwResult.status === 'Failed' ? 'Failed' : 'Pending';
        paymentMode = gwResult.mode;
        gatewayPaymentId = gwResult.gatewayPaymentId;
        redirectUrl = gwResult.redirectUrl ?? undefined;
        paymentMessage = gwResult.message;
        rawResponse = gwResult.raw;
      } else {
        finalPaymentStatus = 'Pending';
        paymentMode = 'demo_unconfigured';
        paymentMessage =
          'Automatic gateway credentials are not configured on the server for this provider. Your order is saved as Pending.';
        rawResponse = { mode: 'demo_unconfigured', provider: chosenMethod.provider };
      }
    }

    // Insert order, items, payment, paymentTransaction, and decrement stock atomically
    const createdOrder = await db.transaction(async (tx) => {
      const [orderRow] = await tx
        .insert(orders)
        .values({
          orderNumber,
          userId: req.appUser?.id ?? null,
          customerName: data.customerName,
          phone: data.phone,
          email: data.email ?? '',
          district: data.district,
          area: data.area,
          fullAddress: data.fullAddress,
          deliveryZone: data.deliveryZone,
          deliveryCharge,
          subtotal,
          discountAmount,
          couponCode: appliedCouponCode,
          totalAmount,
          paymentMethod: chosenMethod!.slug,
          paymentMethodId: chosenMethod!.id,
          paymentMethodName: chosenMethod!.name,
          paymentStatus: finalPaymentStatus,
          orderStatus: 'Pending',
          orderNotes: data.orderNotes ?? '',
        })
        .returning();

      await tx.insert(orderItems).values(
        preparedItems.map((pi) => ({
          orderId: orderRow.id,
          ...pi,
        })),
      );

      await tx.insert(payments).values({
        orderId: orderRow.id,
        method: chosenMethod!.slug,
        transactionId: finalTxId,
        gatewayPaymentId,
        amount: totalAmount,
        currency: 'BDT',
        status: finalPaymentStatus,
        mode: paymentMode,
        rawResponse,
      });

      await tx.insert(paymentTransactions).values({
        orderId: orderRow.id,
        paymentMethodId: chosenMethod!.id,
        paymentMethodName: chosenMethod!.name,
        transactionId: finalTxId,
        senderNumber: senderNum,
        amount: totalAmount,
        paymentProofUrl: proofUrl,
        paymentStatus: finalPaymentStatus,
        adminNotes: '',
      });

      for (const pi of preparedItems) {
        await tx
          .update(products)
          .set({
            stockQty: sql`GREATEST(0, ${products.stockQty} - ${pi.quantity})`,
            updatedAt: new Date(),
          })
          .where(eq(products.id, pi.productId));
        if (pi.variantId) {
          await tx
            .update(productVariants)
            .set({
              stockQty: sql`GREATEST(0, ${productVariants.stockQty} - ${pi.quantity})`,
            })
            .where(eq(productVariants.id, pi.variantId));
        }
      }

      if (appliedCouponCode) {
        await tx
          .update(coupons)
          .set({ usedCount: sql`${coupons.usedCount} + 1` })
          .where(eq(coupons.code, appliedCouponCode));
      }

      if (req.appUser) {
        await tx.insert(notifications).values({
          userId: req.appUser.id,
          title: `Order ${orderNumber} placed`,
          message:
            finalPaymentStatus === 'Pending Verification'
              ? `Your order of ৳${totalAmount} via ${chosenMethod!.name} is awaiting payment verification.`
              : `Your order of ৳${totalAmount} has been received and is pending confirmation.`,
        });
      }

      return orderRow;
    });

    // Clear user/session cart after successful order
    const sessionKey = (req.headers['x-cart-session'] as string) || null;
    if (req.appUser || sessionKey) {
      const cart = await getOrCreateCart(req.appUser?.id ?? null, sessionKey);
      await db.delete(cartItems).where(eq(cartItems.cartId, cart.id));
    }

    res.status(201).json({
      order: {
        ...createdOrder,
        items: preparedItems,
        payment: {
          transactionId: finalTxId,
          mode: paymentMode,
          status: finalPaymentStatus,
          method: chosenMethod.slug,
          senderNumber: senderNum,
          paymentProofUrl: proofUrl,
        },
      },
      payment: {
        transactionId: finalTxId,
        mode: paymentMode,
        status: finalPaymentStatus,
        redirectUrl,
        message: paymentMessage,
      },
    });
  } catch (err) {
    console.error('Order creation error:', err);
    res.status(500).json({ error: 'Could not place order. Please try again.' });
  }
});

// Server-side payment callbacks (never blindly mark Paid without server verification)
app.get('/api/payments/callback/bkash', async (req, res) => {
  try {
    const txId = String(req.query.tx ?? '');
    const paymentID = String(req.query.paymentID ?? '');
    const status = String(req.query.status ?? '');

    if (!txId) {
      res.redirect('/?payment=error');
      return;
    }

    const [payRow] = await db
      .select()
      .from(payments)
      .where(eq(payments.transactionId, txId))
      .limit(1);
    if (!payRow) {
      res.redirect('/?payment=not_found');
      return;
    }

    if (status === 'success' && isBkashConfigured() && paymentID) {
      const baseUrl =
        process.env['BKASH_BASE_URL'] || 'https://tokenized.sandbox.bka.sh/v1.2.0-beta';
      const tokenRes = await fetch(`${baseUrl}/tokenized/checkout/token/grant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          username: process.env['BKASH_USERNAME']!,
          password: process.env['BKASH_PASSWORD']!,
        },
        body: JSON.stringify({
          app_key: process.env['BKASH_APP_KEY']!,
          app_secret: process.env['BKASH_APP_SECRET']!,
        }),
      });
      const tokenJson = (await tokenRes.json()) as Record<string, unknown>;
      const idToken = String(tokenJson.id_token ?? '');

      const execRes = await fetch(`${baseUrl}/tokenized/checkout/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: idToken,
          'X-APP-Key': process.env['BKASH_APP_KEY']!,
        },
        body: JSON.stringify({ paymentID }),
      });
      const execJson = (await execRes.json()) as Record<string, unknown>;
      const verified =
        execJson.transactionStatus === 'Completed' &&
        Number(execJson.amount ?? 0) === payRow.amount;

      await db
        .update(payments)
        .set({
          status: verified ? 'Paid' : 'Failed',
          gatewayPaymentId: paymentID,
          rawResponse: execJson,
          verifiedAt: verified ? new Date() : null,
        })
        .where(eq(payments.id, payRow.id));

      await db
        .update(orders)
        .set({
          paymentStatus: verified ? 'Paid' : 'Failed',
          orderStatus: verified ? 'Confirmed' : 'Pending',
          updatedAt: new Date(),
        })
        .where(eq(orders.id, payRow.orderId));

      res.redirect(`/?payment=${verified ? 'verified' : 'failed'}&tx=${encodeURIComponent(txId)}`);
      return;
    }

    await db
      .update(payments)
      .set({ status: 'Failed', rawResponse: { callbackStatus: status } })
      .where(eq(payments.id, payRow.id));
    await db
      .update(orders)
      .set({ paymentStatus: 'Failed', updatedAt: new Date() })
      .where(eq(orders.id, payRow.orderId));
    res.redirect(`/?payment=failed&tx=${encodeURIComponent(txId)}`);
  } catch (err) {
    console.error('bKash callback error:', err);
    res.redirect('/?payment=error');
  }
});

app.all('/api/payments/callback/card', async (req, res) => {
  try {
    const txId = String(req.query.tx ?? req.body?.tran_id ?? '');
    const valId = String(req.body?.val_id ?? '');
    const statusParam = String(req.query.status ?? req.body?.status ?? '');

    if (!txId) {
      res.redirect('/?payment=error');
      return;
    }
    const [payRow] = await db
      .select()
      .from(payments)
      .where(eq(payments.transactionId, txId))
      .limit(1);
    if (!payRow) {
      res.redirect('/?payment=not_found');
      return;
    }

    if (valId && isCardConfigured()) {
      const isLive = process.env['SSLCOMMERZ_IS_LIVE'] === 'true';
      const validateUrl = isLive
        ? `https://securepay.sslcommerz.com/validator/api/validationserverAPI.php?val_id=${encodeURIComponent(valId)}&store_id=${encodeURIComponent(process.env['SSLCOMMERZ_STORE_ID']!)}&store_passwd=${encodeURIComponent(process.env['SSLCOMMERZ_STORE_PASSWORD']!)}&format=json`
        : `https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php?val_id=${encodeURIComponent(valId)}&store_id=${encodeURIComponent(process.env['SSLCOMMERZ_STORE_ID']!)}&store_passwd=${encodeURIComponent(process.env['SSLCOMMERZ_STORE_PASSWORD']!)}&format=json`;
      const vRes = await fetch(validateUrl);
      const vJson = (await vRes.json()) as Record<string, unknown>;
      const verified =
        (vJson.status === 'VALID' || vJson.status === 'VALIDATED') &&
        Math.round(Number(vJson.amount ?? 0)) === payRow.amount;

      await db
        .update(payments)
        .set({
          status: verified ? 'Paid' : 'Failed',
          gatewayPaymentId: valId,
          rawResponse: vJson,
          verifiedAt: verified ? new Date() : null,
        })
        .where(eq(payments.id, payRow.id));
      await db
        .update(orders)
        .set({
          paymentStatus: verified ? 'Paid' : 'Failed',
          orderStatus: verified ? 'Confirmed' : 'Pending',
          updatedAt: new Date(),
        })
        .where(eq(orders.id, payRow.orderId));
      res.redirect(`/?payment=${verified ? 'verified' : 'failed'}&tx=${encodeURIComponent(txId)}`);
      return;
    }

    const failed = statusParam === 'fail' || statusParam === 'cancel';
    if (failed) {
      await db
        .update(payments)
        .set({ status: 'Failed' })
        .where(eq(payments.id, payRow.id));
      await db
        .update(orders)
        .set({ paymentStatus: 'Failed', updatedAt: new Date() })
        .where(eq(orders.id, payRow.orderId));
    }
    res.redirect(`/?payment=${failed ? 'failed' : 'pending'}&tx=${encodeURIComponent(txId)}`);
  } catch (err) {
    console.error('Card callback error:', err);
    res.redirect('/?payment=error');
  }
});

app.get('/api/orders/track', async (req, res) => {
  try {
    const orderNumber = String(req.query.orderNumber ?? '').trim().toUpperCase();
    const phone = String(req.query.phone ?? '').trim().replace(/\s+/g, '');
    if (!orderNumber || !phone) {
      res.status(400).json({ error: 'Please provide both Order ID and mobile number.' });
      return;
    }

    const [orderRow] = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);

    if (!orderRow || orderRow.phone.replace(/\s+/g, '').slice(-8) !== phone.slice(-8)) {
      res.status(404).json({ error: 'No matching order found for this Order ID and mobile number.' });
      return;
    }

    const [items, payRows, txRows] = await Promise.all([
      db.select().from(orderItems).where(eq(orderItems.orderId, orderRow.id)),
      db.select().from(payments).where(eq(payments.orderId, orderRow.id)).limit(1),
      db
        .select()
        .from(paymentTransactions)
        .where(eq(paymentTransactions.orderId, orderRow.id))
        .orderBy(desc(paymentTransactions.createdAt))
        .limit(1),
    ]);

    res.json({
      order: {
        ...orderRow,
        items,
        payment:
          payRows[0] || txRows[0]
            ? {
                transactionId: txRows[0]?.transactionId || payRows[0]?.transactionId || '',
                mode: payRows[0]?.mode || 'manual',
                status: payRows[0]?.status || txRows[0]?.paymentStatus || orderRow.paymentStatus,
                method: payRows[0]?.method || orderRow.paymentMethod,
                senderNumber: txRows[0]?.senderNumber || '',
                paymentProofUrl: txRows[0]?.paymentProofUrl || '',
              }
            : null,
      },
    });
  } catch (err) {
    console.error('Order track error:', err);
    res.status(500).json({ error: 'Unable to track order.' });
  }
});

// ==========================================
// 4. CUSTOMER ACCOUNT ROUTES (AUTHENTICATED)
// ==========================================

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const [prof] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, req.appUser!.id))
      .limit(1);
    const [{ unreadCount }] = await db
      .select({ unreadCount: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.userId, req.appUser!.id), eq(notifications.isRead, false)));

    res.json({
      user: {
        ...req.appUser!,
        avatarUrl: prof?.avatarUrl ?? '',
        preferredLang: prof?.preferredLang ?? 'en',
      },
      unreadNotifications: unreadCount,
    });
  } catch (err) {
    console.error('Auth me error:', err);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

app.patch('/api/account/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = z
      .object({
        fullName: z.string().min(2).max(100),
        phone: z.string().max(25).optional(),
        preferredLang: z.enum(['en', 'bn']).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile details.' });
      return;
    }

    await db
      .update(profiles)
      .set({
        fullName: parsed.data.fullName,
        phone: parsed.data.phone ?? '',
        preferredLang: parsed.data.preferredLang ?? 'en',
        updatedAt: new Date(),
      })
      .where(eq(profiles.userId, req.appUser!.id));

    res.json({ ok: true });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

app.get('/api/account/addresses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(addresses)
      .where(eq(addresses.userId, req.appUser!.id))
      .orderBy(desc(addresses.isDefault), desc(addresses.id));
    res.json({ addresses: rows });
  } catch (err) {
    console.error('Addresses get error:', err);
    res.status(500).json({ error: 'Failed to load addresses.' });
  }
});

app.post('/api/account/addresses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = z
      .object({
        label: z.string().min(1).max(40).default('Home'),
        fullName: z.string().min(2).max(120),
        phone: z.string().min(8).max(20),
        district: z.string().min(2).max(60),
        area: z.string().min(2).max(80),
        fullAddress: z.string().min(5).max(300),
        isDefault: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required address fields.' });
      return;
    }

    if (parsed.data.isDefault) {
      await db
        .update(addresses)
        .set({ isDefault: false })
        .where(eq(addresses.userId, req.appUser!.id));
    }

    const [created] = await db
      .insert(addresses)
      .values({ userId: req.appUser!.id, ...parsed.data, isDefault: Boolean(parsed.data.isDefault) })
      .returning();
    res.status(201).json({ address: created });
  } catch (err) {
    console.error('Address create error:', err);
    res.status(500).json({ error: 'Failed to save address.' });
  }
});

app.delete('/api/account/addresses/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db
      .delete(addresses)
      .where(and(eq(addresses.id, id), eq(addresses.userId, req.appUser!.id)));
    res.json({ ok: true });
  } catch (err) {
    console.error('Address delete error:', err);
    res.status(500).json({ error: 'Failed to delete address.' });
  }
});

app.get('/api/account/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    const orderRows = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, req.appUser!.id))
      .orderBy(desc(orders.createdAt));

    if (!orderRows.length) {
      res.json({ orders: [] });
      return;
    }

    const orderIds = orderRows.map((o) => o.id);
    const [itemsRows, payRows, txRows] = await Promise.all([
      db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
      db.select().from(payments).where(inArray(payments.orderId, orderIds)),
      db.select().from(paymentTransactions).where(inArray(paymentTransactions.orderId, orderIds)),
    ]);
    const itemsMap = new Map<number, typeof itemsRows>();
    for (const i of itemsRows) {
      const list = itemsMap.get(i.orderId) ?? [];
      list.push(i);
      itemsMap.set(i.orderId, list);
    }
    const payMap = new Map(payRows.map((p) => [p.orderId, p]));
    const txMap = new Map(txRows.map((t) => [t.orderId, t]));

    res.json({
      orders: orderRows.map((o) => {
        const pay = payMap.get(o.id);
        const tx = txMap.get(o.id);
        return {
          ...o,
          items: itemsMap.get(o.id) ?? [],
          payment:
            pay || tx
              ? {
                  transactionId: tx?.transactionId || pay?.transactionId || '',
                  mode: pay?.mode || 'manual',
                  status: pay?.status || tx?.paymentStatus || o.paymentStatus,
                  method: pay?.method || o.paymentMethod,
                  senderNumber: tx?.senderNumber || '',
                  paymentProofUrl: tx?.paymentProofUrl || '',
                }
              : null,
        };
      }),
    });
  } catch (err) {
    console.error('Account orders error:', err);
    res.status(500).json({ error: 'Failed to load orders.' });
  }
});

app.post('/api/account/orders/:id/cancel', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [orderRow] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, id), eq(orders.userId, req.appUser!.id)))
      .limit(1);

    if (!orderRow) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (!['Pending', 'Confirmed'].includes(orderRow.orderStatus)) {
      res.status(400).json({ error: 'Only Pending or Confirmed orders can be cancelled.' });
      return;
    }

    await db
      .update(orders)
      .set({ orderStatus: 'Cancelled', updatedAt: new Date() })
      .where(eq(orders.id, id));

    // Restore stock
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, id));
    for (const item of items) {
      if (item.productId) {
        await db
          .update(products)
          .set({ stockQty: sql`${products.stockQty} + ${item.quantity}` })
          .where(eq(products.id, item.productId));
      }
    }

    res.json({ ok: true });
  } catch (err) {
    console.error('Cancel order error:', err);
    res.status(500).json({ error: 'Could not cancel order.' });
  }
});

app.get('/api/account/wishlist', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(wishlists)
      .where(eq(wishlists.userId, req.appUser!.id))
      .orderBy(desc(wishlists.createdAt));
    if (!rows.length) {
      res.json({ productIds: [], products: [] });
      return;
    }
    const ids = rows.map((r) => r.productId);
    const prodRows = await db.select().from(products).where(inArray(products.id, ids));
    const hydrated = await hydrateProducts(prodRows);
    res.json({ productIds: ids, products: hydrated });
  } catch (err) {
    console.error('Wishlist get error:', err);
    res.status(500).json({ error: 'Failed to load wishlist.' });
  }
});

app.post('/api/account/wishlist/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const productId = Number(req.body?.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const existing = await db
      .select()
      .from(wishlists)
      .where(and(eq(wishlists.userId, req.appUser!.id), eq(wishlists.productId, productId)))
      .limit(1);

    if (existing[0]) {
      await db.delete(wishlists).where(eq(wishlists.id, existing[0].id));
      res.json({ saved: false });
    } else {
      await db
        .insert(wishlists)
        .values({ userId: req.appUser!.id, productId })
        .onConflictDoNothing();
      res.json({ saved: true });
    }
  } catch (err) {
    console.error('Wishlist toggle error:', err);
    res.status(500).json({ error: 'Could not update wishlist.' });
  }
});

app.post('/api/products/:id/reviews', requireAuth, async (req: AuthRequest, res) => {
  try {
    const productId = Number(req.params.id);
    const parsed = z
      .object({
        rating: z.number().int().min(1).max(5),
        comment: z.string().min(4).max(1000),
      })
      .safeParse(req.body);
    if (!Number.isInteger(productId) || !parsed.success) {
      res.status(400).json({ error: 'Please select a rating and write a review.' });
      return;
    }

    const [bought] = await db
      .select({ id: orders.id })
      .from(orders)
      .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
      .where(
        and(eq(orders.userId, req.appUser!.id), eq(orderItems.productId, productId)),
      )
      .limit(1);

    const [created] = await db
      .insert(reviews)
      .values({
        productId,
        userId: req.appUser!.id,
        reviewerName: req.appUser!.fullName || req.appUser!.email.split('@')[0],
        rating: parsed.data.rating,
        comment: parsed.data.comment,
        isVerifiedPurchase: Boolean(bought),
        isApproved: true,
      })
      .returning();

    await recalcProductRating(productId);
    res.status(201).json({ review: created });
  } catch (err) {
    console.error('Review submit error:', err);
    res.status(500).json({ error: 'Failed to submit review.' });
  }
});

app.get('/api/account/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.appUser!.id))
      .orderBy(desc(notifications.createdAt))
      .limit(20);
    res.json({ notifications: rows });
  } catch (err) {
    console.error('Notifications error:', err);
    res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

app.post('/api/account/notifications/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, req.appUser!.id));
    res.json({ ok: true });
  } catch (err) {
    console.error('Notifications read error:', err);
    res.status(500).json({ error: 'Failed to mark notifications as read.' });
  }
});

// ==========================================
// 5. ADMIN DASHBOARD ROUTES (RBAC PROTECTED)
// ==========================================

app.get('/api/admin/dashboard', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const [
      salesAgg,
      orderCounts,
      prodCount,
      custCount,
      lowStockRows,
      recentOrders,
      dailyRevenue,
      statusBreakdown,
    ] = await Promise.all([
      db
        .select({
          totalSales: sql<number>`COALESCE(SUM(CASE WHEN order_status <> 'Cancelled' THEN total_amount ELSE 0 END), 0)::int`,
        })
        .from(orders),
      db
        .select({
          total: sql<number>`COUNT(*)::int`,
          pending: sql<number>`COUNT(*) FILTER (WHERE order_status = 'Pending')::int`,
          completed: sql<number>`COUNT(*) FILTER (WHERE order_status = 'Delivered')::int`,
        })
        .from(orders),
      db.select({ count: sql<number>`COUNT(*)::int` }).from(products),
      db.select({ count: sql<number>`COUNT(*)::int` }).from(users),
      db
        .select({
          id: products.id,
          nameEn: products.nameEn,
          sku: products.sku,
          stockQty: products.stockQty,
          regularPrice: products.regularPrice,
        })
        .from(products)
        .where(lte(products.stockQty, 12))
        .orderBy(asc(products.stockQty))
        .limit(10),
      db.select().from(orders).orderBy(desc(orders.createdAt)).limit(8),
      db
        .select({
          date: sql<string>`TO_CHAR(created_at, 'YYYY-MM-DD')`,
          revenue: sql<number>`COALESCE(SUM(CASE WHEN order_status <> 'Cancelled' THEN total_amount ELSE 0 END), 0)::int`,
          orders: sql<number>`COUNT(*)::int`,
        })
        .from(orders)
        .groupBy(sql`TO_CHAR(created_at, 'YYYY-MM-DD')`)
        .orderBy(sql`TO_CHAR(created_at, 'YYYY-MM-DD') ASC`)
        .limit(30),
      db
        .select({
          status: orders.orderStatus,
          count: sql<number>`COUNT(*)::int`,
        })
        .from(orders)
        .groupBy(orders.orderStatus),
    ]);

    res.json({
      stats: {
        totalSales: salesAgg[0]?.totalSales ?? 0,
        totalOrders: orderCounts[0]?.total ?? 0,
        pendingOrders: orderCounts[0]?.pending ?? 0,
        completedOrders: orderCounts[0]?.completed ?? 0,
        totalProducts: prodCount[0]?.count ?? 0,
        totalCustomers: custCount[0]?.count ?? 0,
        lowStockCount: lowStockRows.length,
      },
      lowStockProducts: lowStockRows,
      recentOrders,
      revenueSeries: dailyRevenue,
      statusBreakdown,
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    res.status(500).json({ error: 'Failed to load dashboard metrics.' });
  }
});

// Admin Products
app.get('/api/admin/products', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const rows = await db.select().from(products).orderBy(desc(products.id));
    const hydrated = await hydrateProducts(rows);
    res.json({ products: hydrated });
  } catch (err) {
    console.error('Admin products list error:', err);
    res.status(500).json({ error: 'Failed to load products.' });
  }
});

const productBodySchema = z.object({
  nameEn: z.string().min(2).max(160),
  nameBn: z.string().max(160).optional().default(''),
  slug: z.string().max(180).optional(),
  sku: z.string().min(2).max(60),
  descriptionEn: z.string().max(4000).optional().default(''),
  descriptionBn: z.string().max(4000).optional().default(''),
  regularPrice: z.number().int().min(1),
  discountPrice: z.number().int().min(0).nullable().optional(),
  stockQty: z.number().int().min(0).default(0),
  weight: z.string().max(60).optional().default(''),
  categoryId: z.number().int().positive(),
  brandId: z.number().int().positive().nullable().optional(),
  isAvailable: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
  isBestSeller: z.boolean().optional().default(false),
  isNewArrival: z.boolean().optional().default(false),
  isFlashSale: z.boolean().optional().default(false),
  isCombo: z.boolean().optional().default(false),
  seoTitle: z.string().max(160).optional().default(''),
  seoDescription: z.string().max(320).optional().default(''),
  imageUrls: z.array(z.string()).optional(),
  images: z
    .array(
      z.object({
        url: z.string(),
        altText: z.string().max(200).optional().default(''),
        isThumbnail: z.boolean().optional().default(false),
        isFeatured: z.boolean().optional().default(false),
        sortOrder: z.number().int().optional(),
      }),
    )
    .optional(),
  specifications: z.array(z.object({ key: z.string(), value: z.string() })).optional(),
  variants: z
    .array(
      z.object({
        label: z.string(),
        size: z.string().optional().default(''),
        color: z.string().optional().default(''),
        weight: z.string().optional().default(''),
        sku: z.string().optional().default(''),
        price: z.number().int().min(1),
        discountPrice: z.number().int().min(0).nullable().optional(),
        stockQty: z.number().int().min(0).default(0),
        imageUrl: z.string().optional().default(''),
      }),
    )
    .optional(),
});

function normalizeIncomingImages(
  images: Array<{ url: string; altText?: string; isThumbnail?: boolean; isFeatured?: boolean; sortOrder?: number }> | undefined,
  imageUrls: string[] | undefined,
  fallbackAlt: string,
) {
  const raw = images
    ? images
    : imageUrls
      ? imageUrls.map((url, idx) => ({
          url,
          altText: fallbackAlt,
          isThumbnail: idx === 0,
          isFeatured: idx === 0,
          sortOrder: idx,
        }))
      : null;

  if (!raw) return null;

  const valid = raw
    .map((img, idx) => ({
      url: safeImageUrl(img.url),
      altText: (img.altText || fallbackAlt).slice(0, 200),
      isThumbnail: Boolean(img.isThumbnail),
      isFeatured: Boolean(img.isFeatured),
      sortOrder: typeof img.sortOrder === 'number' ? img.sortOrder : idx,
    }))
    .filter((img) => Boolean(img.url));

  if (valid.length > 0 && !valid.some((img) => img.isThumbnail)) {
    valid[0].isThumbnail = true;
  }
  return valid;
}

app.post('/api/admin/products', requireAuth, requireAdmin, async (req, res) => {
  try {
    const parsed = productBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid product data.', details: parsed.error.flatten() });
      return;
    }
    const { imageUrls, images, variants, slug, discountPrice, ...rest } = parsed.data;
    const finalSlug = sanitizeSlug(slug || rest.nameEn, 'product');
    const cleanDiscount = discountPrice && discountPrice > 0 ? discountPrice : null;

    const [created] = await db
      .insert(products)
      .values({ ...rest, slug: finalSlug, discountPrice: cleanDiscount })
      .returning();

    const normalizedImgs = normalizeIncomingImages(images, imageUrls, created.nameEn);
    if (normalizedImgs && normalizedImgs.length) {
      await db.insert(productImages).values(
        normalizedImgs.map((img, idx) => ({
          productId: created.id,
          url: img.url,
          altText: img.altText,
          isThumbnail: img.isThumbnail,
          isFeatured: img.isFeatured,
          sortOrder: idx,
        })),
      );
    }

    if (variants && variants.length) {
      await db.insert(productVariants).values(
        variants.map((v) => ({
          productId: created.id,
          label: v.label,
          size: v.size ?? '',
          color: v.color ?? '',
          weight: v.weight ?? '',
          sku: v.sku || `${created.sku}-${sanitizeSlug(v.label)}`,
          price: v.price,
          discountPrice: v.discountPrice && v.discountPrice > 0 ? v.discountPrice : null,
          stockQty: v.stockQty,
          imageUrl: safeImageUrl(v.imageUrl),
        })),
      );
    }

    const [hydrated] = await hydrateProducts([created]);
    res.status(201).json({ product: hydrated });
  } catch (err) {
    console.error('Admin create product error:', err);
    res.status(500).json({ error: 'Failed to create product. Ensure SKU and slug are unique.' });
  }
});

app.patch('/api/admin/products/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = productBodySchema.partial().safeParse(req.body);
    if (!Number.isInteger(id) || !parsed.success) {
      res.status(400).json({ error: 'Invalid product update payload.' });
      return;
    }
    const { imageUrls, images, variants, discountPrice, slug, ...rest } = parsed.data;
    const updateValues: Record<string, unknown> = { ...rest, updatedAt: new Date() };
    if (discountPrice !== undefined) {
      updateValues.discountPrice = discountPrice && discountPrice > 0 ? discountPrice : null;
    }
    if (slug) updateValues.slug = sanitizeSlug(slug, 'product');

    const [updated] = await db
      .update(products)
      .set(updateValues)
      .where(eq(products.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const normalizedImgs = normalizeIncomingImages(images, imageUrls, updated.nameEn);
    if (normalizedImgs !== null) {
      await db.delete(productImages).where(eq(productImages.productId, id));
      if (normalizedImgs.length) {
        await db.insert(productImages).values(
          normalizedImgs.map((img, idx) => ({
            productId: id,
            url: img.url,
            altText: img.altText,
            isThumbnail: img.isThumbnail,
            isFeatured: img.isFeatured,
            sortOrder: idx,
          })),
        );
      }
    }

    if (variants) {
      await db.delete(productVariants).where(eq(productVariants.productId, id));
      if (variants.length) {
        await db.insert(productVariants).values(
          variants.map((v) => ({
            productId: id,
            label: v.label,
            size: v.size ?? '',
            color: v.color ?? '',
            weight: v.weight ?? '',
            sku: v.sku || `${updated.sku}-${sanitizeSlug(v.label)}`,
            price: v.price,
            discountPrice: v.discountPrice && v.discountPrice > 0 ? v.discountPrice : null,
            stockQty: v.stockQty,
            imageUrl: safeImageUrl(v.imageUrl),
          })),
        );
      }
    }

    const [hydrated] = await hydrateProducts([updated]);
    res.json({ product: hydrated });
  } catch (err) {
    console.error('Admin update product error:', err);
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

app.delete('/api/admin/products/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(products).where(eq(products.id, id));
    res.json({ ok: true });
  } catch (err) {
    console.error('Admin delete product error:', err);
    res.status(500).json({ error: 'Failed to delete product.' });
  }
});

// Admin Categories
app.get('/api/admin/categories', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(categories)
      .orderBy(asc(categories.sortOrder), asc(categories.id));
    res.json({ categories: rows });
  } catch (err) {
    console.error('Admin categories list error:', err);
    res.status(500).json({ error: 'Failed to load categories.' });
  }
});

app.post('/api/admin/categories', requireAuth, requireAdmin, async (req, res) => {
  try {
    const parsed = z
      .object({
        nameEn: z.string().min(2).max(100),
        nameBn: z.string().max(100).optional().default(''),
        slug: z.string().max(120).optional(),
        parentId: z.number().int().positive().nullable().optional(),
        description: z.string().max(400).optional().default(''),
        imageUrl: z.string().optional().default(''),
        isVisible: z.boolean().optional().default(true),
        sortOrder: z.number().int().optional().default(0),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid category data.' });
      return;
    }
    const [created] = await db
      .insert(categories)
      .values({
        ...parsed.data,
        parentId: parsed.data.parentId ?? null,
        slug: sanitizeSlug(parsed.data.slug || parsed.data.nameEn, 'category'),
        imageUrl: safeImageUrl(parsed.data.imageUrl),
      })
      .returning();
    res.status(201).json({ category: created });
  } catch (err) {
    console.error('Admin create category error:', err);
    res.status(500).json({ error: 'Failed to create category.' });
  }
});

app.patch('/api/admin/categories/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const data = req.body ?? {};
    const update: Record<string, unknown> = {};
    if (typeof data.nameEn === 'string') update.nameEn = data.nameEn;
    if (typeof data.nameBn === 'string') update.nameBn = data.nameBn;
    if (typeof data.description === 'string') update.description = data.description;
    if (typeof data.imageUrl === 'string') update.imageUrl = safeImageUrl(data.imageUrl);
    if (typeof data.isVisible === 'boolean') update.isVisible = data.isVisible;
    if (typeof data.sortOrder === 'number') update.sortOrder = data.sortOrder;
    if (data.parentId !== undefined) update.parentId = data.parentId ? Number(data.parentId) : null;

    const [updated] = await db
      .update(categories)
      .set(update)
      .where(eq(categories.id, id))
      .returning();
    res.json({ category: updated });
  } catch (err) {
    console.error('Admin update category error:', err);
    res.status(500).json({ error: 'Failed to update category.' });
  }
});

app.delete('/api/admin/categories/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(categories).where(eq(categories.id, id));
    res.json({ ok: true });
  } catch (err) {
    console.error('Admin delete category error:', err);
    res.status(400).json({ error: 'Cannot delete category with assigned products.' });
  }
});

// Admin Brands
app.get('/api/admin/brands', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const rows = await db.select().from(brands).orderBy(asc(brands.name));
    res.json({ brands: rows });
  } catch (err) {
    console.error('Admin brands error:', err);
    res.status(500).json({ error: 'Failed to load brands.' });
  }
});

app.post('/api/admin/brands', requireAuth, requireAdmin, async (req, res) => {
  try {
    const parsed = z
      .object({
        name: z.string().min(2).max(100),
        description: z.string().max(400).optional().default(''),
        logoUrl: z.string().optional().default(''),
        isActive: z.boolean().optional().default(true),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid brand payload.' });
      return;
    }
    const [created] = await db
      .insert(brands)
      .values({
        ...parsed.data,
        slug: sanitizeSlug(parsed.data.name, 'brand'),
        logoUrl: safeImageUrl(parsed.data.logoUrl),
      })
      .returning();
    res.status(201).json({ brand: created });
  } catch (err) {
    console.error('Admin create brand error:', err);
    res.status(500).json({ error: 'Failed to create brand.' });
  }
});

app.patch('/api/admin/brands/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = z
      .object({
        name: z.string().min(2).max(100).optional(),
        description: z.string().max(400).optional(),
        logoUrl: z.string().optional(),
        isActive: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!Number.isInteger(id) || !parsed.success) {
      res.status(400).json({ error: 'Invalid brand update payload.' });
      return;
    }
    const update: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) {
      update.name = parsed.data.name.trim();
      update.slug = sanitizeSlug(parsed.data.name, 'brand');
    }
    if (parsed.data.description !== undefined) update.description = parsed.data.description;
    if (parsed.data.logoUrl !== undefined) update.logoUrl = safeImageUrl(parsed.data.logoUrl);
    if (parsed.data.isActive !== undefined) update.isActive = parsed.data.isActive;

    const [updated] = await db
      .update(brands)
      .set(update)
      .where(eq(brands.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Brand not found.' });
      return;
    }
    res.json({ brand: updated });
  } catch (err) {
    console.error('Admin update brand error:', err);
    res.status(500).json({ error: 'Failed to update brand.' });
  }
});

app.delete('/api/admin/brands/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await db.delete(brands).where(eq(brands.id, Number(req.params.id)));
    res.json({ ok: true });
  } catch (err) {
    console.error('Admin delete brand error:', err);
    res.status(400).json({ error: 'Cannot delete brand linked to products.' });
  }
});

// Admin Orders & CSV Export
app.get('/api/admin/orders', requireAuth, requireAdmin, async (req, res) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const status = String(req.query.status ?? '').trim();
    const conditions = [];
    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(orders.orderNumber, pattern),
          ilike(orders.customerName, pattern),
          ilike(orders.phone, pattern),
        )!,
      );
    }
    if (status && status !== 'all') {
      conditions.push(eq(orders.orderStatus, status));
    }

    const orderRows = await db
      .select()
      .from(orders)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(orders.createdAt));

    if (!orderRows.length) {
      res.json({ orders: [] });
      return;
    }
    const ids = orderRows.map((o) => o.id);
    const [itemsRows, payRows, txRows] = await Promise.all([
      db.select().from(orderItems).where(inArray(orderItems.orderId, ids)),
      db.select().from(payments).where(inArray(payments.orderId, ids)),
      db.select().from(paymentTransactions).where(inArray(paymentTransactions.orderId, ids)),
    ]);
    const itemsMap = new Map<number, typeof itemsRows>();
    for (const i of itemsRows) {
      const arr = itemsMap.get(i.orderId) ?? [];
      arr.push(i);
      itemsMap.set(i.orderId, arr);
    }
    const payMap = new Map(payRows.map((p) => [p.orderId, p]));
    const txMap = new Map(txRows.map((t) => [t.orderId, t]));

    res.json({
      orders: orderRows.map((o) => {
        const pay = payMap.get(o.id);
        const tx = txMap.get(o.id);
        return {
          ...o,
          items: itemsMap.get(o.id) ?? [],
          payment:
            pay || tx
              ? {
                  transactionId: tx?.transactionId || pay?.transactionId || '',
                  mode: pay?.mode || 'manual',
                  status: pay?.status || tx?.paymentStatus || o.paymentStatus,
                  method: pay?.method || o.paymentMethod,
                  senderNumber: tx?.senderNumber || '',
                  paymentProofUrl: tx?.paymentProofUrl || '',
                }
              : null,
        };
      }),
    });
  } catch (err) {
    console.error('Admin orders error:', err);
    res.status(500).json({ error: 'Failed to load orders.' });
  }
});

app.patch('/api/admin/orders/:id/status', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = z
      .object({
        orderStatus: z
          .enum(['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Returned'])
          .optional(),
        paymentStatus: z
          .enum(['Pending', 'Pending Verification', 'Paid', 'Failed', 'Rejected', 'Refunded'])
          .optional(),
      })
      .safeParse(req.body);
    if (!Number.isInteger(id) || !parsed.success) {
      res.status(400).json({ error: 'Invalid status update.' });
      return;
    }

    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (parsed.data.orderStatus) update.orderStatus = parsed.data.orderStatus;
    if (parsed.data.paymentStatus) update.paymentStatus = parsed.data.paymentStatus;

    const [updated] = await db
      .update(orders)
      .set(update)
      .where(eq(orders.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    if (parsed.data.paymentStatus) {
      await db
        .update(payments)
        .set({ status: parsed.data.paymentStatus })
        .where(eq(payments.orderId, id));
    }

    if (updated.userId && parsed.data.orderStatus) {
      await db.insert(notifications).values({
        userId: updated.userId,
        title: `Order ${updated.orderNumber}: ${parsed.data.orderStatus}`,
        message: `Your order status has been updated to ${parsed.data.orderStatus}.`,
      });
    }

    res.json({ order: updated });
  } catch (err) {
    console.error('Admin order status error:', err);
    res.status(500).json({ error: 'Failed to update order status.' });
  }
});

app.get('/api/admin/orders/export/csv', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const rows = await db.select().from(orders).orderBy(desc(orders.createdAt));
    const header = [
      'Order ID',
      'Date',
      'Customer',
      'Phone',
      'District',
      'Area',
      'Subtotal',
      'Discount',
      'Delivery',
      'Total (BDT)',
      'Payment Method',
      'Payment Status',
      'Order Status',
    ].join(',');
    const lines = rows.map((o) =>
      [
        o.orderNumber,
        new Date(o.createdAt).toISOString(),
        o.customerName,
        o.phone,
        o.district,
        o.area,
        o.subtotal,
        o.discountAmount,
        o.deliveryCharge,
        o.totalAmount,
        o.paymentMethod,
        o.paymentStatus,
        o.orderStatus,
      ]
        .map(csvEscape)
        .join(','),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="rajin-bazar-orders.csv"');
    res.send([header, ...lines].join('\n'));
  } catch (err) {
    console.error('Export CSV error:', err);
    res.status(500).json({ error: 'Failed to export CSV.' });
  }
});

// Admin Users & Roles
app.get('/api/admin/roles', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const rows = await db.select().from(roles).orderBy(asc(roles.id));
    res.json({ roles: rows });
  } catch (err) {
    console.error('Admin roles error:', err);
    res.status(500).json({ error: 'Failed to load roles.' });
  }
});

app.get('/api/admin/users', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        roleId: users.roleId,
        roleName: roles.name,
        isBlocked: users.isBlocked,
        createdAt: users.createdAt,
        fullName: profiles.fullName,
        phone: profiles.phone,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .orderBy(desc(users.createdAt));

    const orderAgg = await db
      .select({
        userId: orders.userId,
        orderCount: sql<number>`COUNT(*)::int`,
        totalSpent: sql<number>`COALESCE(SUM(total_amount), 0)::int`,
      })
      .from(orders)
      .where(sql`${orders.userId} IS NOT NULL`)
      .groupBy(orders.userId);
    const aggMap = new Map(orderAgg.map((a) => [a.userId, a]));

    res.json({
      users: rows.map((u) => ({
        ...u,
        orderCount: aggMap.get(u.id)?.orderCount ?? 0,
        totalSpent: aggMap.get(u.id)?.totalSpent ?? 0,
      })),
    });
  } catch (err) {
    console.error('Admin users error:', err);
    res.status(500).json({ error: 'Failed to load users.' });
  }
});

app.patch('/api/admin/users/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = z
      .object({
        isBlocked: z.boolean().optional(),
        roleId: z.number().int().positive().optional(),
        fullName: z.string().max(120).optional(),
        phone: z.string().max(25).optional(),
      })
      .safeParse(req.body);
    if (!Number.isInteger(id) || !parsed.success) {
      res.status(400).json({ error: 'Invalid user update.' });
      return;
    }

    if (parsed.data.roleId && req.appUser!.roleName !== 'super_admin') {
      res.status(403).json({ error: 'Only super admins can change user roles.' });
      return;
    }

    const userUpdate: Record<string, unknown> = { updatedAt: new Date() };
    if (typeof parsed.data.isBlocked === 'boolean') userUpdate.isBlocked = parsed.data.isBlocked;
    if (parsed.data.roleId) userUpdate.roleId = parsed.data.roleId;

    await db.update(users).set(userUpdate).where(eq(users.id, id));

    if (parsed.data.fullName !== undefined || parsed.data.phone !== undefined) {
      const profUpdate: Record<string, unknown> = { updatedAt: new Date() };
      if (parsed.data.fullName !== undefined) profUpdate.fullName = parsed.data.fullName;
      if (parsed.data.phone !== undefined) profUpdate.phone = parsed.data.phone;
      await db.update(profiles).set(profUpdate).where(eq(profiles.userId, id));
    }

    res.json({ ok: true });
  } catch (err) {
    console.error('Admin user update error:', err);
    res.status(500).json({ error: 'Failed to update user.' });
  }
});

// Admin Coupons
app.get('/api/admin/coupons', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const rows = await db.select().from(coupons).orderBy(desc(coupons.id));
    res.json({ coupons: rows });
  } catch (err) {
    console.error('Admin coupons error:', err);
    res.status(500).json({ error: 'Failed to load coupons.' });
  }
});

app.post('/api/admin/coupons', requireAuth, requireAdmin, async (req, res) => {
  try {
    const parsed = z
      .object({
        code: z.string().min(2).max(40),
        discountType: z.enum(['percent', 'fixed']),
        discountValue: z.number().int().min(1),
        minOrderAmount: z.number().int().min(0).default(0),
        maxUsage: z.number().int().positive().nullable().optional(),
        expiresAt: z.string().nullable().optional(),
        isActive: z.boolean().optional().default(true),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid coupon data.' });
      return;
    }

    const [created] = await db
      .insert(coupons)
      .values({
        code: parsed.data.code.trim().toUpperCase(),
        discountType: parsed.data.discountType,
        discountValue: parsed.data.discountValue,
        minOrderAmount: parsed.data.minOrderAmount,
        maxUsage: parsed.data.maxUsage ?? null,
        expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
        isActive: parsed.data.isActive,
      })
      .returning();
    res.status(201).json({ coupon: created });
  } catch (err) {
    console.error('Admin create coupon error:', err);
    res.status(500).json({ error: 'Failed to create coupon. Code must be unique.' });
  }
});

app.patch('/api/admin/coupons/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [updated] = await db
      .update(coupons)
      .set({ isActive: Boolean(req.body?.isActive) })
      .where(eq(coupons.id, id))
      .returning();
    res.json({ coupon: updated });
  } catch (err) {
    console.error('Admin toggle coupon error:', err);
    res.status(500).json({ error: 'Failed to update coupon.' });
  }
});

app.delete('/api/admin/coupons/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await db.delete(coupons).where(eq(coupons.id, Number(req.params.id)));
    res.json({ ok: true });
  } catch (err) {
    console.error('Admin delete coupon error:', err);
    res.status(500).json({ error: 'Failed to delete coupon.' });
  }
});

// Admin Banners
app.get('/api/admin/banners', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(banners)
      .orderBy(asc(banners.placement), asc(banners.sortOrder));
    res.json({ banners: rows });
  } catch (err) {
    console.error('Admin banners error:', err);
    res.status(500).json({ error: 'Failed to load banners.' });
  }
});

app.post('/api/admin/banners', requireAuth, requireAdmin, async (req, res) => {
  try {
    const parsed = z
      .object({
        titleEn: z.string().min(2).max(180),
        titleBn: z.string().max(180).optional().default(''),
        subtitleEn: z.string().max(320).optional().default(''),
        subtitleBn: z.string().max(320).optional().default(''),
        ctaLabelEn: z.string().max(60).optional().default('Shop Collection'),
        ctaLabelBn: z.string().max(60).optional().default('সংগ্রহ দেখুন'),
        ctaLink: z.string().max(200).optional().default('/shop'),
        imageUrl: z.string().min(1),
        placement: z.enum(['hero', 'promo']).default('hero'),
        sortOrder: z.number().int().default(0),
        isActive: z.boolean().default(true),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid banner payload.' });
      return;
    }
    const [created] = await db
      .insert(banners)
      .values({ ...parsed.data, imageUrl: safeImageUrl(parsed.data.imageUrl) })
      .returning();
    res.status(201).json({ banner: created });
  } catch (err) {
    console.error('Admin create banner error:', err);
    res.status(500).json({ error: 'Failed to create banner.' });
  }
});

app.patch('/api/admin/banners/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const body = req.body ?? {};
    const update: Record<string, unknown> = {};
    for (const k of ['titleEn', 'titleBn', 'subtitleEn', 'subtitleBn', 'ctaLabelEn', 'ctaLabelBn', 'ctaLink', 'placement']) {
      if (typeof body[k] === 'string') update[k] = body[k];
    }
    if (typeof body.imageUrl === 'string') update.imageUrl = safeImageUrl(body.imageUrl);
    if (typeof body.isActive === 'boolean') update.isActive = body.isActive;
    if (typeof body.sortOrder === 'number') update.sortOrder = body.sortOrder;

    const [updated] = await db
      .update(banners)
      .set(update)
      .where(eq(banners.id, id))
      .returning();
    res.json({ banner: updated });
  } catch (err) {
    console.error('Admin update banner error:', err);
    res.status(500).json({ error: 'Failed to update banner.' });
  }
});

app.delete('/api/admin/banners/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await db.delete(banners).where(eq(banners.id, Number(req.params.id)));
    res.json({ ok: true });
  } catch (err) {
    console.error('Admin delete banner error:', err);
    res.status(500).json({ error: 'Failed to delete banner.' });
  }
});

// Admin Reviews
app.get('/api/admin/reviews', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: reviews.id,
        productId: reviews.productId,
        productName: products.nameEn,
        reviewerName: reviews.reviewerName,
        rating: reviews.rating,
        comment: reviews.comment,
        isVerifiedPurchase: reviews.isVerifiedPurchase,
        isApproved: reviews.isApproved,
        createdAt: reviews.createdAt,
      })
      .from(reviews)
      .innerJoin(products, eq(reviews.productId, products.id))
      .orderBy(desc(reviews.createdAt));
    res.json({ reviews: rows });
  } catch (err) {
    console.error('Admin reviews error:', err);
    res.status(500).json({ error: 'Failed to load reviews.' });
  }
});

app.patch('/api/admin/reviews/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [updated] = await db
      .update(reviews)
      .set({ isApproved: Boolean(req.body?.isApproved) })
      .where(eq(reviews.id, id))
      .returning();
    if (updated) await recalcProductRating(updated.productId);
    res.json({ review: updated });
  } catch (err) {
    console.error('Admin review update error:', err);
    res.status(500).json({ error: 'Failed to update review.' });
  }
});

app.delete('/api/admin/reviews/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [deleted] = await db.delete(reviews).where(eq(reviews.id, id)).returning();
    if (deleted) await recalcProductRating(deleted.productId);
    res.json({ ok: true });
  } catch (err) {
    console.error('Admin review delete error:', err);
    res.status(500).json({ error: 'Failed to delete review.' });
  }
});

// Admin Settings
app.get('/api/admin/settings/:key', requireAuth, requireAdmin, async (req, res) => {
  try {
    const key = req.params.key;
    if (!['site', 'shipping', 'payments', 'homepage', 'product_page'].includes(key)) {
      res.status(400).json({ error: 'Unknown settings key.' });
      return;
    }
    const fallbacks: Record<string, Record<string, unknown>> = {
      site: DEFAULT_SITE,
      shipping: DEFAULT_SHIPPING,
      payments: DEFAULT_PAYMENTS,
      homepage: DEFAULT_HOMEPAGE,
      product_page: DEFAULT_PRODUCT_PAGE,
    };
    const val = await getSettingValue(key, fallbacks[key]);
    const extra =
      key === 'payments'
        ? { gateways: getGatewayCapabilities(val as Record<string, boolean>) }
        : {};
    res.json({ key, value: val, ...extra });
  } catch (err) {
    console.error('Admin get setting error:', err);
    res.status(500).json({ error: 'Failed to load settings.' });
  }
});

app.patch('/api/admin/settings/:key', requireAuth, requireAdmin, async (req, res) => {
  try {
    const key = req.params.key;
    if (!['site', 'shipping', 'payments', 'homepage', 'product_page'].includes(key)) {
      res.status(400).json({ error: 'Unknown settings key.' });
      return;
    }
    let value: Record<string, unknown> = req.body && typeof req.body === 'object' ? req.body : {};
    if (key === 'product_page') {
      const parsed = productPageSettingsSchema.safeParse(req.body);
      if (!parsed.success) {
        const firstIssue = parsed.error.issues[0]?.message;
        res.status(400).json({
          error: firstIssue || 'Invalid Contact & Order Button settings.',
        });
        return;
      }
      value = parsed.data;
    }
    await db
      .insert(settings)
      .values({ key, value, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value, updatedAt: new Date() },
      });
    res.json({ ok: true, key, value });
  } catch (err) {
    console.error('Admin update setting error:', err);
    res.status(500).json({ error: 'Failed to save settings.' });
  }
});

// ==========================================
// 6. VITE MIDDLEWARE / PRODUCTION STATIC
// ==========================================

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';
  const port = Number(process.env['PORT'] ?? 3000);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`RAJIN BAZAR server running at http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
