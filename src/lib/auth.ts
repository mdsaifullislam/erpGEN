import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { prisma } from './prisma';

export const SESSION_COOKIE = 'erpgen_session';

let cachedSecret: Uint8Array | null = null;

/**
 * Resolve the session signing secret lazily (so `next build` does not need it).
 * In production a missing/short SESSION_SECRET is fatal: falling back to a
 * known value would let anyone forge a superadmin session.
 */
export function getSessionSecret(): Uint8Array {
  if (cachedSecret) return cachedSecret;
  const value = process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === 'production') {
    if (!value || value.length < 32) {
      throw new Error('SESSION_SECRET must be set to at least 32 characters in production');
    }
    cachedSecret = new TextEncoder().encode(value);
  } else {
    cachedSecret = new TextEncoder().encode(value || 'dev-secret-change-me');
  }
  return cachedSecret;
}

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export async function createSession(userId: number) {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getSessionSecret());
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function getSessionUserId(): Promise<number | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSessionSecret());
    return typeof payload.uid === 'number' ? payload.uid : null;
  } catch {
    return null;
  }
}

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

export async function getCurrentUser() {
  const uid = await getSessionUserId();
  if (!uid) return null;
  const user = await prisma.user.findFirst({
    where: { id: uid, deletedAt: null, activated: true },
    include: { groups: { include: { group: true } }, department: true, location: true, company: true },
  });
  return user;
}

const MODULE_ACTIONS = ['view', 'create', 'edit', 'delete', 'checkout', 'checkin', 'audit', 'manage'];

/** Expand legacy/aggregate permission keys (e.g. "licenses.manage", "assets.update") into granular keys. */
export function expandPermissions(raw: string[]): string[] {
  const out = new Set<string>();
  for (const p of raw) {
    out.add(p);
    if (p === 'assets.update') out.add('assets.edit');
    if (p === 'people.manage' || p === 'people.view') {
      const mod = 'users';
      for (const a of MODULE_ACTIONS) out.add(`${mod}.${a}`);
    }
    if (p.endsWith('.manage')) {
      const mod = p.slice(0, -'.manage'.length);
      for (const a of MODULE_ACTIONS) out.add(`${mod}.${a}`);
    }
  }
  return [...out];
}

export function userPermissions(user: { role: string; groups?: { group: { permissions: unknown } }[] }): string[] {
  if (!user) return [];
  if (user.role === 'superadmin') return ['*'];
  const raw: string[] = [];
  if (user.role === 'admin') raw.push('admin');
  for (const gu of user.groups ?? []) {
    const list = gu.group.permissions;
    if (Array.isArray(list)) for (const p of list) if (typeof p === 'string') raw.push(p);
  }
  return expandPermissions(raw);
}

export function hasPermission(user: { role: string; groups?: { group: { permissions: unknown } }[] } | null, key: string): boolean {
  if (!user) return false;
  if (user.role === 'superadmin') return true;
  const perms = userPermissions(user);
  // The "admin" key grants the admin hub + settings + reports + import, NOT every module action.
  if (perms.includes('admin') && (key.startsWith('settings.') || key === 'admin' || key === 'reports.view' || key === 'import.run')) return true;
  return perms.includes(key);
}

/** Throws if the current user lacks the permission. Returns the user. */
export async function requirePermission(key: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  if (!hasPermission(user, key)) throw new Error(`Missing permission: ${key}`);
  return user;
}

export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  if (user.role !== 'superadmin' && !userPermissions(user).includes('admin')) throw new Error('Admin only');
  return user;
}
