import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq, sql } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { profiles, roles, users } from '../db/schema.ts';

export interface DbUserContext {
  id: number;
  uid: string;
  email: string;
  roleId: number;
  roleName: string;
  permissions: string[];
  isBlocked: boolean;
  fullName: string;
  phone: string;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  appUser?: DbUserContext;
}

const DEFAULT_ROLES = [
  {
    name: 'super_admin',
    description: 'Full access to store, users, payments, and settings',
    permissions: ['*'],
  },
  {
    name: 'admin',
    description: 'Manage catalog, orders, customers, marketing, and settings',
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
    description: 'Manage orders, products, and customer support',
    permissions: ['dashboard', 'products', 'orders', 'reviews'],
  },
  {
    name: 'customer',
    description: 'Storefront customer account',
    permissions: [],
  },
];

export async function ensureDefaultRoles() {
  for (const r of DEFAULT_ROLES) {
    await db
      .insert(roles)
      .values(r)
      .onConflictDoNothing({ target: roles.name });
  }
}

export function getBootstrapAdminEmails(): Set<string> {
  const raw = process.env['ADMIN_EMAILS'] ?? '';
  const list = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set(list);
}

export async function syncFirebaseUserToDb(
  decoded: DecodedIdToken,
): Promise<DbUserContext> {
  await ensureDefaultRoles();

  const email = (decoded.email ?? '').toLowerCase();
  const displayName = decoded.name ?? (email ? email.split('@')[0] : 'Customer');
  const avatarUrl = decoded.picture ?? '';

  const allRoles = await db.select().from(roles);
  const roleByName = new Map(allRoles.map((r) => [r.name, r]));
  const customerRole = roleByName.get('customer')!;
  const superAdminRole = roleByName.get('super_admin')!;

  const adminEmails = getBootstrapAdminEmails();
  const isEnvAdmin = email && adminEmails.has(email);

  const existing = await db
    .select()
    .from(users)
    .where(eq(users.uid, decoded.uid))
    .limit(1);

  let userRow = existing[0];

  if (!userRow) {
    // Check if there are zero super_admins yet so the very first authenticated user can become admin only if configured via ADMIN_EMAILS or when no admin exists
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.roleId, superAdminRole.id));

    const shouldBeSuperAdmin = isEnvAdmin || (adminEmails.size === 0 && count === 0);
    const assignedRoleId = shouldBeSuperAdmin ? superAdminRole.id : customerRole.id;

    const inserted = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email: email || `${decoded.uid}@user.local`,
        roleId: assignedRoleId,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: email || `${decoded.uid}@user.local`, updatedAt: new Date() },
      })
      .returning();
    userRow = inserted[0];
  } else if (isEnvAdmin && userRow.roleId !== superAdminRole.id) {
    const updated = await db
      .update(users)
      .set({ roleId: superAdminRole.id, updatedAt: new Date() })
      .where(eq(users.id, userRow.id))
      .returning();
    userRow = updated[0];
  }

  // Ensure profile exists
  const existingProfile = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userRow.id))
    .limit(1);

  let profileRow = existingProfile[0];
  if (!profileRow) {
    const insertedProf = await db
      .insert(profiles)
      .values({
        userId: userRow.id,
        fullName: displayName,
        avatarUrl,
      })
      .onConflictDoNothing({ target: profiles.userId })
      .returning();
    profileRow =
      insertedProf[0] ??
      (await db.select().from(profiles).where(eq(profiles.userId, userRow.id)).limit(1))[0];
  }

  const matchedRole = allRoles.find((r) => r.id === userRow.roleId) ?? customerRole;

  return {
    id: userRow.id,
    uid: userRow.uid,
    email: userRow.email,
    roleId: userRow.roleId,
    roleName: matchedRole.name,
    permissions: Array.isArray(matchedRole.permissions) ? matchedRole.permissions : [],
    isBlocked: userRow.isBlocked,
    fullName: profileRow?.fullName || displayName,
    phone: profileRow?.phone || '',
  };
}

async function extractUser(req: AuthRequest): Promise<DbUserContext | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  const decoded = await adminAuth.verifyIdToken(token);
  req.firebaseUser = decoded;
  const appUser = await syncFirebaseUserToDb(decoded);
  req.appUser = appUser;
  return appUser;
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    await extractUser(req);
  } catch (err) {
    console.warn('Optional auth token ignored:', err instanceof Error ? err.message : err);
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const appUser = await extractUser(req);
    if (!appUser) {
      res.status(401).json({ error: 'Please sign in to continue.' });
      return;
    }
    if (appUser.isBlocked) {
      res.status(403).json({ error: 'Your account has been suspended. Please contact support.' });
      return;
    }
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  const roleName = req.appUser?.roleName;
  if (!roleName || !['super_admin', 'admin', 'staff'].includes(roleName)) {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  next();
};

export const requirePermission = (permission: string) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const user = req.appUser;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (user.roleName === 'super_admin' || user.permissions.includes('*')) {
      next();
      return;
    }
    if (['admin', 'staff'].includes(user.roleName) && user.permissions.includes(permission)) {
      next();
      return;
    }
    res.status(403).json({ error: `Permission denied for ${permission}.` });
  };
};
