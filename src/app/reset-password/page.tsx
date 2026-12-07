import Link from 'next/link';
import { createHash } from 'crypto';
import { prisma } from '@/lib/prisma';
import { getSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const { token, error } = await searchParams;
  const settings = await getSettings().catch(() => null);
  const siteName = settings?.site_name ?? 'erpGEN Asset Management';
  let valid = false;
  if (token) {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const row = await prisma.passwordReset.findUnique({ where: { tokenHash } }).catch(() => null);
    valid = !!row && !row.usedAt && row.expiresAt > new Date();
  }
  const errors: Record<string, string> = {
    mismatch: 'Passwords do not match.',
    short: 'Password is too short.',
    invalid: 'This reset link is invalid or has expired. Please request a new one.',
  };
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#ecf0f5] px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-4">
          <div className="text-3xl font-bold text-[#3c8dbc]">{siteName}</div>
          <div className="text-xs tracking-widest text-gray-500 mt-1">SET A NEW PASSWORD</div>
        </div>
        <div className="card card-blue">
          <div className="card-body space-y-4">
            <h2 className="font-semibold text-gray-700">Reset Password</h2>
            {error && <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2">{errors[error] ?? 'Something went wrong.'}</div>}
            {valid && !error ? null : !valid && !error ? (
              <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2">{errors.invalid}</div>
            ) : null}
            {valid ? (
              <form method="post" action="/api/auth/reset" className="space-y-4">
                <input type="hidden" name="token" value={token} />
                <div>
                  <label className="label" htmlFor="password">New Password</label>
                  <input id="password" name="password" type="password" className="input" autoComplete="new-password" required />
                </div>
                <div>
                  <label className="label" htmlFor="passwordConfirm">Confirm Password</label>
                  <input id="passwordConfirm" name="passwordConfirm" type="password" className="input" autoComplete="new-password" required />
                </div>
                <button type="submit" className="btn btn-primary w-full justify-center">Set New Password</button>
              </form>
            ) : (
              <p className="text-sm text-center"><Link className="link" href="/forgot-password">Request a new reset link</Link></p>
            )}
            <p className="text-sm text-center"><Link className="link" href="/login">← Back to login</Link></p>
          </div>
        </div>
      </div>
    </div>
  );
}
