import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import { fmtDate, fmtDateTime } from '@/lib/utils';
import { acceptItemAction, declineItemAction } from '@/lib/actions/modules';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function AcceptPage() {
  const me = await getCurrentUser();
  if (!me) return null;
  const settings = await getSettings();
  const pending = await prisma.checkoutAcceptance.findMany({
    where: { assignedToId: me.id, acceptedAt: null, declinedAt: null },
    include: { asset: { include: { model: { include: { category: true } } } } },
    orderBy: { createdAt: 'desc' },
  });
  const history = await prisma.checkoutAcceptance.findMany({
    where: { assignedToId: me.id, OR: [{ acceptedAt: { not: null } }, { declinedAt: { not: null } }] },
    include: { asset: true },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });
  return (
    <div>
      <PageHeader title="Unaccepted Items" />
      <div className="space-y-4">
        {pending.map((a) => (
          <div key={a.id} className="card card-blue">
            <div className="card-header">{a.asset.name} ({a.asset.assetTag})</div>
            <div className="card-body space-y-3">
              <p className="text-sm text-gray-600">Checked out to you on {fmtDateTime(a.createdAt)}. Please review and accept or decline this item.</p>
              {a.asset.model.category?.eulaText && (
                <div className="bg-gray-50 border rounded p-3 text-sm whitespace-pre-wrap max-h-48 overflow-auto">{a.asset.model.category.eulaText}</div>
              )}
              <form action={acceptItemAction.bind(null, a.id)} className="flex gap-2 items-end flex-wrap">
                {settings.require_signature === '1' && (
                  <div><label className="label">Type your full name to sign</label>
                    <input name="signatureName" className="input w-64" required placeholder={me.name} /></div>
                )}
                <button className="btn btn-success" type="submit">Accept</button>
              </form>
              <form action={declineItemAction.bind(null, a.id)}>
                <button className="btn btn-danger btn-sm" type="submit">Decline (returns the item)</button>
              </form>
            </div>
          </div>
        ))}
        {pending.length === 0 && <div className="card"><div className="card-body text-gray-500">You have no items waiting for acceptance.</div></div>}
        <div className="card">
          <div className="card-header">Acceptance History</div>
          <table className="table">
            <thead><tr><th>Asset</th><th>Status</th><th>Date</th></tr></thead>
            <tbody>
              {history.map((a) => (
                <tr key={a.id}>
                  <td><Link className="link" href={`/hardware/${a.asset.id}`}>{a.asset.assetTag} — {a.asset.name}</Link></td>
                  <td>{a.acceptedAt ? '✅ Accepted' : '❌ Declined'}</td>
                  <td>{fmtDate(a.acceptedAt ?? a.declinedAt)}</td>
                </tr>
              ))}
              {history.length === 0 && <tr><td colSpan={3} className="text-center text-gray-500 py-4">No history.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
