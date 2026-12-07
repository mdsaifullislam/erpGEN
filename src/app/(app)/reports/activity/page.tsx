import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { fmtDateTime } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function ActivityReport({ searchParams }: { searchParams: Promise<{ action?: string; page?: string }> }) {
  await requirePermission('reports.view');
  const { action, page } = await searchParams;
  const p = Math.max(1, parseInt(page ?? '1', 10) || 1);
  const perPage = 50;
  const where = action ? { actionType: action } : {};
  const [logs, total] = await Promise.all([
    prisma.actionLog.findMany({ where, include: { user: true }, orderBy: { createdAt: 'desc' }, skip: (p - 1) * perPage, take: perPage }),
    prisma.actionLog.count({ where }),
  ]);
  const actions = ['create', 'update', 'delete', 'checkout', 'checkin', 'audit', 'accept', 'decline', 'restore', 'login'];
  return (
    <div className="print-landscape">
      <PageHeader title="Activity Report">
        <a href="/api/export?module=activity" className="btn btn-default">Export CSV</a>
      </PageHeader>
      <form method="get" className="mb-3 flex gap-2 items-end">
        <div><label className="label">Action</label>
          <select name="action" className="input w-44" defaultValue={action ?? ''}>
            <option value="">All actions</option>
            {actions.map((a) => <option key={a} value={a}>{a}</option>)}
          </select></div>
        <button className="btn btn-primary" type="submit">Filter</button>
      </form>
      <div className="card">
        <table className="table">
          <thead><tr><th>Date</th><th>User</th><th>Action</th><th>Item</th><th>Target</th><th>Note</th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap">{fmtDateTime(l.createdAt)}</td>
                <td>{l.user?.name ?? 'System'}</td>
                <td className="capitalize">{l.actionType}</td>
                <td>{l.itemType}: {l.itemLabel ?? `#${l.itemId ?? ''}`}</td>
                <td>{l.targetLabel ?? '—'}</td>
                <td>{l.note ?? '—'}</td>
              </tr>
            ))}
            {logs.length === 0 && <tr><td colSpan={6} className="text-center text-gray-500 py-6">No activity.</td></tr>}
          </tbody>
        </table>
        <div className="px-4 py-2 border-t text-sm flex justify-between">
          <span>{total} entries · page {p}</span>
          <span className="flex gap-2">
            {p > 1 && <a className="link" href={`/reports/activity?action=${action ?? ''}&page=${p - 1}`}>← Prev</a>}
            {p * perPage < total && <a className="link" href={`/reports/activity?action=${action ?? ''}&page=${p + 1}`}>Next →</a>}
          </span>
        </div>
      </div>
    </div>
  );
}
