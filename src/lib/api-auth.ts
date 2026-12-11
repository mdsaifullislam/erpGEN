import { createHash } from 'crypto';
import { prisma } from './prisma';
import { getSetting } from './settings';

export async function apiUser(req: Request) {
  const auth = req.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const row = await prisma.apiToken.findUnique({ where: { tokenHash }, include: { user: true } });
  if (!row || row.user.deletedAt || !row.user.activated) return null;
  if (row.expiresAt && row.expiresAt < new Date()) return null;
  if (!(row.user.twoFactorEnabled && row.user.twoFactorSecret)
    && (await getSetting('two_factor_setting').catch(() => 'optional')) === 'required') return null;
  await prisma.apiToken.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } }).catch(() => null);
  return row.user;
}

export function unauthorized() {
  return Response.json({ status: 'error', messages: 'Unauthorized' }, { status: 401 });
}
