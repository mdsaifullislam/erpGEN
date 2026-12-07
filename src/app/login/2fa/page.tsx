import { redirect } from 'next/navigation';
import { verifyChallengeAction } from '@/lib/actions/twofactor';
import { getPendingTwoFactorUserId } from '@/lib/twofactor';

export const dynamic = 'force-dynamic';

export default async function TwoFactorChallengePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const pending = await getPendingTwoFactorUserId();
  if (!pending) redirect('/login');
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#ecf0f5] px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-4">
          <div className="text-3xl font-bold text-[#3c8dbc]">Two-Factor Authentication</div>
          <div className="text-xs tracking-widest text-gray-500 mt-1">ENTER THE CODE FROM YOUR AUTHENTICATOR APP</div>
        </div>
        <form action={verifyChallengeAction} className="card card-blue">
          <div className="card-body space-y-4">
            {error && (
              <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2">
                That code was incorrect or has expired. Please try again.
              </div>
            )}
            <div>
              <label className="label" htmlFor="code">Authentication Code</label>
              <input id="code" name="code" className="input text-center text-xl tracking-[0.5em]" inputMode="numeric" autoComplete="one-time-code" required maxLength={7} placeholder="000000" />
            </div>
            <button type="submit" className="btn btn-primary w-full justify-center">Verify</button>
            <p className="text-sm text-center"><a className="link" href="/login">Back to login</a></p>
          </div>
        </form>
      </div>
    </div>
  );
}
