import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { userPreferences, users } from '../db/schema.ts';

const INITIAL_ADMIN_EMAIL = 'eagleath79083@gmail.com';

export interface AuthRequest extends Request {
  user?: DecodedIdToken & { role?: 'user' | 'admin' };
}

export async function getOrCreateDbUser(decoded: DecodedIdToken) {
  const email = (decoded.email ?? `${decoded.uid}@user.local`).toLowerCase();
  const displayName = decoded.name || email.split('@')[0] || 'Techverse Member';
  const defaultRole: 'user' | 'admin' = email === INITIAL_ADMIN_EMAIL ? 'admin' : 'user';

  try {
    const existing = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
    if (existing.length > 0) {
      // Ensure initial admin owner retains admin role if email matches
      if (email === INITIAL_ADMIN_EMAIL && existing[0].role !== 'admin') {
        const updated = await db
          .update(users)
          .set({ role: 'admin', email })
          .where(eq(users.uid, decoded.uid))
          .returning();
        return updated[0];
      }
      return existing[0];
    }

    const inserted = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email,
        name: displayName,
        role: defaultRole,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();

    await db
      .insert(userPreferences)
      .values({
        userUid: decoded.uid,
        defaultBudgetInr: 70000,
        preferredBrands: [],
        primaryUsage: 'gaming',
        theme: 'dark',
      })
      .onConflictDoNothing();

    return inserted[0];
  } catch (error) {
    console.error('Database user synchronization failed:', error);
    throw new Error('Unable to synchronize user profile.', { cause: error });
  }
}

export async function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.slice(7).trim();
  if (!token) return next();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const dbUser = await getOrCreateDbUser(decoded);
    req.user = { ...decoded, role: dbUser.role === 'admin' ? 'admin' : 'user' };
  } catch {
    // Unverified optional token treated as anonymous visitor
  }
  next();
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in with Google.' });
  }
  const token = authHeader.slice(7).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const dbUser = await getOrCreateDbUser(decoded);
    req.user = { ...decoded, role: dbUser.role === 'admin' ? 'admin' : 'user' };
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired session token.' });
  }
}

export async function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  await requireAuth(req, res, () => {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ error: 'Administrator privileges required to access this endpoint.' });
    }
    next();
  });
}
