import type { Request, Response, NextFunction } from 'express';
import { eq, and } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateFirebaseUser, getUserById, verifySessionToken } from '../db/users.ts';
import { db } from '../db/index.ts';
import { businesses } from '../db/schema.ts';

export interface AuthUser {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: string;
  preferredLanguage: string;
}

export interface AuthRequest extends Request {
  authUser?: AuthUser;
  business?: typeof businesses.$inferSelect;
}

export async function authenticateRequest(req: AuthRequest): Promise<AuthUser | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  // 1. Check custom signed session token
  if (token.startsWith('aabe.')) {
    const verified = verifySessionToken(token);
    if (!verified) return null;
    const dbUser = await getUserById(verified.userId);
    if (!dbUser) return null;
    return {
      id: dbUser.id,
      uid: dbUser.uid,
      email: dbUser.email,
      name: dbUser.name,
      role: dbUser.role,
      preferredLanguage: dbUser.preferredLanguage,
    };
  }

  // 2. Check Firebase ID token
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email || `${decoded.uid}@firebase.local`;
    const dbUser = await getOrCreateFirebaseUser(decoded.uid, email, decoded.name);
    return {
      id: dbUser.id,
      uid: dbUser.uid,
      email: dbUser.email,
      name: dbUser.name,
      role: dbUser.role,
      preferredLanguage: dbUser.preferredLanguage,
    };
  } catch {
    return null;
  }
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = await authenticateRequest(req);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }
    req.authUser = user;
    next();
  } catch (error) {
    console.error('Auth verification error:', error);
    return res.status(401).json({ error: 'Invalid or expired session.' });
  }
};

export const requireBusinessAccess = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const businessIdParam = req.params.businessId || req.body?.businessId || req.query?.businessId;
    const businessId = Number(businessIdParam);
    if (!businessId || Number.isNaN(businessId)) {
      return res.status(400).json({ error: 'Valid businessId is required.' });
    }

    const rows = await db.select().from(businesses).where(eq(businesses.id, businessId)).limit(1);
    const business = rows[0];
    if (!business) {
      return res.status(404).json({ error: 'Business workspace not found.' });
    }

    // Demo sandbox businesses can be explored without registration
    if (business.isDemo) {
      const maybeUser = await authenticateRequest(req);
      if (maybeUser) req.authUser = maybeUser;
      req.business = business;
      return next();
    }

    // Real businesses strictly enforce authenticated owner isolation
    const user = await authenticateRequest(req);
    if (!user) {
      return res.status(401).json({ error: 'Please sign in to access this business.' });
    }

    const ownedRows = await db
      .select()
      .from(businesses)
      .where(and(eq(businesses.id, businessId), eq(businesses.ownerId, user.id)))
      .limit(1);

    if (!ownedRows[0]) {
      return res.status(403).json({ error: 'You do not have permission to access this business.' });
    }

    req.authUser = user;
    req.business = ownedRows[0];
    next();
  } catch (error) {
    console.error('Business access check failed:', error);
    return res.status(500).json({ error: 'Failed to verify business workspace access.' });
  }
};
