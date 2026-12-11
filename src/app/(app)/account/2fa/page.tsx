import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import { prisma } from '@/lib/prisma';
import { newTotpSecret, totpUri, totpQrDataUrl, encryptTotpSecret, decryptTotpSecret } from '@/lib/twofactor';
import { startEnrolmentAction, confirmEnrolmentAction, disableTwoFactorAction } from '@/lib/actions/twofactor';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function TwoFactorPage({ searchParams }: { searchParams: Promise<{ error?: string; enabled?: string; disabled?: string; required?: string }> }) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const settings = await getSettings();

  // Generate a pending secret on first visit so the QR can be shown.
  // Stored encrypted at rest; only the decrypted value is shown for enrolment.
  let stored = user.twoFactorSecret;
  if (!stored && !user.twoFactorEnabled) {
    stored = encryptTotpSecret(newTotpSecret());
    await prisma.user.update({ where: { id: user.id }, data: { twoFactorSecret: stored } });
  }
  let secret = '';
  try { secret = stored ? decryptTotpSecret(stored) : ''; } catch { secret = ''; }
  const issuer = settings.site_name || 'erpGEN';
  const qr = secret ? await totpQrDataUrl(totpUri(issuer, user.username, secret)) : '';

  return (
    <div>
      <PageHeader title="Two-Factor Authentication" breadcrumb="Account / Two-Factor Authentication" />
      {sp.required && !user.twoFactorEnabled && (
        <div className="bg-yellow-50 border border-yellow-300 text-yellow-800 text-sm rounded px-3 py-2 mb-3">
          Your administrator requires two-factor authentication. Please enrol below.
        </div>
      )}
      {sp.error === 'required' && <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2 mb-3">Two-factor authentication is required by your administrator and cannot be disabled.</div>}
      {sp.error && sp.error !== 'required' && <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2 mb-3">That code was incorrect. Please try again.</div>}
      {sp.enabled && <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2 mb-3">Two-factor authentication is now enabled for your account.</div>}
      {sp.disabled && <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2 mb-3">Two-factor authentication has been disabled.</div>}
      <div className="card card-blue max-w-2xl">
        <div className="card-body space-y-4">
          <p className="text-sm text-gray-600">
            Status: {user.twoFactorEnabled
              ? <span className="badge bg-green-600 text-white">Enabled</span>
              : <span className="badge bg-gray-400 text-white">Not enabled</span>}
            {' '}· Site policy: <strong>{settings.two_factor_setting}</strong>
          </p>
          {!user.twoFactorEnabled && (
            <>
              <ol className="list-decimal ml-5 text-sm space-y-1 text-gray-700">
                <li>Open your authenticator app (Google Authenticator, Authy, 1Password…).</li>
                <li>Scan the QR code below, or enter the secret manually.</li>
                <li>Enter the 6-digit code the app shows to confirm enrolment.</li>
              </ol>
              <div className="flex items-start gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr} alt="TOTP QR code" className="border rounded" />
                <div className="text-sm">
                  <div className="label">Secret (manual entry)</div>
                  <code className="font-mono break-all">{secret}</code>
                  <form action={startEnrolmentAction} className="mt-3">
                    <button className="btn btn-default btn-sm" type="submit">Generate a new secret</button>
                  </form>
                </div>
              </div>
              <form action={confirmEnrolmentAction} className="flex gap-2 items-end">
                <div>
                  <label className="label" htmlFor="code">Confirmation Code</label>
                  <input id="code" name="code" className="input w-40 text-center tracking-[0.3em]" inputMode="numeric" required maxLength={7} placeholder="000000" />
                </div>
                <button className="btn btn-primary" type="submit">Enable Two-Factor</button>
              </form>
            </>
          )}
          {user.twoFactorEnabled && (
            <div className="space-y-4">
              <form action={disableTwoFactorAction} className="flex gap-2 items-end">
                <div>
                  <label className="label" htmlFor="code">Current Code (required to disable)</label>
                  <input id="code" name="code" className="input w-40 text-center tracking-[0.3em]" inputMode="numeric" required maxLength={7} placeholder="000000" />
                </div>
                <button className="btn btn-default" type="submit">Disable Two-Factor</button>
              </form>
              <form action={startEnrolmentAction} className="flex gap-2 items-end">
                <div>
                  <label className="label" htmlFor="reenrol-code">Current Code (required to re-enrol with a new secret)</label>
                  <input id="reenrol-code" name="code" className="input w-40 text-center tracking-[0.3em]" inputMode="numeric" required maxLength={7} placeholder="000000" />
                </div>
                <button className="btn btn-default" type="submit">Re-enrol</button>
              </form>
            </div>
          )}
          <p className="text-xs text-gray-400">
            Recovery: if you lose your authenticator, an administrator can reset your 2FA by clearing the
            “Two-Factor Secret” on your user record (database) — there are no printed recovery codes in this build.
          </p>
        </div>
      </div>
    </div>
  );
}
