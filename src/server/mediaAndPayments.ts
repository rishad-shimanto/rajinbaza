import { Router } from 'express';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  mediaAssets,
  notifications,
  orders,
  paymentMethods,
  payments,
  paymentTransactions,
  users,
} from '../db/schema.ts';
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
  type AuthRequest,
} from '../middleware/auth.ts';
import {
  isBkashConfigured,
  isCardConfigured,
  isNagadConfigured,
} from '../lib/payments.ts';
import { sanitizeSlug } from './helpers.ts';

const ALLOWED_BUCKETS = new Set(['product-images', 'payment-logos', 'payment-proofs', 'brand-logos']);
const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_DECODED_BYTES = 3 * 1024 * 1024; // 3 MB max stored per image

function detectImageMimeFromBytes(buf: Buffer): string | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function enrichPaymentMethod(pm: typeof paymentMethods.$inferSelect) {
  let gatewayConfigured = true;
  let gatewayMode: 'live' | 'demo_unconfigured' | 'manual' | 'cod' = 'manual';
  let gatewayNotice: string | undefined;

  if (pm.processingType === 'cod' || pm.provider === 'cod') {
    gatewayMode = 'cod';
    gatewayConfigured = true;
  } else if (pm.processingType === 'automatic') {
    if (pm.provider === 'bkash') {
      gatewayConfigured = isBkashConfigured();
      gatewayMode = gatewayConfigured ? 'live' : 'demo_unconfigured';
      if (!gatewayConfigured) {
        gatewayNotice =
          'Automatic bKash gateway credentials are not set on the server. Payment will stay Pending until verified or live credentials are added.';
      }
    } else if (pm.provider === 'nagad') {
      gatewayConfigured = isNagadConfigured();
      gatewayMode = gatewayConfigured ? 'live' : 'demo_unconfigured';
      if (!gatewayConfigured) {
        gatewayNotice =
          'Automatic Nagad gateway credentials are not set on the server. Payment will stay Pending until verified or live credentials are added.';
      }
    } else if (pm.provider === 'card') {
      gatewayConfigured = isCardConfigured();
      gatewayMode = gatewayConfigured ? 'live' : 'demo_unconfigured';
      if (!gatewayConfigured) {
        gatewayNotice =
          'Automatic card gateway (SSLCommerz) credentials are not set on the server. Payment will stay Pending until verified or live credentials are added.';
      }
    } else {
      gatewayConfigured = false;
      gatewayMode = 'demo_unconfigured';
      gatewayNotice =
        'No live API integration configured for this automatic provider yet. Switch to Manual or configure provider credentials.';
    }
  } else {
    gatewayMode = 'manual';
    gatewayConfigured = true;
  }

  return {
    ...pm,
    gatewayConfigured,
    gatewayMode,
    gatewayNotice,
  };
}

function safeLogoOrAssetUrl(val: unknown): string {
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

export function createMediaAndPaymentsRouter() {
  const router = Router();

  // ==========================================
  // MEDIA STORAGE BUCKETS (PostgreSQL backed)
  // ==========================================

  router.post(
    '/api/uploads/:bucket',
    optionalAuth,
    async (req: AuthRequest, res) => {
      try {
        const bucket = String(req.params.bucket ?? '');
        if (!ALLOWED_BUCKETS.has(bucket)) {
          res.status(400).json({ error: 'Invalid storage bucket.' });
          return;
        }

        // Only authorized admins may upload product images, payment logos & brand logos
        if (bucket === 'product-images' || bucket === 'payment-logos' || bucket === 'brand-logos') {
          if (!req.appUser) {
            res.status(401).json({ error: 'Please sign in as an administrator to upload images.' });
            return;
          }
          if (req.appUser.isBlocked) {
            res.status(403).json({ error: 'Account suspended.' });
            return;
          }
          if (!['super_admin', 'admin', 'staff'].includes(req.appUser.roleName)) {
            res.status(403).json({ error: 'Only authorized administrators can upload store images.' });
            return;
          }
        }

        const parsed = z
          .object({
            filename: z.string().min(1).max(160),
            mimeType: z.string().min(1).max(60),
            dataUrl: z.string().min(20),
          })
          .safeParse(req.body);

        if (!parsed.success) {
          res.status(400).json({ error: 'Invalid image upload payload.' });
          return;
        }

        const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
          parsed.data.dataUrl.trim(),
        );
        if (!match) {
          res.status(400).json({
            error: 'Unsupported image format. Only JPG, JPEG, PNG, and WEBP are allowed.',
          });
          return;
        }

        const base64Body = match[2];
        const buffer = Buffer.from(base64Body, 'base64');
        if (buffer.length === 0 || buffer.length > MAX_DECODED_BYTES) {
          res.status(400).json({
            error: 'Image size must be under 3 MB after optimization.',
          });
          return;
        }

        const detectedMime = detectImageMimeFromBytes(buffer);
        if (!detectedMime || !ALLOWED_MIMES.has(detectedMime)) {
          res.status(400).json({
            error: 'File contents do not match a valid JPG, PNG, or WEBP image.',
          });
          return;
        }

        const safeName = parsed.data.filename
          .replace(/[^a-zA-Z0-9._-]+/g, '-')
          .slice(0, 120);

        const [inserted] = await db
          .insert(mediaAssets)
          .values({
            bucket,
            filename: safeName,
            mimeType: detectedMime,
            sizeBytes: buffer.length,
            dataBase64: base64Body,
            uploadedBy: req.appUser?.id ?? null,
          })
          .returning({
            id: mediaAssets.id,
            bucket: mediaAssets.bucket,
            filename: mediaAssets.filename,
            mimeType: mediaAssets.mimeType,
            sizeBytes: mediaAssets.sizeBytes,
          });

        res.status(201).json({
          ...inserted,
          url: `/api/media/${bucket}/${inserted.id}`,
        });
      } catch (err) {
        console.error('Upload image error:', err);
        res.status(500).json({ error: 'Image upload failed. Please try again.' });
      }
    },
  );

  router.get('/api/media/:bucket/:id', async (req, res) => {
    try {
      const bucket = String(req.params.bucket ?? '');
      const id = Number(req.params.id);
      if (!ALLOWED_BUCKETS.has(bucket) || !Number.isInteger(id) || id <= 0) {
        res.status(404).end();
        return;
      }

      const [asset] = await db
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, id))
        .limit(1);

      if (!asset || asset.bucket !== bucket) {
        res.status(404).end();
        return;
      }

      const buf = Buffer.from(asset.dataBase64, 'base64');
      res.setHeader('Content-Type', asset.mimeType);
      res.setHeader('Content-Length', String(buf.length));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(buf);
    } catch (err) {
      console.error('Serve media error:', err);
      res.status(500).end();
    }
  });

  router.delete(
    '/api/uploads/:bucket/:id',
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const bucket = String(req.params.bucket ?? '');
        const id = Number(req.params.id);
        if (!ALLOWED_BUCKETS.has(bucket) || !Number.isInteger(id) || id <= 0) {
          res.status(400).json({ error: 'Invalid asset identifier.' });
          return;
        }
        await db.delete(mediaAssets).where(eq(mediaAssets.id, id));
        res.json({ ok: true });
      } catch (err) {
        console.error('Delete media error:', err);
        res.status(500).json({ error: 'Could not delete uploaded image.' });
      }
    },
  );

  // ==========================================
  // PUBLIC DYNAMIC PAYMENT METHODS
  // ==========================================

  router.get('/api/payment-methods', async (_req, res) => {
    try {
      const rows = await db
        .select()
        .from(paymentMethods)
        .where(eq(paymentMethods.isActive, true))
        .orderBy(asc(paymentMethods.displayOrder), asc(paymentMethods.id));
      res.json({ paymentMethods: rows.map(enrichPaymentMethod) });
    } catch (err) {
      console.error('Public payment methods error:', err);
      res.status(500).json({ error: 'Failed to load payment methods.' });
    }
  });

  // ==========================================
  // ADMIN PAYMENT METHODS CRUD
  // ==========================================

  const methodSchema = z.object({
    name: z.string().min(2).max(100),
    provider: z
      .enum(['bkash', 'nagad', 'rocket', 'bank_transfer', 'card', 'cod', 'custom'])
      .default('custom'),
    logoUrl: z.string().optional().default(''),
    logoSize: z.enum(['sm', 'md', 'lg']).optional().default('md'),
    description: z.string().max(400).optional().default(''),
    accountNumber: z.string().max(80).optional().default(''),
    merchantNumber: z.string().max(80).optional().default(''),
    accountType: z.string().max(40).optional().default('Personal'),
    bankName: z.string().max(120).optional().default(''),
    accountHolderName: z.string().max(120).optional().default(''),
    branchName: z.string().max(120).optional().default(''),
    routingNumber: z.string().max(60).optional().default(''),
    instructions: z.string().max(2000).optional().default(''),
    requiresTransactionId: z.boolean().optional().default(false),
    requiresSenderNumber: z.boolean().optional().default(false),
    requiresPaymentProof: z.boolean().optional().default(false),
    processingType: z.enum(['manual', 'automatic', 'cod']).optional().default('manual'),
    isActive: z.boolean().optional().default(true),
    displayOrder: z.number().int().min(0).max(999).optional().default(0),
  });

  router.get(
    '/api/admin/payment-methods',
    requireAuth,
    requireAdmin,
    async (_req, res) => {
      try {
        const rows = await db
          .select()
          .from(paymentMethods)
          .orderBy(asc(paymentMethods.displayOrder), asc(paymentMethods.id));
        res.json({ paymentMethods: rows.map(enrichPaymentMethod) });
      } catch (err) {
        console.error('Admin payment methods error:', err);
        res.status(500).json({ error: 'Failed to load payment methods.' });
      }
    },
  );

  router.post(
    '/api/admin/payment-methods',
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const parsed = methodSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({ error: 'Invalid payment method details.' });
          return;
        }
        const slugBase = sanitizeSlug(parsed.data.name, 'payment');
        const [{ count }] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(paymentMethods)
          .where(eq(paymentMethods.slug, slugBase));
        const slug = count > 0 ? `${slugBase}-${Date.now().toString(36)}` : slugBase;

        const [created] = await db
          .insert(paymentMethods)
          .values({
            ...parsed.data,
            slug,
            logoUrl: safeLogoOrAssetUrl(parsed.data.logoUrl),
          })
          .returning();
        res.status(201).json({ paymentMethod: enrichPaymentMethod(created) });
      } catch (err) {
        console.error('Create payment method error:', err);
        res.status(500).json({ error: 'Could not create payment method.' });
      }
    },
  );

  router.patch(
    '/api/admin/payment-methods/:id',
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const id = Number(req.params.id);
        const parsed = methodSchema.partial().safeParse(req.body);
        if (!Number.isInteger(id) || !parsed.success) {
          res.status(400).json({ error: 'Invalid payment method update.' });
          return;
        }
        const update: Record<string, unknown> = {
          ...parsed.data,
          updatedAt: new Date(),
        };
        if (parsed.data.logoUrl !== undefined) {
          update.logoUrl = safeLogoOrAssetUrl(parsed.data.logoUrl);
        }

        const [updated] = await db
          .update(paymentMethods)
          .set(update)
          .where(eq(paymentMethods.id, id))
          .returning();
        if (!updated) {
          res.status(404).json({ error: 'Payment method not found.' });
          return;
        }
        res.json({ paymentMethod: enrichPaymentMethod(updated) });
      } catch (err) {
        console.error('Update payment method error:', err);
        res.status(500).json({ error: 'Failed to update payment method.' });
      }
    },
  );

  router.delete(
    '/api/admin/payment-methods/:id',
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const id = Number(req.params.id);
        await db.delete(paymentMethods).where(eq(paymentMethods.id, id));
        res.json({ ok: true });
      } catch (err) {
        console.error('Delete payment method error:', err);
        res.status(500).json({ error: 'Could not delete payment method.' });
      }
    },
  );

  // ==========================================
  // ADMIN PAYMENT TRANSACTIONS & VERIFICATION
  // ==========================================

  router.get(
    '/api/admin/payment-transactions',
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const statusFilter = String(req.query.status ?? '').trim();
        const rows = await db
          .select({
            id: paymentTransactions.id,
            orderId: paymentTransactions.orderId,
            orderNumber: orders.orderNumber,
            customerName: orders.customerName,
            customerPhone: orders.phone,
            paymentMethodId: paymentTransactions.paymentMethodId,
            paymentMethodName: paymentTransactions.paymentMethodName,
            transactionId: paymentTransactions.transactionId,
            senderNumber: paymentTransactions.senderNumber,
            amount: paymentTransactions.amount,
            paymentProofUrl: paymentTransactions.paymentProofUrl,
            paymentStatus: paymentTransactions.paymentStatus,
            adminNotes: paymentTransactions.adminNotes,
            verifiedBy: paymentTransactions.verifiedBy,
            verifiedByEmail: users.email,
            verifiedAt: paymentTransactions.verifiedAt,
            createdAt: paymentTransactions.createdAt,
          })
          .from(paymentTransactions)
          .innerJoin(orders, eq(paymentTransactions.orderId, orders.id))
          .leftJoin(users, eq(paymentTransactions.verifiedBy, users.id))
          .where(
            statusFilter && statusFilter !== 'all'
              ? eq(paymentTransactions.paymentStatus, statusFilter)
              : undefined,
          )
          .orderBy(desc(paymentTransactions.createdAt));

        res.json({ transactions: rows });
      } catch (err) {
        console.error('Load payment transactions error:', err);
        res.status(500).json({ error: 'Failed to load payment transactions.' });
      }
    },
  );

  router.patch(
    '/api/admin/payment-transactions/:id/verify',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const parsed = z
          .object({
            decision: z.enum(['Approved', 'Rejected']),
            adminNotes: z.string().max(500).optional().default(''),
          })
          .safeParse(req.body);
        if (!Number.isInteger(id) || !parsed.success) {
          res.status(400).json({ error: 'Invalid verification request.' });
          return;
        }

        const [txRow] = await db
          .select()
          .from(paymentTransactions)
          .where(eq(paymentTransactions.id, id))
          .limit(1);
        if (!txRow) {
          res.status(404).json({ error: 'Payment transaction not found.' });
          return;
        }

        const newStatus = parsed.data.decision;
        const orderPaymentStatus = newStatus === 'Approved' ? 'Paid' : 'Rejected';

        const [updatedTx] = await db
          .update(paymentTransactions)
          .set({
            paymentStatus: newStatus,
            adminNotes: parsed.data.adminNotes,
            verifiedBy: req.appUser!.id,
            verifiedAt: new Date(),
          })
          .where(eq(paymentTransactions.id, id))
          .returning();

        const [orderRow] = await db
          .select()
          .from(orders)
          .where(eq(orders.id, txRow.orderId))
          .limit(1);

        if (orderRow) {
          await db
            .update(orders)
            .set({
              paymentStatus: orderPaymentStatus,
              orderStatus:
                newStatus === 'Approved' && orderRow.orderStatus === 'Pending'
                  ? 'Confirmed'
                  : orderRow.orderStatus,
              updatedAt: new Date(),
            })
            .where(eq(orders.id, orderRow.id));

          await db
            .update(payments)
            .set({
              status: orderPaymentStatus,
              verifiedAt: newStatus === 'Approved' ? new Date() : null,
            })
            .where(eq(payments.orderId, orderRow.id));

          if (orderRow.userId) {
            await db.insert(notifications).values({
              userId: orderRow.userId,
              title: `Payment ${newStatus}: ${orderRow.orderNumber}`,
              message:
                newStatus === 'Approved'
                  ? `Your ${txRow.paymentMethodName} payment of ৳${txRow.amount} has been verified and approved.`
                  : `Your ${txRow.paymentMethodName} payment could not be verified. ${parsed.data.adminNotes || 'Please contact support.'}`,
            });
          }
        }

        res.json({ transaction: updatedTx });
      } catch (err) {
        console.error('Verify transaction error:', err);
        res.status(500).json({ error: 'Could not verify payment transaction.' });
      }
    },
  );

  return router;
}
