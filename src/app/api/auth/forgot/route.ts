import { randomBytes, createHash } from 'crypto';
import { prisma } from '@/lib/prisma';
import { sendMail, getBaseUrl } from '@/lib/mail';

export const dynamic = 'force-dynamic';

/**
 * Forgot-password: creates a 1-hour reset token and emails the link.
 * Always redirects to the same "sent" page so account existence is not leaked.
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const email = String(form?.get('email') ?? '').trim().toLowerCase();
  if (email) {
    const user = await prisma.user.findFirst({ where: { email, deletedAt: null, activated: true } });
    if (user) {
      const plain = randomBytes(32).toString('hex');
      const tokenHash = createHash('sha256').update(plain).digest('hex');
      await prisma.passwordReset.deleteMany({ where: { userId: user.id } });
      await prisma.passwordReset.create({
        data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
      });
      const base = (await getBaseUrl()) || new URL(req.url).origin;
      const link = `${base}/reset-password?token=${plain}`;
      await sendMail({
        to: user.email,
        subject: 'Password reset — erpGEN Asset Management',
        text: [
          `Hello ${user.name},`,
          '',
          'A password reset was requested for your account.',
          `Reset your password using this link (valid for 1 hour):`,
          link,
          '',
          'If you did not request this, you can ignore this email.',
        ].join('\n'),
      });
    }
  }
  return Response.redirect(new URL('/forgot-password?sent=1', req.url), 303);
}
