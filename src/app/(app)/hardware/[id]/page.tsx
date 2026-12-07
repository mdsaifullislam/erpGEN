import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { fmtDate, fmtDateTime, fmtMoney, currentValue } from '@/lib/utils';
import { deleteAssetAction, restoreAssetAction, cloneAssetAction, auditAssetAction } from '@/lib/actions/assets';
import PageHeader from '@/components/PageHeader';
import DeleteButton from '@/components/DeleteButton';
import FileUpload from '@/components/FileUpload';
import { fmtSize } from '@/lib/files';

export const dynamic = 'force-dynamic';

const TABS = [
  { key: 'details', label: 'Details' },
  { key: 'licenses', label: 'Licenses' },
  { key: 'components', label: 'Components' },
  { key: 'maintenances', label: 'Maintenances' },
  { key: 'files', label: 'Files' },
  { key: 'history', label: 'History' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

export default async function AssetDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab: tabParam } = await searchParams;
  const tab: TabKey = TABS.some((t) => t.key === tabParam) ? (tabParam as TabKey) : 'details';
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
      files: { include: { uploadedBy: true }, orderBy: { createdAt: 'desc' } },
    },
  });
  if (!asset) notFound();
  const logs = tab === 'history'
    ? await prisma.actionLog.findMany({
        where: { itemType: 'Asset', itemId: assetId },
        include: { user: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      })
    : [];
  const assigned = asset.assignedToId || asset.assignedLocationId || asset.assignedAssetId;
  const cf = (asset.customFields as Record<string, string>) ?? {};
  const value = currentValue(asset.purchaseCost, asset.purchaseDate, asset.model.depreciation?.months ?? null);
  const warrantyEnd = asset.purchaseDate && asset.warrantyMonths
    ? new Date(new Date(asset.purchaseDate).setMonth(asset.purchaseDate.getMonth() + asset.warrantyMonths)) : null;
  const eolDate = asset.purchaseDate && asset.model.eolMonths
    ? new Date(new Date(asset.purchaseDate).setMonth(asset.purchaseDate.getMonth() + asset.model.eolMonths)) : null;

  const rows: [string, React.ReactNode][] = [
    ['Asset Tag', asset.assetTag],
    ['Serial', asset.serial ?? '—'],
    ['Asset Name', asset.name],
    ['Model', asset.model.name],
    ['Model No.', asset.model.modelNumber ?? '—'],
    ['Category', asset.model.category?.name ?? '—'],
    ['Manufacturer', asset.model.manufacturer?.name ?? '—'],
    ['Status', <span key="s" className="badge" style={{ background: asset.status.color }}>{asset.status.name}</span>],
    ['Checked Out To', asset.assignedTo?.name ?? asset.assignedLocation?.name ?? asset.assignedAsset?.name ?? '—'],
    ['Location', asset.location?.name ?? '—'],
    ['Company', asset.company?.name ?? '—'],
    ['Supplier', asset.supplier?.name ?? '—'],
    ['Purchase Date', fmtDate(asset.purchaseDate)],
    ['Purchase Cost', fmtMoney(asset.purchaseCost)],
    ['Book Value', fmtMoney(value)],
    ['Order Number', asset.orderNumber ?? '—'],
    ['Warranty', asset.warrantyMonths ? `${asset.warrantyMonths} months (expires ${fmtDate(warrantyEnd)})` : '—'],
    ['EOL Date', fmtDate(eolDate)],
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

  const counts: Record<string, number> = {
    licenses: asset.seats.length,
    components: asset.components.reduce((s, c) => s + c.qty, 0),
    maintenances: asset.maintenances.length,
    files: asset.files.length,
  };

  return (
    <div>
      <PageHeader title={`${asset.name} — ${asset.assetTag}`} breadcrumb={`Assets / ${asset.assetTag}`}>
        {assigned ? (
          <Link href={`/hardware/${asset.id}/checkin`} className="btn btn-success btn-checkin">Checkin</Link>
        ) : asset.status.type === 'deployable' && !asset.deletedAt ? (
          <Link href={`/hardware/${asset.id}/checkout`} className="btn btn-checkout">Checkout</Link>
        ) : null}
        <Link href={`/hardware/${asset.id}/label`} className="btn btn-default">🏷️ Label</Link>
        {assigned && <Link href={`/hardware/${asset.id}/receipt`} className="btn btn-default">🧾 Receipt</Link>}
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

      {asset.deletedAt && (
        <div className="bg-yellow-50 border border-yellow-300 text-yellow-800 text-sm rounded px-3 py-2 mb-3">
          ⚠️ This asset has been deleted. It will remain in the system as a deleted asset, but will not be available for checkout.
        </div>
      )}

      <nav className="tabs-nav">
        {TABS.map((t) => (
          <Link key={t.key} href={`/hardware/${asset.id}?tab=${t.key}`} className={tab === t.key ? 'active' : ''}>
            {t.label}
            {counts[t.key] !== undefined && counts[t.key] > 0 ? <span className="count">{counts[t.key]}</span> : null}
          </Link>
        ))}
      </nav>

      <div className="card !border-t-0 rounded-t-none">
        <div className="card-body">
          {tab === 'details' && (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
              <div className="xl:col-span-2">
                {asset.imageUrl && <img src={asset.imageUrl} alt={asset.name} className="h-40 object-contain mb-4" />}
                <table className="table">
                  <tbody>
                    {rows.map(([k, v]) => (
                      <tr key={k}><td className="font-semibold w-44 text-gray-600">{k}</td><td>{v}</td></tr>
                    ))}
                  </tbody>
                </table>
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
          )}

          {tab === 'licenses' && (
            <table className="table table-striped">
              <thead><tr><th>License</th><th>Product Key</th><th>Seats</th><th></th></tr></thead>
              <tbody>
                {asset.seats.map((s) => (
                  <tr key={s.id}>
                    <td><Link className="link" href={`/licenses/${s.licenseId}`}>{s.license.name}</Link></td>
                    <td className="font-mono text-xs">{s.license.productKey ?? '—'}</td>
                    <td>{s.license.seats}</td>
                    <td></td>
                  </tr>
                ))}
                {asset.seats.length === 0 && <tr><td colSpan={4} className="text-center text-gray-500 py-4">No licenses assigned to this asset.</td></tr>}
              </tbody>
            </table>
          )}

          {tab === 'components' && (
            <table className="table table-striped">
              <thead><tr><th>Component</th><th>Serial</th><th>Qty Assigned</th><th></th></tr></thead>
              <tbody>
                {asset.components.map((c) => (
                  <tr key={c.id}>
                    <td><Link className="link" href={`/components/${c.componentId}`}>{c.component.name}</Link></td>
                    <td>{c.component.serial ?? '—'}</td>
                    <td>{c.qty}</td>
                    <td></td>
                  </tr>
                ))}
                {asset.components.length === 0 && <tr><td colSpan={4} className="text-center text-gray-500 py-4">No components assigned to this asset.</td></tr>}
              </tbody>
            </table>
          )}

          {tab === 'maintenances' && (
            <table className="table table-striped">
              <thead><tr><th>Title</th><th>Type</th><th>Start</th><th>Completed</th><th>Cost</th><th></th></tr></thead>
              <tbody>
                {asset.maintenances.map((m) => (
                  <tr key={m.id}>
                    <td><Link className="link" href={`/maintenances/${m.id}/edit`}>{m.title}</Link></td>
                    <td>{m.type?.name ?? '—'}</td>
                    <td>{fmtDate(m.startDate)}</td>
                    <td>{fmtDate(m.completionDate)}</td>
                    <td>{fmtMoney(m.cost)}</td>
                    <td></td>
                  </tr>
                ))}
                {asset.maintenances.length === 0 && <tr><td colSpan={6} className="text-center text-gray-500 py-4">No maintenances.</td></tr>}
              </tbody>
            </table>
          )}

          {tab === 'files' && (
            <FileUpload
              assetId={asset.id}
              files={asset.files.map((f) => ({
                id: f.id, filename: f.filename, sizeLabel: fmtSize(f.size),
                uploadedByName: f.uploadedBy?.name ?? null, createdAtLabel: fmtDate(f.createdAt),
              }))}
            />
          )}

          {tab === 'history' && (
            <table className="table table-striped">
              <thead><tr><th>Date</th><th>User</th><th>Action</th><th>Target</th><th>Note</th><th></th></tr></thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap">{fmtDateTime(l.createdAt)}</td>
                    <td>{l.user?.name ?? 'System'}</td>
                    <td className="capitalize">{l.actionType}</td>
                    <td>{l.targetLabel ?? '—'}</td>
                    <td>{l.note ?? '—'}</td>
                    <td>{l.actionType === 'checkout' ? <Link className="link" href={`/hardware/${asset.id}/receipt`}>🧾 Receipt</Link> : null}</td>
                  </tr>
                ))}
                {logs.length === 0 && <tr><td colSpan={6} className="text-center text-gray-500 py-4">No history yet.</td></tr>}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
