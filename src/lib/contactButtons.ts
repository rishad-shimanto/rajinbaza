export type WhatsAppIconName =
  | 'whatsapp'
  | 'message-circle'
  | 'message-square'
  | 'send'
  | 'none';

export type CallIconName =
  | 'phone'
  | 'phone-call'
  | 'phone-forwarded'
  | 'headset'
  | 'none';

export const DEFAULT_COUNTRY_CODE = '+880';

export const DEFAULT_WHATSAPP_MESSAGE_TEMPLATE = [
  'Hello, I want to order this product.',
  '',
  'Product Name: {product_name}',
  'Product Price: {product_price}',
  'Quantity: {quantity}',
  'Product Link: {product_link}',
  '',
  'Please confirm my order.',
].join('\n');

export const WHATSAPP_ICON_OPTIONS: Array<{ value: WhatsAppIconName; label: string }> = [
  { value: 'whatsapp', label: 'WhatsApp Brand Icon' },
  { value: 'message-circle', label: 'Message Bubble' },
  { value: 'message-square', label: 'Chat Square' },
  { value: 'send', label: 'Paper Plane (Send)' },
  { value: 'none', label: 'No Icon' },
];

export const CALL_ICON_OPTIONS: Array<{ value: CallIconName; label: string }> = [
  { value: 'phone', label: 'Phone Handset' },
  { value: 'phone-call', label: 'Ringing Phone' },
  { value: 'phone-forwarded', label: 'Forwarded Call' },
  { value: 'headset', label: 'Support Headset' },
  { value: 'none', label: 'No Icon' },
];

export function isValidCountryCode(value?: string | null): boolean {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return true;
  return /^\+?\d{1,4}$/.test(trimmed);
}

export function normalizeCountryCode(value?: string | null): string {
  const digits = (value ?? '').replace(/\D+/g, '');
  if (!digits) return '';
  return `+${digits.slice(0, 4)}`;
}

export function isValidPhoneNumber(value?: string | null): boolean {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return true; // empty means unconfigured / hidden
  if (!/^\+?[\d\s\-()]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D+/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function formatWhatsAppDigits(
  rawNumber?: string | null,
  countryCode: string = DEFAULT_COUNTRY_CODE,
): string {
  const trimmed = (rawNumber ?? '').trim();
  if (!trimmed) return '';
  if (!isValidPhoneNumber(trimmed)) return '';

  const numDigits = trimmed.replace(/\D+/g, '');
  const ccDigits = (countryCode ?? '').replace(/\D+/g, '');

  if (trimmed.startsWith('+')) {
    return numDigits;
  }
  if (ccDigits && numDigits.startsWith(ccDigits) && numDigits.length > ccDigits.length + 5) {
    return numDigits;
  }
  if (ccDigits) {
    const localDigits = numDigits.replace(/^0+/, '');
    return `${ccDigits}${localDigits}`;
  }
  return numDigits;
}

export function formatTelHref(
  rawNumber?: string | null,
  countryCode: string = DEFAULT_COUNTRY_CODE,
): string {
  const trimmed = (rawNumber ?? '').trim();
  if (!trimmed) return '';
  if (!isValidPhoneNumber(trimmed)) return '';

  const numDigits = trimmed.replace(/\D+/g, '');
  const ccDigits = (countryCode ?? '').replace(/\D+/g, '');

  if (trimmed.startsWith('+')) {
    return `tel:+${numDigits}`;
  }
  if (ccDigits && numDigits.startsWith(ccDigits) && numDigits.length > ccDigits.length + 5) {
    return `tel:+${numDigits}`;
  }
  if (ccDigits && numDigits.startsWith('0')) {
    return `tel:+${ccDigits}${numDigits.replace(/^0+/, '')}`;
  }
  return `tel:${numDigits}`;
}

export function buildWhatsAppOrderMessage(
  template: string | undefined,
  vars: {
    productName: string;
    productPrice: string;
    quantity: number | string;
    productLink: string;
    total?: string;
  },
): string {
  const base = (template && template.trim().length > 0)
    ? template
    : DEFAULT_WHATSAPP_MESSAGE_TEMPLATE;
  return base
    .replaceAll('{product_name}', vars.productName)
    .replaceAll('{product_price}', vars.productPrice)
    .replaceAll('{quantity}', String(vars.quantity))
    .replaceAll('{product_link}', vars.productLink)
    .replaceAll('{total}', vars.total ?? '');
}

export function buildWhatsAppHref(
  rawNumber?: string | null,
  countryCode: string = DEFAULT_COUNTRY_CODE,
  message?: string,
): string {
  const digits = formatWhatsAppDigits(rawNumber, countryCode);
  if (!digits) return '';
  if (message && message.trim().length > 0) {
    return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  }
  return `https://wa.me/${digits}`;
}
