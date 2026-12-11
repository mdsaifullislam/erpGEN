import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { prisma } from './prisma';

export const SESSION_COOKIE = 'erpgen_session';
const secret = new TextEncoder().encode(process.env.SESSION_SECRET || 'dev-secret-change-me');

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
    .sign(secret);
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
    const { payload } = await jwtVerify(token, secret);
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

/** View permission for every data module — for cross-module pages (dashboard, search, calendar). */
export const MODULE_VIEW_PERMISSIONS = [
  'assets.view', 'licenses.view', 'accessories.view', 'components.view',
  'consumables.view', 'users.view', 'kits.view', 'maintenances.view', 'reports.view',
];

/** Throws unless the current user holds at least one of the permissions. Returns the user. */
export async function requireAnyPermission(keys: string[]) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  if (!keys.some((k) => hasPermission(user, k))) throw new Error(`Missing permission: one of ${keys.join(', ')}`);
  return user;
}

export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  if (user.role !== 'superadmin' && !userPermissions(user).includes('admin')) throw new Error('Admin only');
  return user;
}
