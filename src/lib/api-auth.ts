import { createHash } from 'crypto';
import { prisma } from './prisma';
import { hasPermission } from './auth';

export async function apiUser(req: Request) {
  const auth = req.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const row = await prisma.apiToken.findUnique({ where: { tokenHash }, include: { user: { include: { groups: { include: { group: true } } } } } });
  if (!row || row.user.deletedAt || !row.user.activated) return null;
  if (row.expiresAt && row.expiresAt < new Date()) return null;
  // The owner must still hold self.api_tokens: revoking that permission kills
  // existing tokens too, including any minted before token creation was gated.
  // (Superadmins bypass via hasPermission, as everywhere else.)
  if (!hasPermission(row.user, 'self.api_tokens')) return null;
  await prisma.apiToken.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } }).catch(() => null);
  return row.user;
}

export function unauthorized() {
  return Response.json({ status: 'error', messages: 'Unauthorized' }, { status: 401 });
}

export function forbidden() {
  return Response.json({ status: 'error', messages: 'Forbidden: missing permission' }, { status: 403 });
}

/** True if the API user holds the given module permission (superadmin bypasses, as in the web UI). */
export function apiCan(user: { role: string; groups?: { group: { permissions: unknown } }[] }, key: string): boolean {
  return hasPermission(user, key);
}

/** Admin = superadmin/admin role or the 'admin' permission. Required for role assignment via the API. */
export function apiIsAdmin(user: { role: string; groups?: { group: { permissions: unknown } }[] }): boolean {
  return user.role === 'superadmin' || user.role === 'admin' || hasPermission(user, 'admin');
}
