import Link from 'next/link';
import { getSettings } from '@/lib/settings';

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { sent } = await searchParams;
  const settings = await getSettings().catch(() => null);
  const siteName = settings?.site_name ?? 'erpGEN Asset Management';
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#ecf0f5] px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-4">
          <div className="text-3xl font-bold text-[#3c8dbc]">{siteName}</div>
          <div className="text-xs tracking-widest text-gray-500 mt-1">PASSWORD RESET</div>
        </div>
        <div className="card card-blue">
          <div className="card-body space-y-4">
            <h2 className="font-semibold text-gray-700">Forgot your password?</h2>
            {sent ? (
              <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2">
                If an account exists for that email, a password reset link has been sent. The link is valid for 1 hour.
                (If email is not configured on this server, the link is written to the server log instead.)
              </div>
            ) : (
              <>
                <p className="text-sm text-gray-500">Enter your account email and we will send you a link to reset your password.</p>
                <form method="post" action="/api/auth/forgot" className="space-y-4">
                  <div>
                    <label className="label" htmlFor="email">Email</label>
                    <input id="email" name="email" type="email" className="input" autoComplete="email" required />
                  </div>
                  <button type="submit" className="btn btn-primary w-full justify-center">Send Reset Link</button>
                </form>
              </>
            )}
            <p className="text-sm text-center"><Link className="link" href="/login">← Back to login</Link></p>
          </div>
        </div>
      </div>
    </div>
  );
}
