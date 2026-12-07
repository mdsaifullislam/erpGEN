import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { fmtDate, fmtDateTime } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function AuditLogReport() {
  await requirePermission('reports.view');
  const [audits, due] = await Promise.all([
    prisma.actionLog.findMany({ where: { actionType: 'audit' }, include: { user: true }, orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.asset.findMany({ where: { deletedAt: null, nextAuditDate: { not: null } }, orderBy: { nextAuditDate: 'asc' }, take: 200 }),
  ]);
  return (
    <div>
      <PageHeader title="Audit Log" />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="card">
          <div className="card-header">Audit Actions</div>
          <table className="table">
            <thead><tr><th>Date</th><th>User</th><th>Asset</th><th>Note</th></tr></thead>
            <tbody>
              {audits.map((l) => (
                <tr key={l.id}><td className="whitespace-nowrap">{fmtDateTime(l.createdAt)}</td><td>{l.user?.name ?? 'System'}</td><td>{l.itemLabel ?? '—'}</td><td>{l.note ?? '—'}</td></tr>
              ))}
              {audits.length === 0 && <tr><td colSpan={4} className="text-center text-gray-500 py-4">No audits recorded.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="card">
          <div className="card-header">Upcoming Audits</div>
          <table className="table">
            <thead><tr><th>Asset</th><th>Last Audit</th><th>Next Audit</th></tr></thead>
            <tbody>
              {due.map((a) => (
                <tr key={a.id}>
                  <td><Link className="link" href={`/hardware/${a.id}`}>{a.assetTag} — {a.name}</Link></td>
                  <td>{fmtDate(a.lastAuditDate)}</td><td>{fmtDate(a.nextAuditDate)}</td>
                </tr>
              ))}
              {due.length === 0 && <tr><td colSpan={3} className="text-center text-gray-500 py-4">No audit dates set.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
