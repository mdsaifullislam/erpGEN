import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import { prisma } from '@/lib/prisma';
import {
  newTotpSecret, totpUri, totpQrDataUrl, getPendingTwoFactorUserId,
  encryptTotpSecret, decryptTotpSecret,
} from '@/lib/twofactor';
import { startEnrolmentAction, confirmEnrolmentAction } from '@/lib/actions/twofactor';

export const dynamic = 'force-dynamic';

/**
 * Mandatory 2FA enrolment (two_factor_setting = 'required'). Reached with a
 * pending-enrolment cookie after password/LDAP/remote login, or with a
 * pre-policy session that getCurrentUser() now rejects. No full session is
 * granted until enrolment completes (confirmEnrolmentAction creates it).
 */
export default async function TwoFactorEnrolPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const uid = (await getPendingTwoFactorUserId('2fa-enrol')) ?? (await getSessionUserId());
  if (!uid) redirect('/login');
  const user = await prisma.user.findFirst({ where: { id: uid!, deletedAt: null, activated: true } });
  if (!user) redirect('/login');
  if (user!.twoFactorEnabled && user!.twoFactorSecret) redirect('/login');
  const settings = await getSettings().catch(() => ({} as Record<string, string>));
  if ((settings.two_factor_setting || 'optional') !== 'required') redirect('/login');

  let stored = user!.twoFactorSecret;
  if (!stored) {
    stored = encryptTotpSecret(newTotpSecret());
    await prisma.user.update({ where: { id: user!.id }, data: { twoFactorSecret: stored } });
  }
  let secret: string;
  try {
    secret = decryptTotpSecret(stored);
  } catch {
    // Stored secret cannot be decrypted (e.g. SESSION_SECRET rotated) and the
    // user is not enrolled yet — replace it rather than 500ing enrolment.
    stored = encryptTotpSecret(newTotpSecret());
    await prisma.user.update({ where: { id: user!.id }, data: { twoFactorSecret: stored } });
    secret = decryptTotpSecret(stored);
  }
  const uri = totpUri(settings.site_name || 'erpGEN', user!.username, secret);
  const qr = await totpQrDataUrl(uri);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#ecf0f5] px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-4">
          <div className="text-3xl font-bold text-[#3c8dbc]">Two-Factor Authentication</div>
          <div className="text-xs tracking-widest text-gray-500 mt-1">ENROLMENT IS REQUIRED BEFORE YOU CAN CONTINUE</div>
        </div>
        <div className="card card-blue">
          <div className="card-body space-y-4">
            {error && (
              <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2">
                That code was incorrect. Please try again.
              </div>
            )}
            <ol className="list-decimal ml-5 text-sm space-y-1 text-gray-700">
              <li>Open your authenticator app (Google Authenticator, Authy, 1Password…).</li>
              <li>Scan the QR code below, or enter the secret manually.</li>
              <li>Enter the 6-digit code the app shows to finish enrolment.</li>
            </ol>
            <div className="flex items-start gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="TOTP QR code" className="border rounded" />
              <div className="text-sm">
                <div className="label">Secret (manual entry)</div>
                <code className="font-mono break-all">{secret}</code>
                <form action={startEnrolmentAction} className="mt-3">
                  <input type="hidden" name="returnTo" value="/login/2fa-enrol" />
                  <button className="btn btn-default btn-sm" type="submit">Generate a new secret</button>
                </form>
              </div>
            </div>
            <form action={confirmEnrolmentAction} className="flex gap-2 items-end">
              <input type="hidden" name="returnTo" value="/login/2fa-enrol" />
              <div>
                <label className="label" htmlFor="code">Confirmation Code</label>
                <input id="code" name="code" className="input w-40 text-center tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" required maxLength={7} placeholder="000000" />
              </div>
              <button className="btn btn-primary" type="submit">Enable Two-Factor &amp; Continue</button>
            </form>
            <p className="text-sm text-center"><a className="link" href="/login">Back to login</a></p>
          </div>
        </div>
      </div>
    </div>
  );
}
