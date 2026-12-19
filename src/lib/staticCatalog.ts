import type {
  BootstrapPayload,
  CartItemView,
  ProductItem,
  ProductPageSettings,
  ReviewItem,
} from '../types.ts';
import { effectivePrice } from './format.ts';
import { DEFAULT_WHATSAPP_MESSAGE_TEMPLATE } from './contactButtons.ts';

const HERO_PANTRY = '/src/assets/images/hero_organic_pantry_1797673772877.jpg';
const HERO_SPICES = '/src/assets/images/hero_spices_harvest_1797673772913.jpg';
const IMG_HONEY = '/src/assets/images/product_sundarbans_honey_1797673772038.jpg';
const IMG_OIL = '/src/assets/images/product_mustard_oil_1797673772989.jpg';
const IMG_GHEE = '/src/assets/images/product_desi_ghee_1797673771713.jpg';
const IMG_DATES = '/src/assets/images/product_medjool_dates_1797673773396.jpg';

const STATIC_PRODUCT_PAGE: ProductPageSettings = {
  whatsappEnabled: true,
  whatsappNumber: '',
  whatsappCountryCode: '+880',
  whatsappLabel: 'Order On WhatsApp',
  whatsappBg: '#16A34A',
  whatsappIcon: 'whatsapp',
  whatsappMessageTemplate: DEFAULT_WHATSAPP_MESSAGE_TEMPLATE,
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

let staticModeActive = false;

export function isStaticMode(): boolean {
  return staticModeActive;
}

export function setStaticMode(active: boolean): void {
  staticModeActive = active;
}

export function isJsonResponse(res: Response): boolean {
  const ct = res.headers.get('content-type') || '';
  return res.ok && ct.toLowerCase().includes('application/json');
}

export function getStaticBootstrap(): BootstrapPayload {
  return {
    site: {
      siteName: 'RAJIN BAZAR',
      taglineEn: 'Pure Organic Foods & Pantry Essentials',
      taglineBn: 'খাঁটি অর্গানিক খাবার ও নিত্যপ্রয়োজনীয় পণ্য',
      announcementEn:
        'Free delivery inside Dhaka on orders over ৳2,000 · Nationwide Cash on Delivery',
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
    },
    shipping: {
      insideDhakaCharge: 70,
      outsideDhakaCharge: 130,
      freeDeliveryThreshold: 2000,
      insideDhakaEta: '24–48 hours',
      outsideDhakaEta: '3–5 business days',
    },
    homepage: {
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
    productPage: STATIC_PRODUCT_PAGE,
    gateways: [
      { method: 'cod', label: 'Cash on Delivery', configured: true, mode: 'cod', enabledByAdmin: true },
      { method: 'bkash', label: 'bKash', configured: false, mode: 'demo_unconfigured', enabledByAdmin: true },
      { method: 'nagad', label: 'Nagad', configured: false, mode: 'demo_unconfigured', enabledByAdmin: true },
      { method: 'card', label: 'Card', configured: false, mode: 'demo_unconfigured', enabledByAdmin: true },
    ],
    paymentMethods: [
      {
        id: 1,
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
          'Open your bKash app, select Payment or Send Money, and confirm your order with WhatsApp or phone support.',
        requiresTransactionId: true,
        requiresSenderNumber: true,
        requiresPaymentProof: false,
        processingType: 'manual',
        isActive: true,
        displayOrder: 1,
        gatewayMode: 'manual',
      },
      {
        id: 2,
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
          'Complete payment via your Nagad app and share your Transaction ID with our order desk.',
        requiresTransactionId: true,
        requiresSenderNumber: true,
        requiresPaymentProof: false,
        processingType: 'manual',
        isActive: true,
        displayOrder: 2,
        gatewayMode: 'manual',
      },
      {
        id: 3,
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
        instructions: 'Transfer the total amount via Rocket app or *322#.',
        requiresTransactionId: true,
        requiresSenderNumber: true,
        requiresPaymentProof: false,
        processingType: 'manual',
        isActive: true,
        displayOrder: 3,
        gatewayMode: 'manual',
      },
      {
        id: 4,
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
        instructions: 'Transfer the payable amount and share your deposit slip.',
        requiresTransactionId: true,
        requiresSenderNumber: false,
        requiresPaymentProof: true,
        processingType: 'manual',
        isActive: true,
        displayOrder: 4,
        gatewayMode: 'manual',
      },
      {
        id: 5,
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
        gatewayConfigured: false,
        gatewayMode: 'demo_unconfigured',
      },
      {
        id: 6,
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
        gatewayConfigured: false,
        gatewayMode: 'demo_unconfigured',
      },
      {
        id: 7,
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
        gatewayConfigured: false,
        gatewayMode: 'demo_unconfigured',
      },
      {
        id: 8,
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
        gatewayConfigured: true,
        gatewayMode: 'cod',
      },
    ],
    banners: [
      {
        id: 1,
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
        isActive: true,
      },
      {
        id: 2,
        titleEn: 'Stone-ground heritage spices from the season harvest.',
        titleBn: 'নতুন মৌসুমের খাঁটি ও সুগন্ধি বাটা মশলা।',
        subtitleEn:
          'Zero artificial colors or fillers. Freshly milled turmeric, crimson chili, aromatic cumin, and whole green cardamom.',
        subtitleBn: 'কোনো কৃত্রিম রঙ বা ভেজাল ছাড়াই তাজা হলুদ, মরিচ, জিরা ও সবুজ এলাচ।',
        ctaLabelEn: 'Explore Spices',
        ctaLabelBn: 'মশলা সংগ্রহ দেখুন',
        ctaLink: '/shop?category=spices',
        imageUrl: HERO_SPICES,
        placement: 'hero',
        sortOrder: 2,
        isActive: true,
      },
      {
        id: 3,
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
        isActive: true,
      },
    ],
    categories: [
      {
        id: 1,
        nameEn: 'Pure Honey',
        nameBn: 'খাঁটি মধু',
        slug: 'pure-honey',
        parentId: null,
        description: 'Raw, unfiltered honey harvested from the Sundarbans and floral fields',
        imageUrl: IMG_HONEY,
        isVisible: true,
        sortOrder: 1,
      },
      {
        id: 2,
        nameEn: 'Cold-Pressed Oils',
        nameBn: 'ঘানিভাঙা তেল',
        slug: 'cold-pressed-oils',
        parentId: null,
        description: 'Traditional wooden ghani pressed mustard, coconut, and black seed oils',
        imageUrl: IMG_OIL,
        isVisible: true,
        sortOrder: 2,
      },
      {
        id: 3,
        nameEn: 'Desi Ghee & Dairy',
        nameBn: 'দেশি ঘি',
        slug: 'desi-ghee',
        parentId: null,
        description: 'Slow-simmered bilona desi cow ghee from Pabna & Sirajganj farms',
        imageUrl: IMG_GHEE,
        isVisible: true,
        sortOrder: 3,
      },
      {
        id: 4,
        nameEn: 'Dates & Nuts',
        nameBn: 'খেজুর ও বাদাম',
        slug: 'dates-nuts',
        parentId: null,
        description: 'Premium Medjool, Ajwa dates, roasted almonds, and cashews',
        imageUrl: IMG_DATES,
        isVisible: true,
        sortOrder: 4,
      },
      {
        id: 5,
        nameEn: 'Whole & Ground Spices',
        nameBn: 'খাঁটি মশলা',
        slug: 'spices',
        parentId: null,
        description: 'Single-origin turmeric, cumin, cardamom, and stone-ground masala',
        imageUrl: HERO_SPICES,
        isVisible: true,
        sortOrder: 5,
      },
      {
        id: 6,
        nameEn: 'Combo Packages',
        nameBn: 'কম্বো প্যাকেজ',
        slug: 'combo-offers',
        parentId: null,
        description: 'Curated family pantry bundles with extra savings',
        imageUrl: HERO_PANTRY,
        isVisible: true,
        sortOrder: 6,
      },
      {
        id: 7,
        nameEn: 'Sundarbans Raw Honey',
        nameBn: 'সুন্দরবনের মধু',
        slug: 'sundarbans-honey-sub',
        parentId: 1,
        description: 'Wild mangrove honey',
        imageUrl: IMG_HONEY,
        isVisible: true,
        sortOrder: 1,
      },
      {
        id: 8,
        nameEn: 'Mustard Oil',
        nameBn: 'সরিষার তেল',
        slug: 'mustard-oil-sub',
        parentId: 2,
        description: 'Maghi & Rai mustard oil',
        imageUrl: IMG_OIL,
        isVisible: true,
        sortOrder: 1,
      },
    ],
    brands: [
      { id: 1, name: 'Rajin Originals', slug: 'rajin-originals', logoUrl: '', description: 'In-house farm-direct line', isActive: true },
      { id: 2, name: 'Sundarban Harvest', slug: 'sundarban-harvest', logoUrl: '', description: 'Wild mangrove apiaries', isActive: true },
      { id: 3, name: 'Pabna Dairy Co-op', slug: 'pabna-dairy', logoUrl: '', description: 'Grass-fed cattle dairy cooperative', isActive: true },
      { id: 4, name: 'Oasis Dates', slug: 'oasis-dates', logoUrl: '', description: 'Direct import premium dates', isActive: true },
    ],
  };
}

export const STATIC_PRODUCTS: ProductItem[] = [
  {
    id: 1,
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
    categoryId: 1,
    categoryNameEn: 'Pure Honey',
    categoryNameBn: 'খাঁটি মধু',
    categorySlug: 'pure-honey',
    brandId: 2,
    brandName: 'Sundarban Harvest',
    brandLogoUrl: '',
    isAvailable: true,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: false,
    isFlashSale: true,
    isCombo: false,
    seoTitle: 'Sundarbans Raw Forest Honey — RAJIN BAZAR',
    seoDescription: 'Buy lab-tested raw Sundarbans honey in Bangladesh with nationwide COD.',
    ratingAvg: '4.90',
    reviewCount: 2,
    images: [
      { id: 1, productId: 1, url: IMG_HONEY, altText: 'Sundarbans Raw Forest Honey', isThumbnail: true, isFeatured: true, sortOrder: 0 },
      { id: 2, productId: 1, url: HERO_PANTRY, altText: 'Sundarbans Raw Forest Honey Pantry', sortOrder: 1 },
    ],
    variants: [
      { id: 101, productId: 1, label: '500g Glass Jar', size: '', color: '', weight: '500g', sku: 'RB-HNY-001-500', price: 1250, discountPrice: 1090, stockQty: 40 },
      { id: 102, productId: 1, label: '1kg Family Jar', size: '', color: '', weight: '1kg', sku: 'RB-HNY-001-1K', price: 2400, discountPrice: 2050, stockQty: 24 },
    ],
  },
  {
    id: 2,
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
    categoryId: 2,
    categoryNameEn: 'Cold-Pressed Oils',
    categoryNameBn: 'ঘানিভাঙা তেল',
    categorySlug: 'cold-pressed-oils',
    brandId: 1,
    brandName: 'Rajin Originals',
    brandLogoUrl: '',
    isAvailable: true,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: false,
    isFlashSale: true,
    isCombo: false,
    seoTitle: 'Wood-Pressed Mustard Oil — RAJIN BAZAR',
    seoDescription: 'Traditional cold-pressed ghani mustard oil delivered across Bangladesh.',
    ratingAvg: '4.85',
    reviewCount: 1,
    images: [
      { id: 3, productId: 2, url: IMG_OIL, altText: 'Wood-Pressed Mustard Oil', isThumbnail: true, isFeatured: true, sortOrder: 0 },
      { id: 4, productId: 2, url: HERO_PANTRY, altText: 'Wood-Pressed Mustard Oil Pantry', sortOrder: 1 },
    ],
    variants: [
      { id: 201, productId: 2, label: '1 Litre Bottle', size: '', color: '', weight: '1L', sku: 'RB-OIL-001-1L', price: 360, discountPrice: 320, stockQty: 70 },
      { id: 202, productId: 2, label: '2 Litre Pack', size: '', color: '', weight: '2L', sku: 'RB-OIL-001-2L', price: 700, discountPrice: 615, stockQty: 30 },
      { id: 203, productId: 2, label: '5 Litre Can', size: '', color: '', weight: '5L', sku: 'RB-OIL-001-5L', price: 1700, discountPrice: 1490, stockQty: 20 },
    ],
  },
  {
    id: 3,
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
    categoryId: 3,
    categoryNameEn: 'Desi Ghee & Dairy',
    categoryNameBn: 'দেশি ঘি',
    categorySlug: 'desi-ghee',
    brandId: 3,
    brandName: 'Pabna Dairy Co-op',
    brandLogoUrl: '',
    isAvailable: true,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: false,
    isFlashSale: false,
    isCombo: false,
    seoTitle: 'Pabna Desi Cow Ghee — RAJIN BAZAR',
    seoDescription: 'Pure granular desi cow ghee from Pabna dairy farms.',
    ratingAvg: '4.95',
    reviewCount: 1,
    images: [
      { id: 5, productId: 3, url: IMG_GHEE, altText: 'Pabna Granular Desi Cow Ghee', isThumbnail: true, isFeatured: true, sortOrder: 0 },
      { id: 6, productId: 3, url: HERO_PANTRY, altText: 'Pabna Granular Desi Cow Ghee Pantry', sortOrder: 1 },
    ],
    variants: [
      { id: 301, productId: 3, label: '250g Jar', size: '', color: '', weight: '250g', sku: 'RB-GHEE-001-250', price: 820, discountPrice: 740, stockQty: 18 },
      { id: 302, productId: 3, label: '500g Jar', size: '', color: '', weight: '500g', sku: 'RB-GHEE-001-500', price: 1550, discountPrice: 1390, stockQty: 12 },
      { id: 303, productId: 3, label: '1kg Jar', size: '', color: '', weight: '1kg', sku: 'RB-GHEE-001-1K', price: 2990, discountPrice: 2690, stockQty: 8 },
    ],
  },
  {
    id: 4,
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
    categoryId: 4,
    categoryNameEn: 'Dates & Nuts',
    categoryNameBn: 'খেজুর ও বাদাম',
    categorySlug: 'dates-nuts',
    brandId: 4,
    brandName: 'Oasis Dates',
    brandLogoUrl: '',
    isAvailable: true,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: true,
    isFlashSale: true,
    isCombo: false,
    seoTitle: 'Premium Medjool Dates & Almonds — RAJIN BAZAR',
    seoDescription: 'Fresh jumbo Medjool dates and almonds delivered in Bangladesh.',
    ratingAvg: '4.80',
    reviewCount: 0,
    images: [
      { id: 7, productId: 4, url: IMG_DATES, altText: 'Premium Medjool Dates & Almonds', isThumbnail: true, isFeatured: true, sortOrder: 0 },
      { id: 8, productId: 4, url: HERO_PANTRY, altText: 'Premium Medjool Dates & Almonds Pantry', sortOrder: 1 },
    ],
    variants: [
      { id: 401, productId: 4, label: '500g Box', size: '', color: '', weight: '500g', sku: 'RB-DAT-001-500', price: 960, discountPrice: 850, stockQty: 26 },
      { id: 402, productId: 4, label: '1kg Box', size: '', color: '', weight: '1kg', sku: 'RB-DAT-001-1K', price: 1850, discountPrice: 1620, stockQty: 20 },
    ],
  },
  {
    id: 5,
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
    categoryId: 5,
    categoryNameEn: 'Whole & Ground Spices',
    categoryNameBn: 'খাঁটি মশলা',
    categorySlug: 'spices',
    brandId: 1,
    brandName: 'Rajin Originals',
    brandLogoUrl: '',
    isAvailable: true,
    isFeatured: false,
    isBestSeller: false,
    isNewArrival: true,
    isFlashSale: false,
    isCombo: true,
    seoTitle: 'Heritage Spice Trio — RAJIN BAZAR',
    seoDescription: 'Freshly ground organic turmeric, chili, and cumin powder set.',
    ratingAvg: '4.75',
    reviewCount: 0,
    images: [
      { id: 9, productId: 5, url: HERO_SPICES, altText: 'Artisanal Heritage Spice Trio', isThumbnail: true, isFeatured: true, sortOrder: 0 },
      { id: 10, productId: 5, url: IMG_OIL, altText: 'Artisanal Heritage Spice Trio Oil', sortOrder: 1 },
    ],
    variants: [
      { id: 501, productId: 5, label: '3 × 200g Set', size: '', color: '', weight: '600g', sku: 'RB-SPC-001-600', price: 680, discountPrice: 590, stockQty: 35 },
      { id: 502, productId: 5, label: '3 × 500g Family Set', size: '', color: '', weight: '1.5kg', sku: 'RB-SPC-001-1500', price: 1580, discountPrice: 1350, stockQty: 20 },
    ],
  },
  {
    id: 6,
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
    stockQty: 7,
    weight: '500g',
    categoryId: 1,
    categoryNameEn: 'Pure Honey',
    categoryNameBn: 'খাঁটি মধু',
    categorySlug: 'pure-honey',
    brandId: 1,
    brandName: 'Rajin Originals',
    brandLogoUrl: '',
    isAvailable: true,
    isFeatured: false,
    isBestSeller: false,
    isNewArrival: true,
    isFlashSale: false,
    isCombo: false,
    seoTitle: 'Litchi Blossom Honey — RAJIN BAZAR',
    seoDescription: 'Fresh Dinajpur litchi flower honey in glass jars.',
    ratingAvg: '4.85',
    reviewCount: 0,
    images: [
      { id: 11, productId: 6, url: IMG_HONEY, altText: 'Litchi Blossom Raw Honey', isThumbnail: true, isFeatured: true, sortOrder: 0 },
    ],
    variants: [
      { id: 601, productId: 6, label: '500g Jar', size: '', color: '', weight: '500g', sku: 'RB-HNY-002-500', price: 950, discountPrice: 840, stockQty: 7 },
    ],
  },
  {
    id: 7,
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
    categoryId: 6,
    categoryNameEn: 'Combo Packages',
    categoryNameBn: 'কম্বো প্যাকেজ',
    categorySlug: 'combo-offers',
    brandId: 1,
    brandName: 'Rajin Originals',
    brandLogoUrl: '',
    isAvailable: true,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: true,
    isFlashSale: true,
    isCombo: true,
    seoTitle: 'Essential Kitchen Combo — RAJIN BAZAR',
    seoDescription: 'Bundle honey, mustard oil, and desi ghee with free Dhaka delivery.',
    ratingAvg: '5.00',
    reviewCount: 0,
    images: [
      { id: 12, productId: 7, url: HERO_PANTRY, altText: 'Essential Kitchen Starter Combo', isThumbnail: true, isFeatured: true, sortOrder: 0 },
      { id: 13, productId: 7, url: IMG_GHEE, altText: 'Desi Cow Ghee', sortOrder: 1 },
      { id: 14, productId: 7, url: IMG_HONEY, altText: 'Sundarbans Honey', sortOrder: 2 },
    ],
    variants: [
      { id: 701, productId: 7, label: 'Standard Trio', size: '', color: '', weight: '1.75kg', sku: 'RB-CMB-001-STD', price: 2430, discountPrice: 2120, stockQty: 22 },
    ],
  },
  {
    id: 8,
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
    stockQty: 9,
    weight: '200g',
    categoryId: 5,
    categoryNameEn: 'Whole & Ground Spices',
    categoryNameBn: 'খাঁটি মশলা',
    categorySlug: 'spices',
    brandId: 1,
    brandName: 'Rajin Originals',
    brandLogoUrl: '',
    isAvailable: true,
    isFeatured: false,
    isBestSeller: false,
    isNewArrival: true,
    isFlashSale: false,
    isCombo: false,
    seoTitle: 'Whole Green Cardamom & Cinnamon — RAJIN BAZAR',
    seoDescription: 'Premium bold green cardamom and rolled cinnamon.',
    ratingAvg: '4.70',
    reviewCount: 0,
    images: [
      { id: 15, productId: 8, url: HERO_SPICES, altText: 'Whole Green Cardamom & Cinnamon', isThumbnail: true, isFeatured: true, sortOrder: 0 },
    ],
    variants: [
      { id: 801, productId: 8, label: '200g Pack', size: '', color: '', weight: '200g', sku: 'RB-SPC-002-200', price: 820, discountPrice: 730, stockQty: 9 },
    ],
  },
];

export const STATIC_REVIEWS: ReviewItem[] = [
  {
    id: 1,
    productId: 1,
    productName: 'Sundarbans Raw Forest Honey',
    reviewerName: 'Farhana Rahman',
    rating: 5,
    comment: 'Genuine Sundarbans aroma and thick texture. Arrived neatly packed in Dhaka within 24 hours.',
    isVerifiedPurchase: true,
    isApproved: true,
    createdAt: new Date(Date.now() - 86400000 * 12).toISOString(),
  },
  {
    id: 2,
    productId: 1,
    productName: 'Sundarbans Raw Forest Honey',
    reviewerName: 'Tanvir Ahmed',
    rating: 5,
    comment: 'My family orders this honey every month now. Completely different from supermarket jars.',
    isVerifiedPurchase: true,
    isApproved: true,
    createdAt: new Date(Date.now() - 86400000 * 8).toISOString(),
  },
  {
    id: 3,
    productId: 2,
    productName: 'Wood-Pressed Mustard Oil',
    reviewerName: 'Nusrat Jahan',
    rating: 5,
    comment: 'Strong authentic mustard scent! Makes alu bhorta taste like home.',
    isVerifiedPurchase: true,
    isApproved: true,
    createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
  {
    id: 4,
    productId: 3,
    productName: 'Pabna Granular Desi Cow Ghee',
    reviewerName: 'Mahmudul Hasan',
    rating: 5,
    comment: 'True danadar texture and rich aroma. Worth every taka.',
    isVerifiedPurchase: true,
    isApproved: true,
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
];

export function filterStaticProducts(params: URLSearchParams): {
  products: ProductItem[];
  total: number;
} {
  let list = [...STATIC_PRODUCTS];
  const q = (params.get('q') || '').trim().toLowerCase();
  const category = (params.get('category') || '').trim();
  const brand = (params.get('brand') || '').trim();
  const sort = params.get('sort') || 'newest';
  const minPrice = Number(params.get('minPrice') || '');
  const maxPrice = Number(params.get('maxPrice') || '');

  if (q) {
    list = list.filter(
      (p) =>
        p.nameEn.toLowerCase().includes(q) ||
        p.nameBn.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.categoryNameEn || '').toLowerCase().includes(q),
    );
  }
  if (category) {
    const subParents: Record<string, string> = {
      'sundarbans-honey-sub': 'pure-honey',
      'mustard-oil-sub': 'cold-pressed-oils',
    };
    const matchSlug = subParents[category] || category;
    list = list.filter((p) => p.categorySlug === matchSlug);
  }
  if (brand) {
    const brandMap: Record<string, number> = {
      'rajin-originals': 1,
      'sundarban-harvest': 2,
      'pabna-dairy': 3,
      'oasis-dates': 4,
    };
    const bid = brandMap[brand];
    if (bid) list = list.filter((p) => p.brandId === bid);
  }
  if (params.get('featured') === 'true') list = list.filter((p) => p.isFeatured);
  if (params.get('bestseller') === 'true') list = list.filter((p) => p.isBestSeller);
  if (params.get('newarrival') === 'true') list = list.filter((p) => p.isNewArrival);
  if (params.get('flashsale') === 'true') list = list.filter((p) => p.isFlashSale);
  if (params.get('combo') === 'true') list = list.filter((p) => p.isCombo);
  if (params.get('discounted') === 'true') {
    list = list.filter((p) => p.discountPrice && p.discountPrice < p.regularPrice);
  }
  if (Number.isFinite(minPrice) && minPrice > 0) {
    list = list.filter((p) => effectivePrice(p.regularPrice, p.discountPrice) >= minPrice);
  }
  if (Number.isFinite(maxPrice) && maxPrice > 0) {
    list = list.filter((p) => effectivePrice(p.regularPrice, p.discountPrice) <= maxPrice);
  }

  switch (sort) {
    case 'popular':
      list.sort((a, b) => Number(b.isBestSeller) - Number(a.isBestSeller) || b.reviewCount - a.reviewCount);
      break;
    case 'price_asc':
      list.sort(
        (a, b) =>
          effectivePrice(a.regularPrice, a.discountPrice) -
          effectivePrice(b.regularPrice, b.discountPrice),
      );
      break;
    case 'price_desc':
      list.sort(
        (a, b) =>
          effectivePrice(b.regularPrice, b.discountPrice) -
          effectivePrice(a.regularPrice, a.discountPrice),
      );
      break;
    case 'rating':
      list.sort((a, b) => Number(b.ratingAvg) - Number(a.ratingAvg));
      break;
    default:
      break;
  }

  const total = list.length;
  const page = Math.max(1, Number(params.get('page') || 1));
  const limit = Math.max(1, Number(params.get('limit') || 12));
  const start = (page - 1) * limit;
  return {
    products: list.slice(start, start + limit),
    total,
  };
}

export function getStaticProductBySlug(slug: string): {
  product: ProductItem | null;
  reviews: ReviewItem[];
  related: ProductItem[];
} {
  const product = STATIC_PRODUCTS.find((p) => p.slug === slug) ?? null;
  if (!product) return { product: null, reviews: [], related: [] };
  return {
    product,
    reviews: STATIC_REVIEWS.filter((r) => r.productId === product.id),
    related: STATIC_PRODUCTS.filter((p) => p.id !== product.id).slice(0, 4),
  };
}

export function getStaticSuggestions(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return STATIC_PRODUCTS.filter(
    (p) =>
      p.nameEn.toLowerCase().includes(q) ||
      p.nameBn.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q),
  )
    .slice(0, 6)
    .map((p) => ({
      id: p.id,
      slug: p.slug,
      nameEn: p.nameEn,
      nameBn: p.nameBn,
      regularPrice: p.regularPrice,
      discountPrice: p.discountPrice,
      imageUrl: p.images[0]?.url || '',
      categoryNameEn: p.categoryNameEn,
    }));
}

const STATIC_CART_KEY = 'rajin_bazar_static_cart_v1';
const STATIC_WISHLIST_KEY = 'rajin_bazar_static_wishlist_v1';

interface StaticCartEntry {
  id: number;
  productId: number;
  variantId: number | null;
  quantity: number;
}

function readCartEntries(): StaticCartEntry[] {
  try {
    const raw = localStorage.getItem(STATIC_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCartEntries(entries: StaticCartEntry[]) {
  try {
    localStorage.setItem(STATIC_CART_KEY, JSON.stringify(entries));
  } catch {
    // ignore storage errors
  }
}

export function buildStaticCartView(entries: StaticCartEntry[] = readCartEntries()): {
  items: CartItemView[];
  subtotal: number;
  itemCount: number;
} {
  const items: CartItemView[] = [];
  for (const entry of entries) {
    const prod = STATIC_PRODUCTS.find((p) => p.id === entry.productId);
    if (!prod) continue;
    const variant = entry.variantId
      ? prod.variants.find((v) => v.id === entry.variantId) ?? null
      : null;
    const regPrice = variant ? variant.price : prod.regularPrice;
    const unitPrice = effectivePrice(regPrice, variant ? variant.discountPrice : prod.discountPrice);
    const stockQty = variant ? variant.stockQty : prod.stockQty;
    const qty = Math.max(1, Math.min(entry.quantity, stockQty || 99));
    items.push({
      id: entry.id,
      productId: prod.id,
      variantId: variant?.id ?? null,
      quantity: qty,
      nameEn: prod.nameEn,
      nameBn: prod.nameBn,
      slug: prod.slug,
      sku: variant?.sku || prod.sku,
      variantLabel: variant?.label || '',
      unitPrice,
      regularPrice: regPrice,
      stockQty,
      imageUrl: variant?.imageUrl || prod.images[0]?.url || '',
      lineTotal: unitPrice * qty,
    });
  }
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  const itemCount = items.reduce((s, i) => s + i.quantity, 0);
  return { items, subtotal, itemCount };
}

export function addStaticCartItem(productId: number, variantId: number | null, quantity: number) {
  const entries = readCartEntries();
  const existing = entries.find(
    (e) => e.productId === productId && (e.variantId ?? null) === (variantId ?? null),
  );
  if (existing) {
    existing.quantity += quantity;
  } else {
    entries.push({
      id: Date.now() + Math.floor(Math.random() * 1000),
      productId,
      variantId: variantId ?? null,
      quantity,
    });
  }
  writeCartEntries(entries);
  return buildStaticCartView(entries);
}

export function updateStaticCartQty(cartItemId: number, quantity: number) {
  let entries = readCartEntries();
  if (quantity <= 0) {
    entries = entries.filter((e) => e.id !== cartItemId);
  } else {
    entries = entries.map((e) => (e.id === cartItemId ? { ...e, quantity } : e));
  }
  writeCartEntries(entries);
  return buildStaticCartView(entries);
}

export function removeStaticCartItem(cartItemId: number) {
  const entries = readCartEntries().filter((e) => e.id !== cartItemId);
  writeCartEntries(entries);
  return buildStaticCartView(entries);
}

export function readStaticWishlist(): number[] {
  try {
    const raw = localStorage.getItem(STATIC_WISHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function toggleStaticWishlist(productId: number): { ids: number[]; saved: boolean } {
  const current = readStaticWishlist();
  const exists = current.includes(productId);
  const next = exists ? current.filter((id) => id !== productId) : [...current, productId];
  try {
    localStorage.setItem(STATIC_WISHLIST_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return { ids: next, saved: !exists };
}
