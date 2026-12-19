import crypto from 'node:crypto';

export type PaymentMethodKey = 'cod' | 'bkash' | 'nagad' | 'card';

export interface GatewayStatus {
  method: PaymentMethodKey;
  label: string;
  configured: boolean;
  mode: 'live' | 'demo_unconfigured' | 'cod';
  enabledByAdmin: boolean;
  notice?: string;
}

export function generateTransactionId(method: string): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `RB-${method.toUpperCase()}-${stamp}-${rand}`;
}

export function isBkashConfigured(): boolean {
  return Boolean(
    process.env['BKASH_APP_KEY'] &&
      process.env['BKASH_APP_SECRET'] &&
      process.env['BKASH_USERNAME'] &&
      process.env['BKASH_PASSWORD'],
  );
}

export function isNagadConfigured(): boolean {
  return Boolean(
    process.env['NAGAD_MERCHANT_ID'] &&
      process.env['NAGAD_MERCHANT_PRIVATE_KEY'] &&
      process.env['NAGAD_PG_PUBLIC_KEY'],
  );
}

export function isCardConfigured(): boolean {
  return Boolean(
    process.env['SSLCOMMERZ_STORE_ID'] &&
      process.env['SSLCOMMERZ_STORE_PASSWORD'],
  );
}

export function getGatewayCapabilities(enabledMap: Record<string, boolean>): GatewayStatus[] {
  return [
    {
      method: 'cod',
      label: 'Cash on Delivery (COD)',
      configured: true,
      mode: 'cod',
      enabledByAdmin: enabledMap.cod !== false,
    },
    {
      method: 'bkash',
      label: 'bKash',
      configured: isBkashConfigured(),
      mode: isBkashConfigured() ? 'live' : 'demo_unconfigured',
      enabledByAdmin: enabledMap.bkash !== false,
      notice: isBkashConfigured()
        ? undefined
        : 'Demo mode: live bKash merchant credentials are not configured on the server.',
    },
    {
      method: 'nagad',
      label: 'Nagad',
      configured: isNagadConfigured(),
      mode: isNagadConfigured() ? 'live' : 'demo_unconfigured',
      enabledByAdmin: enabledMap.nagad !== false,
      notice: isNagadConfigured()
        ? undefined
        : 'Demo mode: live Nagad merchant credentials are not configured on the server.',
    },
    {
      method: 'card',
      label: 'Debit / Credit Card (SSLCommerz)',
      configured: isCardConfigured(),
      mode: isCardConfigured() ? 'live' : 'demo_unconfigured',
      enabledByAdmin: enabledMap.card !== false,
      notice: isCardConfigured()
        ? undefined
        : 'Demo mode: live card gateway credentials are not configured on the server.',
    },
  ];
}

export interface GatewayInitResult {
  mode: 'live' | 'demo_unconfigured' | 'cod';
  gatewayPaymentId: string;
  redirectUrl: string | null;
  status: 'Pending' | 'Failed';
  message: string;
  raw: Record<string, unknown>;
}

export async function initiateServerPayment(params: {
  method: PaymentMethodKey;
  amount: number;
  orderNumber: string;
  transactionId: string;
  customerName: string;
  phone: string;
  email: string;
  address: string;
  district: string;
  callbackBaseUrl: string;
}): Promise<GatewayInitResult> {
  if (params.method === 'cod') {
    return {
      mode: 'cod',
      gatewayPaymentId: '',
      redirectUrl: null,
      status: 'Pending',
      message: 'Cash on Delivery order confirmed. Please pay upon delivery.',
      raw: { method: 'cod' },
    };
  }

  if (params.method === 'bkash') {
    if (!isBkashConfigured()) {
      return {
        mode: 'demo_unconfigured',
        gatewayPaymentId: `DEMO-BKASH-${params.transactionId}`,
        redirectUrl: null,
        status: 'Pending',
        message:
          'Test/Demo mode active: bKash merchant credentials are not set on the server. Payment remains Pending and cannot be marked as a real live charge.',
        raw: { demo: true, reason: 'missing_bkash_env_credentials' },
      };
    }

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
    if (!idToken) {
      return {
        mode: 'live',
        gatewayPaymentId: '',
        redirectUrl: null,
        status: 'Failed',
        message: 'Could not authenticate with bKash merchant API.',
        raw: tokenJson,
      };
    }

    const createRes = await fetch(`${baseUrl}/tokenized/checkout/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: idToken,
        'X-APP-Key': process.env['BKASH_APP_KEY']!,
      },
      body: JSON.stringify({
        mode: '0011',
        payerReference: params.phone,
        callbackURL: `${params.callbackBaseUrl}/api/payments/callback/bkash?tx=${encodeURIComponent(params.transactionId)}`,
        amount: String(params.amount),
        currency: 'BDT',
        intent: 'sale',
        merchantInvoiceNumber: params.orderNumber,
      }),
    });
    const createJson = (await createRes.json()) as Record<string, unknown>;
    const bkashURL = String(createJson.bkashURL ?? '');
    const paymentID = String(createJson.paymentID ?? '');
    return {
      mode: 'live',
      gatewayPaymentId: paymentID,
      redirectUrl: bkashURL || null,
      status: bkashURL ? 'Pending' : 'Failed',
      message: bkashURL ? 'Redirecting to bKash checkout.' : 'bKash checkout initialization failed.',
      raw: createJson,
    };
  }

  if (params.method === 'nagad') {
    if (!isNagadConfigured()) {
      return {
        mode: 'demo_unconfigured',
        gatewayPaymentId: `DEMO-NAGAD-${params.transactionId}`,
        redirectUrl: null,
        status: 'Pending',
        message:
          'Test/Demo mode active: Nagad merchant credentials are not set on the server. Payment remains Pending and cannot be marked as a real live charge.',
        raw: { demo: true, reason: 'missing_nagad_env_credentials' },
      };
    }
    return {
      mode: 'live',
      gatewayPaymentId: '',
      redirectUrl: null,
      status: 'Pending',
      message: 'Nagad merchant credentials detected. Server verification awaits Nagad PGW callback.',
      raw: { merchantIdPresent: true },
    };
  }

  // Debit/Credit Card via SSLCommerz
  if (!isCardConfigured()) {
    return {
      mode: 'demo_unconfigured',
      gatewayPaymentId: `DEMO-CARD-${params.transactionId}`,
      redirectUrl: null,
      status: 'Pending',
      message:
        'Test/Demo mode active: SSLCommerz merchant credentials are not set on the server. Payment remains Pending and cannot be marked as a real live charge.',
      raw: { demo: true, reason: 'missing_sslcommerz_env_credentials' },
    };
  }

  const isLive = process.env['SSLCOMMERZ_IS_LIVE'] === 'true';
  const endpoint = isLive
    ? 'https://securepay.sslcommerz.com/gwprocess/v4/api.php'
    : 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php';

  const body = new URLSearchParams({
    store_id: process.env['SSLCOMMERZ_STORE_ID']!,
    store_passwd: process.env['SSLCOMMERZ_STORE_PASSWORD']!,
    total_amount: String(params.amount),
    currency: 'BDT',
    tran_id: params.transactionId,
    success_url: `${params.callbackBaseUrl}/api/payments/callback/card?status=success&tx=${encodeURIComponent(params.transactionId)}`,
    fail_url: `${params.callbackBaseUrl}/api/payments/callback/card?status=fail&tx=${encodeURIComponent(params.transactionId)}`,
    cancel_url: `${params.callbackBaseUrl}/api/payments/callback/card?status=cancel&tx=${encodeURIComponent(params.transactionId)}`,
    ipn_url: `${params.callbackBaseUrl}/api/payments/callback/card?tx=${encodeURIComponent(params.transactionId)}`,
    cus_name: params.customerName,
    cus_email: params.email || 'customer@rajinbazar.com.bd',
    cus_add1: params.address,
    cus_city: params.district,
    cus_country: 'Bangladesh',
    cus_phone: params.phone,
    shipping_method: 'Courier',
    product_name: `Order ${params.orderNumber}`,
    product_category: 'Groceries',
    product_profile: 'physical-goods',
  });

  const resp = await fetch(endpoint, { method: 'POST', body });
  const json = (await resp.json()) as Record<string, unknown>;
  const gatewayUrl = String(json.GatewayPageURL ?? '');
  return {
    mode: 'live',
    gatewayPaymentId: String(json.sessionkey ?? ''),
    redirectUrl: gatewayUrl || null,
    status: gatewayUrl ? 'Pending' : 'Failed',
    message: gatewayUrl
      ? 'Redirecting to card payment gateway.'
      : 'Card gateway initialization failed.',
    raw: json,
  };
}
