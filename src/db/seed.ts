import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  banners,
  brands,
  categories,
  coupons,
  paymentMethods,
  productImages,
  products,
  productVariants,
  reviews,
  roles,
  settings,
} from './schema.ts';

const HERO_PANTRY = '/src/assets/images/hero_organic_pantry_1797673772877.jpg';
const HERO_SPICES = '/src/assets/images/hero_spices_harvest_1797673772913.jpg';
const IMG_HONEY = '/src/assets/images/product_sundarbans_honey_1797673772038.jpg';
const IMG_OIL = '/src/assets/images/product_mustard_oil_1797673772989.jpg';
const IMG_GHEE = '/src/assets/images/product_desi_ghee_1797673771713.jpg';
const IMG_DATES = '/src/assets/images/product_medjool_dates_1797673773396.jpg';

export async function ensureSeedData() {
  // Roles
  const roleDefs = [
    { name: 'super_admin', description: 'Full platform control', permissions: ['*'] },
    {
      name: 'admin',
      description: 'Store operations administrator',
      permissions: [
        'dashboard',
        'products',
        'categories',
        'brands',
        'orders',
        'customers',
        'payments',
        'shipping',
        'coupons',
        'banners',
        'reviews',
        'settings',
        'reports',
      ],
    },
    {
      name: 'staff',
      description: 'Order & catalog staff',
      permissions: ['dashboard', 'products', 'orders', 'reviews'],
    },
    { name: 'customer', description: 'Customer account', permissions: [] },
  ];
  for (const r of roleDefs) {
    await db.insert(roles).values(r).onConflictDoNothing({ target: roles.name });
  }

  // Settings
  const defaultSettings: Array<{ key: string; value: Record<string, unknown> }> = [
    {
      key: 'site',
      value: {
        siteName: 'RAJIN BAZAR',
        taglineEn: 'Pure Organic Foods & Pantry Essentials',
        taglineBn: 'খাঁটি অর্গানিক খাবার ও নিত্যপ্রয়োজনীয় পণ্য',
        announcementEn: 'Free delivery inside Dhaka on orders over ৳2,000 · Nationwide Cash on Delivery',
        announcementBn: '৳২,০০০+ অর্ডারে ঢাকায় ফ্রি ডেলিভারি · সারাদেশে ক্যাশ অন ডেলিভারি',
        phone: '+880 1700-000000',
        whatsapp: '8801700000000',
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
      },
    },
    {
      key: 'shipping',
      value: {
        insideDhakaCharge: 70,
        outsideDhakaCharge: 130,
        freeDeliveryThreshold: 2000,
        insideDhakaEta: '24–48 hours',
        outsideDhakaEta: '3–5 business days',
      },
    },
    {
      key: 'payments',
      value: {
        cod: true,
        bkash: true,
        nagad: true,
        card: true,
      },
    },
    {
      key: 'homepage',
      value: {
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
      },
    },
  ];
  for (const s of defaultSettings) {
    await db.insert(settings).values(s).onConflictDoNothing({ target: settings.key });
  }

  // Default 8 dynamic payment methods (idempotent, runs even on existing DB)
  const defaultPaymentMethods = [
    {
      name: 'bKash',
      slug: 'bkash',
      provider: 'bkash',
      logoUrl: '',
      logoSize: 'md',
      description: 'Send Money or Merchant Payment via bKash mobile banking',
      accountNumber: '',
      merchantNumber: '',
      accountType: 'Merchant',
      bankName: '',
      accountHolderName: '',
      branchName: '',
      routingNumber: '',
      instructions:
        'Open your bKash app, select Payment or Send Money, enter our configured number, and submit your Transaction ID and sender number below.',
      requiresTransactionId: true,
      requiresSenderNumber: true,
      requiresPaymentProof: false,
      processingType: 'manual',
      isActive: true,
      displayOrder: 1,
    },
    {
      name: 'Nagad',
      slug: 'nagad',
      provider: 'nagad',
      logoUrl: '',
      logoSize: 'md',
      description: 'Pay securely using Nagad mobile banking',
      accountNumber: '',
      merchantNumber: '',
      accountType: 'Merchant',
      bankName: '',
      accountHolderName: '',
      branchName: '',
      routingNumber: '',
      instructions:
        'Complete payment via your Nagad app to our configured number, then enter your Transaction ID and sender number below for verification.',
      requiresTransactionId: true,
      requiresSenderNumber: true,
      requiresPaymentProof: false,
      processingType: 'manual',
      isActive: true,
      displayOrder: 2,
    },
    {
      name: 'Rocket',
      slug: 'rocket',
      provider: 'rocket',
      logoUrl: '',
      logoSize: 'md',
      description: 'Dutch-Bangla Bank Rocket mobile banking',
      accountNumber: '',
      merchantNumber: '',
      accountType: 'Personal',
      bankName: '',
      accountHolderName: '',
      branchName: '',
      routingNumber: '',
      instructions:
        'Transfer the total amount via Rocket app or *322# to our configured number and enter the Transaction ID below.',
      requiresTransactionId: true,
      requiresSenderNumber: true,
      requiresPaymentProof: false,
      processingType: 'manual',
      isActive: true,
      displayOrder: 3,
    },
    {
      name: 'Bank Transfer',
      slug: 'bank-transfer',
      provider: 'bank_transfer',
      logoUrl: '',
      logoSize: 'md',
      description: 'Direct deposit or NPSB / BEFTN transfer to our bank account',
      accountNumber: '',
      merchantNumber: '',
      accountType: 'Bank',
      bankName: 'Configure bank name in Admin',
      accountHolderName: 'RAJIN BAZAR',
      branchName: '',
      routingNumber: '',
      instructions:
        'Transfer the exact payable amount to the bank details shown below and attach your deposit slip or screenshot with the reference number.',
      requiresTransactionId: true,
      requiresSenderNumber: false,
      requiresPaymentProof: true,
      processingType: 'manual',
      isActive: true,
      displayOrder: 4,
    },
    {
      name: 'Visa Card',
      slug: 'visa-card',
      provider: 'card',
      logoUrl: '',
      logoSize: 'md',
      description: 'Pay online with Visa debit or credit card via authorized gateway',
      accountNumber: '',
      merchantNumber: '',
      accountType: 'Gateway',
      bankName: '',
      accountHolderName: '',
      branchName: '',
      routingNumber: '',
      instructions: 'Processed securely via server-verified card payment gateway (SSLCommerz).',
      requiresTransactionId: false,
      requiresSenderNumber: false,
      requiresPaymentProof: false,
      processingType: 'automatic',
      isActive: true,
      displayOrder: 5,
    },
    {
      name: 'Mastercard',
      slug: 'mastercard',
      provider: 'card',
      logoUrl: '',
      logoSize: 'md',
      description: 'Pay online with Mastercard debit or credit card via authorized gateway',
      accountNumber: '',
      merchantNumber: '',
      accountType: 'Gateway',
      bankName: '',
      accountHolderName: '',
      branchName: '',
      routingNumber: '',
      instructions: 'Processed securely via server-verified card payment gateway (SSLCommerz).',
      requiresTransactionId: false,
      requiresSenderNumber: false,
      requiresPaymentProof: false,
      processingType: 'automatic',
      isActive: true,
      displayOrder: 6,
    },
    {
      name: 'American Express',
      slug: 'american-express',
      provider: 'card',
      logoUrl: '',
      logoSize: 'md',
      description: 'Pay online with American Express card via authorized gateway',
      accountNumber: '',
      merchantNumber: '',
      accountType: 'Gateway',
      bankName: '',
      accountHolderName: '',
      branchName: '',
      routingNumber: '',
      instructions: 'Processed securely via server-verified card payment gateway (SSLCommerz).',
      requiresTransactionId: false,
      requiresSenderNumber: false,
      requiresPaymentProof: false,
      processingType: 'automatic',
      isActive: true,
      displayOrder: 7,
    },
    {
      name: 'Cash on Delivery',
      slug: 'cash-on-delivery',
      provider: 'cod',
      logoUrl: '',
      logoSize: 'md',
      description: 'Pay in cash when your order arrives at your doorstep',
      accountNumber: '',
      merchantNumber: '',
      accountType: 'COD',
      bankName: '',
      accountHolderName: '',
      branchName: '',
      routingNumber: '',
      instructions: 'Please keep the exact payable cash ready for the delivery rider.',
      requiresTransactionId: false,
      requiresSenderNumber: false,
      requiresPaymentProof: false,
      processingType: 'cod',
      isActive: true,
      displayOrder: 8,
    },
  ];
  for (const pm of defaultPaymentMethods) {
    await db
      .insert(paymentMethods)
      .values(pm)
      .onConflictDoNothing({ target: paymentMethods.slug });
  }

  // Only seed catalog once if categories table is empty
  const [{ catCount }] = await db
    .select({ catCount: sql<number>`count(*)::int` })
    .from(categories);
  if (catCount > 0) {
    return;
  }

  // Categories
  const insertedCats = await db
    .insert(categories)
    .values([
      {
        nameEn: 'Pure Honey',
        nameBn: 'খাঁটি মধু',
        slug: 'pure-honey',
        description: 'Raw, unfiltered honey harvested from the Sundarbans and floral fields',
        imageUrl: IMG_HONEY,
        sortOrder: 1,
      },
      {
        nameEn: 'Cold-Pressed Oils',
        nameBn: 'ঘানিভাঙা তেল',
        slug: 'cold-pressed-oils',
        description: 'Traditional wooden ghani pressed mustard, coconut, and black seed oils',
        imageUrl: IMG_OIL,
        sortOrder: 2,
      },
      {
        nameEn: 'Desi Ghee & Dairy',
        nameBn: 'দেশি ঘি',
        slug: 'desi-ghee',
        description: 'Slow-simmered bilona desi cow ghee from Pabna & Sirajganj farms',
        imageUrl: IMG_GHEE,
        sortOrder: 3,
      },
      {
        nameEn: 'Dates & Nuts',
        nameBn: 'খেজুর ও বাদাম',
        slug: 'dates-nuts',
        description: 'Premium Medjool, Ajwa dates, roasted almonds, and cashews',
        imageUrl: IMG_DATES,
        sortOrder: 4,
      },
      {
        nameEn: 'Whole & Ground Spices',
        nameBn: 'খাঁটি মশলা',
        slug: 'spices',
        description: 'Single-origin turmeric, cumin, cardamom, and stone-ground masala',
        imageUrl: HERO_SPICES,
        sortOrder: 5,
      },
      {
        nameEn: 'Combo Packages',
        nameBn: 'কম্বো প্যাকেজ',
        slug: 'combo-offers',
        description: 'Curated family pantry bundles with extra savings',
        imageUrl: HERO_PANTRY,
        sortOrder: 6,
      },
    ])
    .returning();

  const catMap = new Map(insertedCats.map((c) => [c.slug, c.id]));

  // Subcategories
  await db.insert(categories).values([
    {
      nameEn: 'Sundarbans Raw Honey',
      nameBn: 'সুন্দরবনের মধু',
      slug: 'sundarbans-honey-sub',
      parentId: catMap.get('pure-honey')!,
      description: 'Wild mangrove honey',
      imageUrl: IMG_HONEY,
      sortOrder: 1,
    },
    {
      nameEn: 'Mustard Oil',
      nameBn: 'সরিষার তেল',
      slug: 'mustard-oil-sub',
      parentId: catMap.get('cold-pressed-oils')!,
      description: 'Maghi & Rai mustard oil',
      imageUrl: IMG_OIL,
      sortOrder: 1,
    },
  ]);

  // Brands
  const insertedBrands = await db
    .insert(brands)
    .values([
      { name: 'Rajin Originals', slug: 'rajin-originals', description: 'In-house farm-direct line' },
      { name: 'Sundarban Harvest', slug: 'sundarban-harvest', description: 'Wild mangrove apiaries' },
      { name: 'Pabna Dairy Co-op', slug: 'pabna-dairy', description: 'Grass-fed cattle dairy cooperative' },
      { name: 'Oasis Dates', slug: 'oasis-dates', description: 'Direct import premium dates' },
    ])
    .returning();

  const brandMap = new Map(insertedBrands.map((b) => [b.slug, b.id]));

  // Banners
  await db.insert(banners).values([
    {
      titleEn: 'Pure, farm-direct essentials for every Bangladeshi kitchen.',
      titleBn: 'প্রতিটি বাঙালি রান্নাঘরের জন্য খাঁটি ও নিরাপদ অর্গানিক পণ্য।',
      subtitleEn:
        'Lab-checked Sundarbans honey, wood-pressed mustard oil, Pabna cow ghee, and authentic whole spices delivered fresh to your doorstep.',
      subtitleBn:
        'ল্যাব-পরীক্ষিত সুন্দরবনের মধু, কাঠের ঘানির সরিষার তেল, পাবনার খাঁটি ঘি ও আসল মশলা সরাসরি আপনার ঘরে।',
      ctaLabelEn: 'Shop Bestsellers',
      ctaLabelBn: 'জনপ্রিয় পণ্য দেখুন',
      ctaLink: '/shop',
      imageUrl: HERO_PANTRY,
      placement: 'hero',
      sortOrder: 1,
    },
    {
      titleEn: 'Stone-ground heritage spices from the season harvest.',
      titleBn: 'নতুন মৌসুমের খাঁটি ও সুগন্ধি বাটা মশলা।',
      subtitleEn:
        'Zero artificial colors or fillers. Freshly milled turmeric, crimson chili, aromatic cumin, and whole green cardamom.',
      subtitleBn:
        'কোনো কৃত্রিম রঙ বা ভেজাল ছাড়াই তাজা হলুদ, মরিচ, জিরা ও সবুজ এলাচ।',
      ctaLabelEn: 'Explore Spices',
      ctaLabelBn: 'মশলা সংগ্রহ দেখুন',
      ctaLink: '/shop?category=spices',
      imageUrl: HERO_SPICES,
      placement: 'hero',
      sortOrder: 2,
    },
    {
      titleEn: 'Family Pantry Combo — Save up to 18%',
      titleBn: 'ফ্যামিলি প্যান্ট্রি কম্বো — ১৮% পর্যন্ত ছাড়',
      subtitleEn: 'Honey, Mustard Oil & Desi Ghee bundled in one value pack.',
      subtitleBn: 'মধু, সরিষার তেল ও দেশি ঘি একসাথে সাশ্রয়ী প্যাকে।',
      ctaLabelEn: 'View Combos',
      ctaLabelBn: 'কম্বো দেখুন',
      ctaLink: '/shop?category=combo-offers',
      imageUrl: HERO_PANTRY,
      placement: 'promo',
      sortOrder: 1,
    },
  ]);

  // Products
  const productSeeds = [
    {
      nameEn: 'Sundarbans Raw Forest Honey',
      nameBn: 'সুন্দরবনের প্রাকৃতিক খাঁটি মধু',
      slug: 'sundarbans-raw-forest-honey',
      sku: 'RB-HNY-001',
      descriptionEn:
        'Unheated, unfiltered raw honey collected directly from deep Sundarbans mangrove hives. Rich in natural enzymes, floral notes, and antioxidants with zero added sugar.',
      descriptionBn:
        'সুন্দরবনের গহীন জঙ্গল থেকে সরাসরি সংগৃহীত সম্পূর্ণ প্রাকৃতিক ও আনফিল্টারড মধু। কোনো চিনি বা প্রিজারভেটিভ নেই।',
      specifications: [
        { key: 'Origin', value: 'Satkhira Range, Sundarbans' },
        { key: 'Extraction', value: 'Cold Unfiltered Raw' },
        { key: 'Shelf Life', value: '24 Months' },
        { key: 'Packaging', value: 'Food-grade Glass Jar' },
      ],
      regularPrice: 1250,
      discountPrice: 1090,
      stockQty: 64,
      weight: '500g',
      categoryId: catMap.get('pure-honey')!,
      brandId: brandMap.get('sundarban-harvest')!,
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: false,
      isFlashSale: true,
      isCombo: false,
      seoTitle: 'Sundarbans Raw Forest Honey — RAJIN BAZAR',
      seoDescription: 'Buy lab-tested raw Sundarbans honey in Bangladesh with nationwide COD.',
      images: [IMG_HONEY, HERO_PANTRY],
      variants: [
        { label: '500g Glass Jar', weight: '500g', sku: 'RB-HNY-001-500', price: 1250, discountPrice: 1090, stockQty: 40 },
        { label: '1kg Family Jar', weight: '1kg', sku: 'RB-HNY-001-1K', price: 2400, discountPrice: 2050, stockQty: 24 },
      ],
      ratingAvg: '4.90',
      reviewCount: 3,
    },
    {
      nameEn: 'Wood-Pressed Mustard Oil',
      nameBn: 'কাঠের ঘানির খাঁটি সরিষার তেল',
      slug: 'wood-pressed-mustard-oil',
      sku: 'RB-OIL-001',
      descriptionEn:
        'Cold-pressed in a traditional wooden ghani using selected local Maghi and Rai mustard seeds. Naturally pungent aroma that elevates bhorta, fish curry, and daily cooking.',
      descriptionBn:
        'বাছাইকৃত দেশি মাঘী ও রাই সরিষা থেকে ঐতিহ্যবাহী কাঠের ঘানিতে ভাঙানো তেল। ঝাঁঝালো প্রাকৃতিক ঘ্রাণ ও বিশুদ্ধ স্বাদ।',
      specifications: [
        { key: 'Origin', value: 'Natore & Sirajganj' },
        { key: 'Method', value: 'Cold Wood-Pressed (Ghani)' },
        { key: 'Seed Type', value: 'Desi Maghi & Rai' },
        { key: 'Refining', value: 'Unrefined, Natural Settled' },
      ],
      regularPrice: 360,
      discountPrice: 320,
      stockQty: 120,
      weight: '1L',
      categoryId: catMap.get('cold-pressed-oils')!,
      brandId: brandMap.get('rajin-originals')!,
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: false,
      isFlashSale: true,
      isCombo: false,
      seoTitle: 'Wood-Pressed Mustard Oil — RAJIN BAZAR',
      seoDescription: 'Traditional cold-pressed ghani mustard oil delivered across Bangladesh.',
      images: [IMG_OIL, HERO_PANTRY],
      variants: [
        { label: '1 Litre Bottle', weight: '1L', sku: 'RB-OIL-001-1L', price: 360, discountPrice: 320, stockQty: 70 },
        { label: '2 Litre Pack', weight: '2L', sku: 'RB-OIL-001-2L', price: 700, discountPrice: 615, stockQty: 30 },
        { label: '5 Litre Can', weight: '5L', sku: 'RB-OIL-001-5L', price: 1700, discountPrice: 1490, stockQty: 20 },
      ],
      ratingAvg: '4.85',
      reviewCount: 2,
    },
    {
      nameEn: 'Pabna Granular Desi Cow Ghee',
      nameBn: 'পাবনার দানাদার দেশি গাওয়া ঘি',
      slug: 'pabna-granular-desi-cow-ghee',
      sku: 'RB-GHEE-001',
      descriptionEn:
        'Aromatic golden danadar ghee crafted in small batches from grass-fed cow milk cream in Pabna. Slow-clarified for rich nutty flavor and long shelf life.',
      descriptionBn:
        'পাবনার খামারের খাঁটি দুধের সর থেকে তৈরি সুগন্ধি দানাদার গাওয়া ঘি। খিচুড়ি, পোলাও ও মিষ্টির জন্য অতুলনীয়।',
      specifications: [
        { key: 'Origin', value: 'Bera, Pabna' },
        { key: 'Texture', value: 'Authentic Danadar (Granular)' },
        { key: 'Milk Source', value: 'Grass-fed Desi Cows' },
        { key: 'Preservatives', value: 'None (100% Pure Fat)' },
      ],
      regularPrice: 1550,
      discountPrice: 1390,
      stockQty: 38,
      weight: '500g',
      categoryId: catMap.get('desi-ghee')!,
      brandId: brandMap.get('pabna-dairy')!,
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: false,
      isFlashSale: false,
      isCombo: false,
      seoTitle: 'Pabna Desi Cow Ghee — RAJIN BAZAR',
      seoDescription: 'Pure granular desi cow ghee from Pabna dairy farms.',
      images: [IMG_GHEE, HERO_PANTRY],
      variants: [
        { label: '250g Jar', weight: '250g', sku: 'RB-GHEE-001-250', price: 820, discountPrice: 740, stockQty: 18 },
        { label: '500g Jar', weight: '500g', sku: 'RB-GHEE-001-500', price: 1550, discountPrice: 1390, stockQty: 12 },
        { label: '1kg Jar', weight: '1kg', sku: 'RB-GHEE-001-1K', price: 2990, discountPrice: 2690, stockQty: 8 },
      ],
      ratingAvg: '4.95',
      reviewCount: 2,
    },
    {
      nameEn: 'Premium Medjool Dates & Almonds',
      nameBn: 'প্রিমিয়াম মরিয়ম ও মেডজুল খেজুর-বাদাম প্যাক',
      slug: 'premium-medjool-dates-almonds',
      sku: 'RB-DAT-001',
      descriptionEn:
        'Soft, caramel-sweet jumbo Medjool dates paired with whole crunch almonds. Ideal for healthy energy snacks, gifting, and Ramadan iftar tables.',
      descriptionBn:
        'নরম ও মিষ্টি প্রিমিয়াম মেডজুল খেজুর ও আস্ত কাঠবাদামের স্বাস্থ্যকর প্যাক। দৈনন্দিন পুষ্টি ও উপহারের জন্য দারুণ।',
      specifications: [
        { key: 'Grade', value: 'Jumbo Export Quality' },
        { key: 'Treatment', value: 'No Glucose Glaze' },
        { key: 'Storage', value: 'Cool Dry Place / Chilled' },
        { key: 'Net Weight', value: '1kg Combined' },
      ],
      regularPrice: 1850,
      discountPrice: 1620,
      stockQty: 46,
      weight: '1kg',
      categoryId: catMap.get('dates-nuts')!,
      brandId: brandMap.get('oasis-dates')!,
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: true,
      isFlashSale: true,
      isCombo: false,
      seoTitle: 'Premium Medjool Dates & Almonds — RAJIN BAZAR',
      seoDescription: 'Fresh jumbo Medjool dates and almonds delivered in Bangladesh.',
      images: [IMG_DATES, HERO_PANTRY],
      variants: [
        { label: '500g Box', weight: '500g', sku: 'RB-DAT-001-500', price: 960, discountPrice: 850, stockQty: 26 },
        { label: '1kg Box', weight: '1kg', sku: 'RB-DAT-001-1K', price: 1850, discountPrice: 1620, stockQty: 20 },
      ],
      ratingAvg: '4.80',
      reviewCount: 1,
    },
    {
      nameEn: 'Artisanal Heritage Spice Trio',
      nameBn: 'খাঁটি হলুদ-মরিচ-জিরা মশলা ট্রায়ো',
      slug: 'artisanal-heritage-spice-trio',
      sku: 'RB-SPC-001',
      descriptionEn:
        'Freshly sun-dried and cold-milled turmeric, vibrant red chili, and aromatic roasted cumin powder packed to preserve essential oils and deep kitchen aroma.',
      descriptionBn:
        'রোদে শুকিয়ে কম তাপে ভাঙানো খাঁটি হলুদ, লাল মরিচ ও জিরা গুঁড়ার সম্পূর্ণ ভেজালমুক্ত সেট।',
      specifications: [
        { key: 'Includes', value: 'Turmeric, Red Chili & Cumin' },
        { key: 'Origin', value: 'Bogura & Pabna' },
        { key: 'Grind', value: 'Fine Cold-Milled' },
        { key: 'Additives', value: 'Zero Artificial Color' },
      ],
      regularPrice: 680,
      discountPrice: 590,
      stockQty: 55,
      weight: '600g',
      categoryId: catMap.get('spices')!,
      brandId: brandMap.get('rajin-originals')!,
      isFeatured: false,
      isBestSeller: false,
      isNewArrival: true,
      isFlashSale: false,
      isCombo: true,
      seoTitle: 'Heritage Spice Trio — RAJIN BAZAR',
      seoDescription: 'Freshly ground organic turmeric, chili, and cumin powder set.',
      images: [HERO_SPICES, IMG_OIL],
      variants: [
        { label: '3 × 200g Set', weight: '600g', sku: 'RB-SPC-001-600', price: 680, discountPrice: 590, stockQty: 35 },
        { label: '3 × 500g Family Set', weight: '1.5kg', sku: 'RB-SPC-001-1500', price: 1580, discountPrice: 1350, stockQty: 20 },
      ],
      ratingAvg: '4.75',
      reviewCount: 1,
    },
    {
      nameEn: 'Litchi Blossom Raw Honey',
      nameBn: 'লিচু ফুলের খাঁটি মধু',
      slug: 'litchi-blossom-raw-honey',
      sku: 'RB-HNY-002',
      descriptionEn:
        'Delicate amber spring honey gathered during litchi orchard bloom in Dinajpur. Mildly sweet with natural fruity aroma that children and tea lovers adore.',
      descriptionBn:
        'দিনাজপুরের লিচু বাগান থেকে সংগৃহীত হালকা মিষ্টি ও সুগন্ধি প্রাকৃতিক মধু। চা ও নাস্তায় অসাধারণ।',
      specifications: [
        { key: 'Origin', value: 'Dinajpur Orchards' },
        { key: 'Harvest', value: 'Spring Bloom' },
        { key: 'Texture', value: 'Silky Smooth Amber' },
      ],
      regularPrice: 950,
      discountPrice: 840,
      stockQty: 7, // intentionally low stock so admin low-stock alert shows real data!
      weight: '500g',
      categoryId: catMap.get('pure-honey')!,
      brandId: brandMap.get('rajin-originals')!,
      isFeatured: false,
      isBestSeller: false,
      isNewArrival: true,
      isFlashSale: false,
      isCombo: false,
      seoTitle: 'Litchi Blossom Honey — RAJIN BAZAR',
      seoDescription: 'Fresh Dinajpur litchi flower honey in glass jars.',
      images: [IMG_HONEY],
      variants: [
        { label: '500g Jar', weight: '500g', sku: 'RB-HNY-002-500', price: 950, discountPrice: 840, stockQty: 7 },
      ],
      ratingAvg: '4.85',
      reviewCount: 1,
    },
    {
      nameEn: 'Essential Kitchen Starter Combo',
      nameBn: 'রান্নাঘরের সম্পূর্ণ অর্গানিক কম্বো',
      slug: 'essential-kitchen-starter-combo',
      sku: 'RB-CMB-001',
      descriptionEn:
        'Our most-loved pantry trio: 500g Sundarbans Raw Honey, 1L Wood-Pressed Mustard Oil, and 250g Pabna Desi Cow Ghee at a combined value discount.',
      descriptionBn:
        'জনপ্রিয় তিনটি পণ্য একসাথে: ৫০০ গ্রাম সুন্দরবনের মধু, ১ লিটার সরিষার তেল ও ২৫০ গ্রাম পাবনার খাঁটি ঘি।',
      specifications: [
        { key: 'Bundle Contents', value: 'Honey 500g + Oil 1L + Ghee 250g' },
        { key: 'Savings', value: 'Save ৳310 vs Individual' },
        { key: 'Packaging', value: 'Protective Gift Box' },
      ],
      regularPrice: 2430,
      discountPrice: 2120,
      stockQty: 22,
      weight: '1.75kg',
      categoryId: catMap.get('combo-offers')!,
      brandId: brandMap.get('rajin-originals')!,
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: true,
      isFlashSale: true,
      isCombo: true,
      seoTitle: 'Essential Kitchen Combo — RAJIN BAZAR',
      seoDescription: 'Bundle honey, mustard oil, and desi ghee with free Dhaka delivery.',
      images: [HERO_PANTRY, IMG_GHEE, IMG_HONEY],
      variants: [
        { label: 'Standard Trio', weight: '1.75kg', sku: 'RB-CMB-001-STD', price: 2430, discountPrice: 2120, stockQty: 22 },
      ],
      ratingAvg: '5.00',
      reviewCount: 1,
    },
    {
      nameEn: 'Whole Green Cardamom & Cinnamon',
      nameBn: 'এলাচ ও দারুচিনি প্রিমিয়াম প্যাক',
      slug: 'whole-green-cardamom-cinnamon',
      sku: 'RB-SPC-002',
      descriptionEn:
        'Hand-sorted bold 8mm green cardamom pods paired with aromatic Ceylon cinnamon quills for biryani, tea, and festive desserts.',
      descriptionBn:
        'বাছাইকৃত ৮ মিমি সবুজ এলাচ ও সুগন্ধি দারুচিনি—বিরিয়ানি, চা ও পায়েসের জন্য সেরা মানের।',
      specifications: [
        { key: 'Cardamom Grade', value: 'Bold 8mm Aromatic' },
        { key: 'Cinnamon Type', value: 'Sweet Rolled Quills' },
        { key: 'Net Weight', value: '200g Combined' },
      ],
      regularPrice: 820,
      discountPrice: 730,
      stockQty: 9, // low stock alert demo
      weight: '200g',
      categoryId: catMap.get('spices')!,
      brandId: brandMap.get('rajin-originals')!,
      isFeatured: false,
      isBestSeller: false,
      isNewArrival: true,
      isFlashSale: false,
      isCombo: false,
      seoTitle: 'Whole Green Cardamom & Cinnamon — RAJIN BAZAR',
      seoDescription: 'Premium bold green cardamom and rolled cinnamon.',
      images: [HERO_SPICES],
      variants: [
        { label: '200g Pack', weight: '200g', sku: 'RB-SPC-002-200', price: 820, discountPrice: 730, stockQty: 9 },
      ],
      ratingAvg: '4.70',
      reviewCount: 0,
    },
  ];

  for (const p of productSeeds) {
    const { images, variants, ...prodData } = p;
    const [inserted] = await db.insert(products).values(prodData).returning();
    if (images.length) {
      await db.insert(productImages).values(
        images.map((url, i) => ({
          productId: inserted.id,
          url,
          altText: prodData.nameEn,
          sortOrder: i,
        })),
      );
    }
    if (variants.length) {
      await db.insert(productVariants).values(
        variants.map((v) => ({
          productId: inserted.id,
          label: v.label,
          size: '',
          color: '',
          weight: v.weight,
          sku: v.sku,
          price: v.price,
          discountPrice: v.discountPrice,
          stockQty: v.stockQty,
        })),
      );
    }

    if (p.slug === 'sundarbans-raw-forest-honey') {
      await db.insert(reviews).values([
        {
          productId: inserted.id,
          reviewerName: 'Farhana Rahman',
          rating: 5,
          comment: 'Genuine Sundarbans aroma and thick texture. Arrived neatly packed in Dhaka within 24 hours.',
          isVerifiedPurchase: true,
        },
        {
          productId: inserted.id,
          reviewerName: 'Tanvir Ahmed',
          rating: 5,
          comment: 'My family orders this honey every month now. Completely different from supermarket jars.',
          isVerifiedPurchase: true,
        },
      ]);
    } else if (p.slug === 'wood-pressed-mustard-oil') {
      await db.insert(reviews).values([
        {
          productId: inserted.id,
          reviewerName: 'Nusrat Jahan',
          rating: 5,
          comment: 'Strong authentic mustard scent! Makes alu bhorta taste like home.',
          isVerifiedPurchase: true,
        },
      ]);
    } else if (p.slug === 'pabna-granular-desi-cow-ghee') {
      await db.insert(reviews).values([
        {
          productId: inserted.id,
          reviewerName: 'Mahmudul Hasan',
          rating: 5,
          comment: 'True danadar texture and rich aroma. Worth every taka.',
          isVerifiedPurchase: true,
        },
      ]);
    }
  }

  // Coupons
  await db
    .insert(coupons)
    .values([
      {
        code: 'RAJIN10',
        discountType: 'percent',
        discountValue: 10,
        minOrderAmount: 1000,
        maxUsage: 500,
        isActive: true,
      },
      {
        code: 'FRESH150',
        discountType: 'fixed',
        discountValue: 150,
        minOrderAmount: 1800,
        maxUsage: 200,
        isActive: true,
      },
    ])
    .onConflictDoNothing({ target: coupons.code });
}
