import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { fmtDateTime } from '@/lib/utils';
import { createApiTokenAction, revokeApiTokenAction, NEW_API_TOKEN_COOKIE } from '@/lib/actions/modules';
import { cookies } from 'next/headers';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function ApiTokensPage() {
  const me = await getCurrentUser();
  if (!me) return null;
  const created = (await cookies()).get(NEW_API_TOKEN_COOKIE)?.value;
  const tokens = await prisma.apiToken.findMany({ where: { userId: me.id }, orderBy: { createdAt: 'desc' } });
  return (
    <div>
      <PageHeader title="API Tokens" />
      {created && (
        <div className="bg-yellow-50 border border-yellow-300 rounded p-4 mb-4">
          <p className="text-sm font-semibold mb-1">Your new token (shown once — copy it now):</p>
          <code className="block bg-white border rounded px-3 py-2 font-mono text-sm break-all">{created}</code>
          <p className="text-xs text-gray-500 mt-2">Use it as <code>Authorization: Bearer &lt;token&gt;</code> against /api/v1/hardware, /api/v1/licenses, /api/v1/accessories, /api/v1/users.</p>
        </div>
      )}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="card card-blue">
          <div className="card-header">Create Token</div>
          <div className="card-body">
            <form action={createApiTokenAction} className="space-y-3">
              <div><label className="label">Token Name</label><input name="name" className="input" required placeholder="e.g. Mobile app" /></div>
              <button className="btn btn-primary" type="submit">Create Token</button>
            </form>
          </div>
        </div>
        <div className="card xl:col-span-2">
          <div className="card-header">My Tokens</div>
          <table className="table">
            <thead><tr><th>Name</th><th>Created</th><th>Expires</th><th>Last Used</th><th></th></tr></thead>
            <tbody>
              {tokens.map((t) => (
                <tr key={t.id}>
                  <td>{t.name}</td><td>{fmtDateTime(t.createdAt)}</td><td>{t.expiresAt ? fmtDateTime(t.expiresAt) : 'Never'}</td><td>{t.lastUsedAt ? fmtDateTime(t.lastUsedAt) : 'Never'}</td>
                  <td><form action={revokeApiTokenAction.bind(null, t.id)}><button className="btn btn-danger btn-sm" type="submit">Revoke</button></form></td>
                </tr>
              ))}
              {tokens.length === 0 && <tr><td colSpan={5} className="text-center text-gray-500 py-4">No tokens yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
