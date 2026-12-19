import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  description: text('description').notNull().default(''),
  permissions: jsonb('permissions').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  roleId: integer('role_id')
    .references(() => roles.id)
    .notNull(),
  isBlocked: boolean('is_blocked').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  fullName: text('full_name').notNull().default(''),
  phone: text('phone').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
  preferredLang: text('preferred_lang').notNull().default('en'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  nameEn: text('name_en').notNull(),
  nameBn: text('name_bn').notNull().default(''),
  slug: text('slug').notNull().unique(),
  parentId: integer('parent_id'),
  description: text('description').notNull().default(''),
  imageUrl: text('image_url').notNull().default(''),
  isVisible: boolean('is_visible').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const brands = pgTable('brands', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  logoUrl: text('logo_url').notNull().default(''),
  description: text('description').notNull().default(''),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  nameEn: text('name_en').notNull(),
  nameBn: text('name_bn').notNull().default(''),
  slug: text('slug').notNull().unique(),
  sku: text('sku').notNull().unique(),
  descriptionEn: text('description_en').notNull().default(''),
  descriptionBn: text('description_bn').notNull().default(''),
  specifications: jsonb('specifications')
    .$type<Array<{ key: string; value: string }>>()
    .notNull()
    .default([]),
  regularPrice: integer('regular_price').notNull(),
  discountPrice: integer('discount_price'),
  stockQty: integer('stock_qty').notNull().default(0),
  weight: text('weight').notNull().default(''),
  categoryId: integer('category_id')
    .references(() => categories.id)
    .notNull(),
  brandId: integer('brand_id').references(() => brands.id),
  isAvailable: boolean('is_available').notNull().default(true),
  isFeatured: boolean('is_featured').notNull().default(false),
  isBestSeller: boolean('is_best_seller').notNull().default(false),
  isNewArrival: boolean('is_new_arrival').notNull().default(false),
  isFlashSale: boolean('is_flash_sale').notNull().default(false),
  isCombo: boolean('is_combo').notNull().default(false),
  seoTitle: text('seo_title').notNull().default(''),
  seoDescription: text('seo_description').notNull().default(''),
  ratingAvg: numeric('rating_avg', { precision: 3, scale: 2 }).notNull().default('0.00'),
  reviewCount: integer('review_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const productImages = pgTable('product_images', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  url: text('url').notNull(),
  altText: text('alt_text').notNull().default(''),
  isThumbnail: boolean('is_thumbnail').notNull().default(false),
  isFeatured: boolean('is_featured').notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const productVariants = pgTable('product_variants', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  label: text('label').notNull(),
  size: text('size').notNull().default(''),
  color: text('color').notNull().default(''),
  weight: text('weight').notNull().default(''),
  sku: text('sku').notNull().default(''),
  price: integer('price').notNull(),
  discountPrice: integer('discount_price'),
  stockQty: integer('stock_qty').notNull().default(0),
  imageUrl: text('image_url').notNull().default(''),
});

export const carts = pgTable('carts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  sessionKey: text('session_key').unique(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const cartItems = pgTable('cart_items', {
  id: serial('id').primaryKey(),
  cartId: integer('cart_id')
    .references(() => carts.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  variantId: integer('variant_id').references(() => productVariants.id, {
    onDelete: 'set null',
  }),
  quantity: integer('quantity').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const addresses = pgTable('addresses', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  label: text('label').notNull().default('Home'),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull(),
  district: text('district').notNull(),
  area: text('area').notNull(),
  fullAddress: text('full_address').notNull(),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  discountType: text('discount_type').notNull(), // 'percent' | 'fixed'
  discountValue: integer('discount_value').notNull(),
  minOrderAmount: integer('min_order_amount').notNull().default(0),
  maxUsage: integer('max_usage'),
  usedCount: integer('used_count').notNull().default(0),
  expiresAt: timestamp('expires_at'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  customerName: text('customer_name').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull().default(''),
  district: text('district').notNull(),
  area: text('area').notNull(),
  fullAddress: text('full_address').notNull(),
  deliveryZone: text('delivery_zone').notNull(), // 'inside_dhaka' | 'outside_dhaka'
  deliveryCharge: integer('delivery_charge').notNull(),
  subtotal: integer('subtotal').notNull(),
  discountAmount: integer('discount_amount').notNull().default(0),
  couponCode: text('coupon_code').notNull().default(''),
  totalAmount: integer('total_amount').notNull(),
  paymentMethod: text('payment_method').notNull(), // legacy slug / provider key
  paymentMethodId: integer('payment_method_id'),
  paymentMethodName: text('payment_method_name').notNull().default(''),
  paymentStatus: text('payment_status').notNull().default('Pending'), // Pending | Pending Verification | Paid | Approved | Rejected | Failed | Refunded
  orderStatus: text('order_status').notNull().default('Pending'), // Pending | Confirmed | Processing | Shipped | Delivered | Cancelled | Returned
  orderNotes: text('order_notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
  variantId: integer('variant_id'),
  productName: text('product_name').notNull(),
  variantLabel: text('variant_label').notNull().default(''),
  sku: text('sku').notNull().default(''),
  unitPrice: integer('unit_price').notNull(),
  quantity: integer('quantity').notNull(),
  lineTotal: integer('line_total').notNull(),
  imageUrl: text('image_url').notNull().default(''),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  method: text('method').notNull(),
  transactionId: text('transaction_id').notNull().unique(),
  gatewayPaymentId: text('gateway_payment_id').notNull().default(''),
  amount: integer('amount').notNull(),
  currency: text('currency').notNull().default('BDT'),
  status: text('status').notNull().default('Pending'),
  mode: text('mode').notNull().default('demo_unconfigured'), // 'live' | 'demo_unconfigured' | 'cod'
  rawResponse: jsonb('raw_response').$type<Record<string, unknown>>().notNull().default({}),
  verifiedAt: timestamp('verified_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  reviewerName: text('reviewer_name').notNull(),
  rating: integer('rating').notNull(),
  comment: text('comment').notNull(),
  isVerifiedPurchase: boolean('is_verified_purchase').notNull().default(false),
  isApproved: boolean('is_approved').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const banners = pgTable('banners', {
  id: serial('id').primaryKey(),
  titleEn: text('title_en').notNull(),
  titleBn: text('title_bn').notNull().default(''),
  subtitleEn: text('subtitle_en').notNull().default(''),
  subtitleBn: text('subtitle_bn').notNull().default(''),
  ctaLabelEn: text('cta_label_en').notNull().default('Shop Collection'),
  ctaLabelBn: text('cta_label_bn').notNull().default('সংগ্রহ দেখুন'),
  ctaLink: text('cta_link').notNull().default('/shop'),
  imageUrl: text('image_url').notNull(),
  placement: text('placement').notNull().default('hero'), // 'hero' | 'promo'
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const settings = pgTable('settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const wishlists = pgTable(
  'wishlists',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    productId: integer('product_id')
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('wishlists_user_product_idx').on(table.userId, table.productId)],
);

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const mediaAssets = pgTable('media_assets', {
  id: serial('id').primaryKey(),
  bucket: text('bucket').notNull(), // 'product-images' | 'payment-logos' | 'payment-proofs'
  filename: text('filename').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  dataBase64: text('data_base64').notNull(),
  uploadedBy: integer('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const paymentMethods = pgTable('payment_methods', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  provider: text('provider').notNull().default('custom'), // bkash | nagad | rocket | bank_transfer | card | cod | custom
  logoUrl: text('logo_url').notNull().default(''),
  logoSize: text('logo_size').notNull().default('md'), // sm | md | lg
  description: text('description').notNull().default(''),
  accountNumber: text('account_number').notNull().default(''),
  merchantNumber: text('merchant_number').notNull().default(''),
  accountType: text('account_type').notNull().default('Personal'), // Personal | Merchant | Agent | Bank | Gateway | COD
  bankName: text('bank_name').notNull().default(''),
  accountHolderName: text('account_holder_name').notNull().default(''),
  branchName: text('branch_name').notNull().default(''),
  routingNumber: text('routing_number').notNull().default(''),
  instructions: text('instructions').notNull().default(''),
  requiresTransactionId: boolean('requires_transaction_id').notNull().default(false),
  requiresSenderNumber: boolean('requires_sender_number').notNull().default(false),
  requiresPaymentProof: boolean('requires_payment_proof').notNull().default(false),
  processingType: text('processing_type').notNull().default('manual'), // manual | automatic | cod
  isActive: boolean('is_active').notNull().default(true),
  displayOrder: integer('display_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const paymentTransactions = pgTable('payment_transactions', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  paymentMethodId: integer('payment_method_id').references(() => paymentMethods.id, {
    onDelete: 'set null',
  }),
  paymentMethodName: text('payment_method_name').notNull().default(''),
  transactionId: text('transaction_id').notNull().default(''),
  senderNumber: text('sender_number').notNull().default(''),
  amount: integer('amount').notNull(),
  paymentProofUrl: text('payment_proof_url').notNull().default(''),
  paymentStatus: text('payment_status').notNull().default('Pending'), // Pending | Pending Verification | Approved | Rejected | Paid | Failed | Refunded
  adminNotes: text('admin_notes').notNull().default(''),
  verifiedBy: integer('verified_by').references(() => users.id, { onDelete: 'set null' }),
  verifiedAt: timestamp('verified_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
