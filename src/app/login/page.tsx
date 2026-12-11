import { loginAction } from '@/lib/actions/auth';
import { getSettings } from '@/lib/settings';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; reset?: string }> }) {
  const { error, reset } = await searchParams;
  const settings = await getSettings().catch(() => null);
  const siteName = settings?.site_name ?? 'erpGEN Asset Management';
  // Demo credentials are only advertised on demo/dev instances, never in
  // production. Mirrors the seed's DEMO_MODE parsing (trim/lowercase,
  // true/false/1/0) so DEMO_MODE=false hides the hint outside production too;
  // an unrecognised value fails closed (no hint).
  const demoFlag = process.env.DEMO_MODE?.trim().toLowerCase();
  const showDemoHint = demoFlag === 'true' || demoFlag === '1'
    || ((demoFlag === undefined || demoFlag === '')
      && process.env.NODE_ENV?.trim().toLowerCase() !== 'production');
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#ecf0f5] px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-4">
          <div className="text-3xl font-bold text-[#3c8dbc]">{siteName}</div>
          <div className="text-xs tracking-widest text-gray-500 mt-1">OPEN SOURCE ASSET MANAGEMENT</div>
        </div>
        <form action={loginAction} className="card card-blue">
          <div className="card-body space-y-4">
            <h2 className="font-semibold text-gray-700">Please Login</h2>
            {settings?.login_text ? <p className="text-sm text-gray-500">{settings.login_text}</p> : null}
            {error && (
              <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2">
                {error === 'invalid' ? 'Invalid username or password.' : 'Please enter your username and password.'}
              </div>
            )}
            {reset && (
              <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2">
                Your password has been reset. Please log in with your new password.
              </div>
            )}
            <div>
              <label className="label" htmlFor="login">Username or Email</label>
              <input id="login" name="login" className="input" autoComplete="username" required />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
            </div>
            <button type="submit" className="btn btn-primary w-full justify-center">Login</button>
            <p className="text-sm text-center"><a className="link" href="/forgot-password">I forgot my password</a></p>
            {showDemoHint && <p className="text-xs text-gray-400 text-center">Demo: admin / password</p>}
          </div>
        </form>
      </div>
    </div>
  );
}
