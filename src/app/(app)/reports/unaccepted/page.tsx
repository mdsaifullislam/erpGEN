import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { fmtDateTime } from '@/lib/utils';
import { sendAcceptanceRemindersAction } from '@/lib/actions/modules';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function UnacceptedReportPage({ searchParams }: { searchParams: Promise<{ reminded?: string }> }) {
  await requirePermission('reports.view');
  const { reminded } = await searchParams;
  const pending = await prisma.checkoutAcceptance.findMany({
    where: { acceptedAt: null, declinedAt: null },
    include: { asset: true, assignedTo: true },
    orderBy: { createdAt: 'asc' },
  });
  return (
    <div>
      <PageHeader title="Unaccepted Assets Report" />
      {reminded !== undefined && (
        <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2 mb-3">
          Reminder email sent to {reminded} assignee(s). (If SMTP is not configured, reminders are logged instead.)
        </div>
      )}
      <form action={sendAcceptanceRemindersAction}>
        <div className="mb-3"><button className="btn btn-primary" type="submit">✉️ Send Reminder to Selected</button></div>
        <div className="card card-blue">
          <table className="table">
            <thead><tr><th></th><th>Asset</th><th>Checked Out To</th><th>Checkout Date</th><th>Days Waiting</th></tr></thead>
            <tbody>
              {pending.map((a) => (
                <tr key={a.id}>
                  <td><input type="checkbox" name="ids" value={a.id} className="h-4 w-4" defaultChecked /></td>
                  <td><Link className="link" href={`/hardware/${a.asset.id}`}>{a.asset.assetTag} — {a.asset.name}</Link></td>
                  <td><Link className="link" href={`/people/${a.assignedTo.id}`}>{a.assignedTo.name}</Link></td>
                  <td>{fmtDateTime(a.createdAt)}</td>
                  <td>{Math.floor((Date.now() - a.createdAt.getTime()) / 86400000)}</td>
                </tr>
              ))}
              {pending.length === 0 && <tr><td colSpan={5} className="text-center text-gray-500 py-6">No unaccepted items — everything has been accepted.</td></tr>}
            </tbody>
          </table>
        </div>
      </form>
    </div>
  );
}
