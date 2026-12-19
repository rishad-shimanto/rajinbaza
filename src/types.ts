export type Lang = 'en' | 'bn';

export interface SiteSettings {
  siteName: string;
  taglineEn: string;
  taglineBn: string;
  announcementEn: string;
  announcementBn: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  currency: string;
  currencySymbol: string;
  defaultLanguage: Lang;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  footerTextEn: string;
  footerTextBn: string;
}

export interface ShippingSettings {
  insideDhakaCharge: number;
  outsideDhakaCharge: number;
  freeDeliveryThreshold: number;
  insideDhakaEta: string;
  outsideDhakaEta: string;
}

export interface HomepageSettings {
  showFlashSale: boolean;
  showFeaturedCategories: boolean;
  showBestSellers: boolean;
  showNewArrivals: boolean;
  showFeaturedProducts: boolean;
  showCombos: boolean;
  showDiscounted: boolean;
  showRecommended: boolean;
  showReviews: boolean;
  showNewsletter: boolean;
  flashSaleEndIso: string;
}

export interface ProductPageSettings {
  whatsappEnabled: boolean;
  whatsappNumber: string;
  whatsappCountryCode: string;
  whatsappLabel: string;
  whatsappBg: string;
  whatsappIcon: string;
  whatsappMessageTemplate: string;
  callEnabled: boolean;
  callPhoneNumber: string;
  callLabel: string;
  callBg: string;
  callIcon: string;
  showBrand: boolean;
  addToCartLabel: string;
  addToCartBg: string;
  buyNowLabel: string;
  buyNowBg: string;
}

export interface PaymentGatewayInfo {
  method: 'cod' | 'bkash' | 'nagad' | 'card';
  label: string;
  configured: boolean;
  mode: 'live' | 'demo_unconfigured' | 'cod';
  enabledByAdmin: boolean;
  notice?: string;
}

export interface CategoryItem {
  id: number;
  nameEn: string;
  nameBn: string;
  slug: string;
  parentId: number | null;
  description: string;
  imageUrl: string;
  isVisible: boolean;
  sortOrder: number;
}

export interface BrandItem {
  id: number;
  name: string;
  slug: string;
  logoUrl: string;
  description: string;
  isActive: boolean;
}

export interface BannerItem {
  id: number;
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
  ctaLabelEn: string;
  ctaLabelBn: string;
  ctaLink: string;
  imageUrl: string;
  placement: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductImage {
  id: number;
  productId: number;
  url: string;
  altText: string;
  isThumbnail?: boolean;
  isFeatured?: boolean;
  sortOrder: number;
}

export interface ProductVariant {
  id: number;
  productId: number;
  label: string;
  size: string;
  color: string;
  weight: string;
  sku: string;
  price: number;
  discountPrice: number | null;
  stockQty: number;
  imageUrl?: string;
}

export interface ProductItem {
  id: number;
  nameEn: string;
  nameBn: string;
  slug: string;
  sku: string;
  descriptionEn: string;
  descriptionBn: string;
  specifications: Array<{ key: string; value: string }>;
  regularPrice: number;
  discountPrice: number | null;
  stockQty: number;
  weight: string;
  categoryId: number;
  categoryNameEn?: string;
  categoryNameBn?: string;
  categorySlug?: string;
  brandId: number | null;
  brandName?: string;
  brandLogoUrl?: string;
  isAvailable: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isFlashSale: boolean;
  isCombo: boolean;
  seoTitle: string;
  seoDescription: string;
  ratingAvg: string;
  reviewCount: number;
  images: ProductImage[];
  variants: ProductVariant[];
}

export interface ReviewItem {
  id: number;
  productId: number;
  productName?: string;
  reviewerName: string;
  rating: number;
  comment: string;
  isVerifiedPurchase: boolean;
  isApproved: boolean;
  createdAt: string;
}

export interface CartItemView {
  id: number;
  productId: number;
  variantId: number | null;
  quantity: number;
  nameEn: string;
  nameBn: string;
  slug: string;
  sku: string;
  variantLabel: string;
  unitPrice: number;
  regularPrice: number;
  stockQty: number;
  imageUrl: string;
  lineTotal: number;
}

export interface UserContext {
  id: number;
  uid: string;
  email: string;
  roleId: number;
  roleName: string;
  permissions: string[];
  isBlocked: boolean;
  fullName: string;
  phone: string;
  avatarUrl?: string;
  preferredLang?: Lang;
}

export interface AddressItem {
  id: number;
  label: string;
  fullName: string;
  phone: string;
  district: string;
  area: string;
  fullAddress: string;
  isDefault: boolean;
}

export interface OrderItemView {
  id: number;
  productId: number | null;
  productName: string;
  variantLabel: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  imageUrl: string;
}

export interface PaymentMethodItem {
  id: number;
  name: string;
  slug: string;
  provider: string;
  logoUrl: string;
  logoSize: 'sm' | 'md' | 'lg' | string;
  description: string;
  accountNumber: string;
  merchantNumber: string;
  accountType: string;
  bankName: string;
  accountHolderName: string;
  branchName: string;
  routingNumber: string;
  instructions: string;
  requiresTransactionId: boolean;
  requiresSenderNumber: boolean;
  requiresPaymentProof: boolean;
  processingType: 'manual' | 'automatic' | 'cod' | string;
  isActive: boolean;
  displayOrder: number;
  gatewayConfigured?: boolean;
  gatewayMode?: 'live' | 'demo_unconfigured' | 'manual' | 'cod';
  gatewayNotice?: string;
}

export interface PaymentTransactionItem {
  id: number;
  orderId: number;
  orderNumber?: string;
  customerName?: string;
  customerPhone?: string;
  paymentMethodId: number | null;
  paymentMethodName: string;
  transactionId: string;
  senderNumber: string;
  amount: number;
  paymentProofUrl: string;
  paymentStatus: string;
  adminNotes: string;
  verifiedBy: number | null;
  verifiedByEmail?: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

export interface OrderView {
  id: number;
  orderNumber: string;
  customerName: string;
  phone: string;
  email: string;
  district: string;
  area: string;
  fullAddress: string;
  deliveryZone: string;
  deliveryCharge: number;
  subtotal: number;
  discountAmount: number;
  couponCode: string;
  totalAmount: number;
  paymentMethod: string;
  paymentMethodId?: number | null;
  paymentMethodName?: string;
  paymentStatus: string;
  orderStatus: string;
  orderNotes: string;
  createdAt: string;
  items?: OrderItemView[];
  payment?: {
    transactionId: string;
    mode: string;
    status: string;
    method: string;
    senderNumber?: string;
    paymentProofUrl?: string;
  } | null;
}

export interface CouponItem {
  id: number;
  code: string;
  discountType: string;
  discountValue: number;
  minOrderAmount: number;
  maxUsage: number | null;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
}

export interface BootstrapPayload {
  site: SiteSettings;
  shipping: ShippingSettings;
  homepage: HomepageSettings;
  productPage?: ProductPageSettings;
  gateways: PaymentGatewayInfo[];
  paymentMethods: PaymentMethodItem[];
  banners: BannerItem[];
  categories: CategoryItem[];
  brands: BrandItem[];
}
