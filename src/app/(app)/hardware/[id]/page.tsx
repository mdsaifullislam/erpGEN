import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { fmtDate, fmtDateTime, fmtMoney, currentValue } from '@/lib/utils';
import { deleteAssetAction, restoreAssetAction, cloneAssetAction, auditAssetAction } from '@/lib/actions/assets';
import PageHeader from '@/components/PageHeader';
import DeleteButton from '@/components/DeleteButton';

export const dynamic = 'force-dynamic';

export default async function AssetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const assetId = parseInt(id, 10);
  const asset = await prisma.asset.findUnique({
    where: { id: assetId },
    include: {
      model: { include: { category: true, manufacturer: true, depreciation: true, fieldset: { include: { fields: true } } } },
      status: true, supplier: true, company: true, location: true,
      assignedTo: true, assignedLocation: true, assignedAsset: true,
      components: { include: { component: true } },
      seats: { include: { license: true } },
      maintenances: { include: { type: true }, orderBy: { createdAt: 'desc' } },
      acceptances: { include: { assignedTo: true }, orderBy: { createdAt: 'desc' } },
    },
  });
  if (!asset) notFound();
  const logs = await prisma.actionLog.findMany({
    where: { itemType: 'Asset', itemId: assetId },
    include: { user: true },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  const assigned = asset.assignedToId || asset.assignedLocationId || asset.assignedAssetId;
  const cf = (asset.customFields as Record<string, string>) ?? {};
  const value = currentValue(asset.purchaseCost, asset.purchaseDate, asset.model.depreciation?.months ?? null);
  const warrantyEnd = asset.purchaseDate && asset.warrantyMonths
    ? new Date(new Date(asset.purchaseDate).setMonth(asset.purchaseDate.getMonth() + asset.warrantyMonths)) : null;

  const rows: [string, React.ReactNode][] = [
    ['Asset Tag', asset.assetTag],
    ['Serial', asset.serial ?? '—'],
    ['Model', asset.model.name],
    ['Category', asset.model.category?.name ?? '—'],
    ['Manufacturer', asset.model.manufacturer?.name ?? '—'],
    ['Status', <span key="s" className="badge" style={{ background: asset.status.color }}>{asset.status.name}</span>],
    ['Checked Out To', asset.assignedTo?.name ?? asset.assignedLocation?.name ?? asset.assignedAsset?.name ?? '—'],
    ['Location', asset.location?.name ?? '—'],
    ['Company', asset.company?.name ?? '—'],
    ['Supplier', asset.supplier?.name ?? '—'],
    ['Purchase Date', fmtDate(asset.purchaseDate)],
    ['Purchase Cost', fmtMoney(asset.purchaseCost)],
    ['Current Value', fmtMoney(value)],
    ['Order Number', asset.orderNumber ?? '—'],
    ['Warranty', asset.warrantyMonths ? `${asset.warrantyMonths} months (ends ${fmtDate(warrantyEnd)})` : '—'],
    ['Last Checkout', fmtDateTime(asset.lastCheckoutAt)],
    ['Last Checkin', fmtDateTime(asset.lastCheckinAt)],
    ['Expected Checkin', fmtDate(asset.expectedCheckin)],
    ['Last Audit', fmtDate(asset.lastAuditDate)],
    ['Next Audit', fmtDate(asset.nextAuditDate)],
    ['Requestable', asset.requestable ? 'Yes' : 'No'],
    ['Notes', asset.notes ?? '—'],
  ];
  for (const f of asset.model.fieldset?.fields ?? []) {
    rows.push([f.name, cf[f.name] ?? '—']);
  }

  return (
    <div>
      <PageHeader title={`${asset.name} — ${asset.assetTag}`}>
        {assigned ? (
          <Link href={`/hardware/${asset.id}/checkin`} className="btn btn-success">Checkin</Link>
        ) : asset.status.type === 'deployable' && !asset.deletedAt ? (
          <Link href={`/hardware/${asset.id}/checkout`} className="btn btn-checkout">Checkout</Link>
        ) : null}
        <Link href={`/hardware/${asset.id}/label`} className="btn btn-default">🏷️ Label</Link>
        <Link href={`/hardware/${asset.id}/edit`} className="btn btn-primary">Edit</Link>
        <form action={cloneAssetAction.bind(null, asset.id)} className="inline">
          <button className="btn btn-default" type="submit">Clone</button>
        </form>
        {asset.deletedAt ? (
          <form action={restoreAssetAction.bind(null, asset.id)} className="inline">
            <button className="btn btn-success" type="submit">Restore</button>
          </form>
        ) : (
          <form action={deleteAssetAction.bind(null, asset.id)} className="inline">
            <DeleteButton label="Delete" confirmText="Soft-delete this asset?" />
          </form>
        )}
      </PageHeader>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="card card-blue xl:col-span-2">
          <div className="card-header">Asset Details</div>
          <div className="card-body">
            {asset.imageUrl && <img src={asset.imageUrl} alt={asset.name} className="h-32 object-contain mb-4" />}
            <table className="table">
              <tbody>
                {rows.map(([k, v]) => (
                  <tr key={k}><td className="font-semibold w-44 text-gray-600">{k}</td><td>{v}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="space-y-4">
          <div className="card">
            <div className="card-header">Audit Asset</div>
            <div className="card-body">
              <form action={auditAssetAction.bind(null, asset.id)} className="space-y-2">
                <label className="label">Next Audit Date</label>
                <input type="date" name="nextAuditDate" className="input" />
                <input type="text" name="note" className="input" placeholder="Audit note" />
                <button className="btn btn-primary btn-sm" type="submit">Audit Now</button>
              </form>
            </div>
          </div>
          <div className="card">
            <div className="card-header">Components ({asset.components.length})</div>
            <div className="card-body text-sm space-y-1">
              {asset.components.map((c) => (
                <div key={c.id} className="flex justify-between"><span>{c.component.name}</span><span>× {c.qty}</span></div>
              ))}
              {asset.components.length === 0 && <p className="text-gray-500">No components attached.</p>}
            </div>
          </div>
          <div className="card">
            <div className="card-header">License Seats ({asset.seats.length})</div>
            <div className="card-body text-sm space-y-1">
              {asset.seats.map((s) => (
                <div key={s.id}><Link className="link" href={`/licenses/${s.licenseId}`}>{s.license.name}</Link></div>
              ))}
              {asset.seats.length === 0 && <p className="text-gray-500">No licenses assigned.</p>}
            </div>
          </div>
          <div className="card">
            <div className="card-header">Acceptances</div>
            <div className="card-body text-sm space-y-1">
              {asset.acceptances.map((a) => (
                <div key={a.id} className="flex justify-between">
                  <span>{a.assignedTo.name}</span>
                  <span>{a.acceptedAt ? `✅ Accepted ${fmtDate(a.acceptedAt)}` : a.declinedAt ? `❌ Declined ${fmtDate(a.declinedAt)}` : '⏳ Pending'}</span>
                </div>
              ))}
              {asset.acceptances.length === 0 && <p className="text-gray-500">No acceptance records.</p>}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
        <div className="card">
          <div className="card-header">History</div>
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Date</th><th>User</th><th>Action</th><th>Target</th><th>Note</th></tr></thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap">{fmtDateTime(l.createdAt)}</td>
                    <td>{l.user?.name ?? 'System'}</td>
                    <td className="capitalize">{l.actionType}</td>
                    <td>{l.targetLabel ?? '—'}</td>
                    <td>{l.note ?? '—'}</td>
                  </tr>
                ))}
                {logs.length === 0 && <tr><td colSpan={5} className="text-center text-gray-500 py-4">No history yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <div className="card-header">Maintenances</div>
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Title</th><th>Type</th><th>Start</th><th>Completed</th><th>Cost</th></tr></thead>
              <tbody>
                {asset.maintenances.map((m) => (
                  <tr key={m.id}>
                    <td><Link className="link" href={`/maintenances/${m.id}/edit`}>{m.title}</Link></td>
                    <td>{m.type?.name ?? '—'}</td>
                    <td>{fmtDate(m.startDate)}</td>
                    <td>{fmtDate(m.completionDate)}</td>
                    <td>{fmtMoney(m.cost)}</td>
                  </tr>
                ))}
                {asset.maintenances.length === 0 && <tr><td colSpan={5} className="text-center text-gray-500 py-4">No maintenances.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
