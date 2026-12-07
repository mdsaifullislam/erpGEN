import { createHash } from 'crypto';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { getSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const token = String(form?.get('token') ?? '');
  const password = String(form?.get('password') ?? '');
  const confirm = String(form?.get('passwordConfirm') ?? '');
  const back = (q: string) => Response.redirect(new URL(`/reset-password?token=${encodeURIComponent(token)}&${q}`, req.url), 303);

  if (!token) return Response.redirect(new URL('/forgot-password', req.url), 303);
  if (password !== confirm) return back('error=mismatch');
  const settings = await getSettings().catch(() => ({} as Record<string, string>));
  const minLen = parseInt(settings.password_min_length || '8', 10) || 8;
  if (password.length < minLen) return back('error=short');

  const tokenHash = createHash('sha256').update(token).digest('hex');
  const row = await prisma.passwordReset.findUnique({ where: { tokenHash } });
  if (!row || row.usedAt || row.expiresAt < new Date()) return back('error=invalid');

  await prisma.user.update({ where: { id: row.userId }, data: { passwordHash: await hashPassword(password) } });
  await prisma.passwordReset.update({ where: { id: row.id }, data: { usedAt: new Date() } });
  await prisma.passwordReset.deleteMany({ where: { userId: row.userId, id: { not: row.id } } });
  return Response.redirect(new URL('/login?reset=1', req.url), 303);
}
