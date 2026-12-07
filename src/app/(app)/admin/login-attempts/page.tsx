import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { fmtDateTime } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function LoginAttemptsPage({ searchParams }: { searchParams: Promise<{ q?: string; result?: string }> }) {
  await requirePermission('admin');
  const sp = await searchParams;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {};
  if (sp.q) where.username = { contains: sp.q, mode: 'insensitive' };
  if (sp.result === 'success') where.successful = true;
  if (sp.result === 'failed') where.successful = false;
  const attempts = await prisma.loginAttempt.findMany({ where, orderBy: { createdAt: 'desc' }, take: 200 });
  return (
    <div>
      <PageHeader title="Login Attempts" breadcrumb="Admin / Login Attempts">
        <a href="/api/export?module=login-attempts" className="btn btn-default">Export CSV</a>
      </PageHeader>
      <form method="get" className="mb-3 flex gap-2">
        <input name="q" defaultValue={sp.q ?? ''} placeholder="Username…" className="input max-w-xs" />
        <select name="result" className="input max-w-[160px]" defaultValue={sp.result ?? ''}>
          <option value="">All results</option>
          <option value="success">Successful</option>
          <option value="failed">Failed</option>
        </select>
        <button className="btn btn-default" type="submit">Filter</button>
      </form>
      <div className="card">
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Date</th><th>Username</th><th>IP Address</th><th>User Agent</th><th>Result</th></tr></thead>
            <tbody>
              {attempts.map((a) => (
                <tr key={a.id}>
                  <td className="whitespace-nowrap">{fmtDateTime(a.createdAt)}</td>
                  <td>{a.username}</td>
                  <td>{a.ipAddress ?? '—'}</td>
                  <td className="text-xs max-w-md truncate">{a.userAgent ?? '—'}</td>
                  <td>{a.successful ? <span className="badge bg-green-600 text-white">Success</span> : <span className="badge bg-red-500 text-white">Failed</span>}</td>
                </tr>
              ))}
              {attempts.length === 0 && <tr><td colSpan={5} className="text-center text-gray-500 py-6">No login attempts recorded yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
