import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, hasPermission } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import { fmtDate, fmtDateTime, fmtMoney, currentValue } from '@/lib/utils';
import { deleteAssetAction, restoreAssetAction, cloneAssetAction, auditAssetAction, addAssetNoteAction } from '@/lib/actions/assets';
import { qrSvg } from '@/lib/barcode';
import PageHeader from '@/components/PageHeader';
import DeleteButton from '@/components/DeleteButton';
import FileUpload from '@/components/FileUpload';
import { fmtSize } from '@/lib/files';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const TABS = [
  { key: 'details', label: 'Details' },
  { key: 'licenses', label: 'Licenses' },
  { key: 'components', label: 'Components' },
  { key: 'assets', label: 'Assets' },
  { key: 'accessories', label: 'Accessories' },
  { key: 'maintenances', label: 'Maintenances' },
  { key: 'audits', label: 'Audits' },
  { key: 'notes', label: 'Notes' },
  { key: 'files', label: 'Files' },
  { key: 'history', label: 'History' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

export default async function AssetDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  await requirePermission('assets.view');
  const { id } = await params;
  const { tab: tabParam } = await searchParams;
  const tab: TabKey = TABS.some((t) => t.key === tabParam) ? (tabParam as TabKey) : 'details';
  const assetId = parseInt(id, 10);
  const [asset, me, settings] = await Promise.all([
    prisma.asset.findUnique({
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
        checkedOutAssets: { include: { model: true, status: true } },
      },
    }),
    getCurrentUser(),
    getSettings(),
  ]);
  if (!asset) notFound();
  const canSeeCosts = me ? hasPermission(me, 'self.view_costs') || hasPermission(me, 'assets.view') || me.role !== 'user' : false;
  const canSeeEncrypted = me ? me.role === 'superadmin' || hasPermission(me, 'admin') : false;

  const [logs, auditLogs, noteLogs, userAccessories] = await Promise.all([
    tab === 'history'
      ? prisma.actionLog.findMany({ where: { itemType: 'Asset', itemId: assetId }, include: { user: true }, orderBy: { createdAt: 'desc' }, take: 100 })
      : Promise.resolve([]),
    tab === 'audits'
      ? prisma.actionLog.findMany({ where: { itemType: 'Asset', itemId: assetId, actionType: 'audit' }, include: { user: true }, orderBy: { createdAt: 'desc' }, take: 100 })
      : Promise.resolve([]),
    tab === 'notes'
      ? prisma.actionLog.findMany({ where: { itemType: 'Asset', itemId: assetId, actionType: 'note' }, include: { user: true }, orderBy: { createdAt: 'desc' }, take: 100 })
      : Promise.resolve([]),
    asset.assignedToId
      ? prisma.accessoryCheckout.findMany({ where: { assignedToId: asset.assignedToId, checkedInAt: null }, include: { accessory: true }, orderBy: { checkedOutAt: 'desc' } })
      : Promise.resolve([]),
  ]);

  const assigned = asset.assignedToId || asset.assignedLocationId || asset.assignedAssetId;
  const cf = (asset.customFields as Record<string, string>) ?? {};
  const depMonths = asset.model.depreciation?.months ?? null;
  const depFloor = asset.model.depreciation?.floor ?? null;
  const value = currentValue(asset.purchaseCost, asset.purchaseDate, depMonths, depFloor);
  const warrantyEnd = asset.purchaseDate && asset.warrantyMonths
    ? new Date(new Date(asset.purchaseDate).setMonth(asset.purchaseDate.getMonth() + asset.warrantyMonths)) : null;
  const eolDate = asset.purchaseDate && asset.model.eolMonths
    ? new Date(new Date(asset.purchaseDate).setMonth(asset.purchaseDate.getMonth() + asset.model.eolMonths)) : null;

  // Depreciation progress + total cost of ownership (Snipe-IT detail cards).
  const monthsElapsed = asset.purchaseDate && depMonths
    ? Math.min(depMonths, Math.max(0, (Date.now() - asset.purchaseDate.getTime()) / (1000 * 60 * 60 * 24 * 30.4375))) : 0;
  const depPct = depMonths ? Math.round((monthsElapsed / depMonths) * 1000) / 10 : 0;
  const maintenanceCost = asset.maintenances.reduce((s, m) => s + (m.cost ?? 0), 0);
  const componentCost = asset.components.reduce((s, c) => s + (c.component.purchaseCost ?? 0) * c.qty, 0);
  const licenseCost = asset.seats.reduce((s, seat) => s + (seat.license.purchaseCost && seat.license.seats ? seat.license.purchaseCost / seat.license.seats : 0), 0);
  const childAssetCost = asset.checkedOutAssets.reduce((s, a) => s + (a.purchaseCost ?? 0), 0);
  const totalCost = (asset.purchaseCost ?? 0) + maintenanceCost + componentCost + licenseCost + childAssetCost;
  const qr = await qrSvg(asset.assetTag);
  void settings;

  const rows: [string, React.ReactNode][] = [
    ['Asset Tag', asset.assetTag],
    ['UUID', asset.uuid ?? '—'],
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
    ['BYOD', asset.byod ? 'Yes' : 'No'],
    ['Notes', asset.notes ?? '—'],
  ];
  for (const f of asset.model.fieldset?.fields ?? []) {
    const raw = cf[f.name];
    rows.push([f.name, f.encrypted && raw && !canSeeEncrypted ? '•••••••• (encrypted)' : raw ?? '—']);
  }

  const counts: Record<string, number> = {
    licenses: asset.seats.length,
    components: asset.components.reduce((s, c) => s + c.qty, 0),
    assets: asset.checkedOutAssets.length,
    accessories: userAccessories.length,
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
                  <div className="card-header">QR Code</div>
                  <div className="card-body flex justify-center">
                    <div className="w-32 h-32" dangerouslySetInnerHTML={{ __html: qr }} />
                  </div>
                </div>
                {depMonths && asset.purchaseCost ? (
                  <div className="card">
                    <div className="card-header">Depreciation</div>
                    <div className="card-body text-sm space-y-2">
                      <div className="flex justify-between"><span>{Math.round(monthsElapsed)} / {depMonths} months</span><span>{depPct}%</span></div>
                      <div className="w-full bg-gray-200 rounded h-3"><div className="bg-[#dd4b39] h-3 rounded" style={{ width: `${depPct}%` }} /></div>
                      <div className="flex justify-between text-gray-500"><span>Book value</span><span>{fmtMoney(value)}</span></div>
                      {depFloor ? <div className="flex justify-between text-gray-500"><span>Floor value</span><span>{fmtMoney(depFloor)}</span></div> : null}
                    </div>
                  </div>
                ) : null}
                {canSeeCosts && (
                  <div className="card">
                    <div className="card-header">Total Cost of Ownership</div>
                    <div className="card-body text-sm space-y-1">
                      <div className="flex justify-between"><span>Purchase Cost</span><span>{fmtMoney(asset.purchaseCost)}</span></div>
                      <div className="flex justify-between"><span>Maintenances</span><span>{fmtMoney(maintenanceCost)}</span></div>
                      <div className="flex justify-between"><span>Components</span><span>{fmtMoney(componentCost)}</span></div>
                      <div className="flex justify-between"><span>Licenses (per-seat share)</span><span>{fmtMoney(Math.round(licenseCost * 100) / 100)}</span></div>
                      <div className="flex justify-between"><span>Child Assets</span><span>{fmtMoney(childAssetCost)}</span></div>
                      <div className="flex justify-between font-bold border-t pt-1"><span>Total Cost</span><span>{fmtMoney(Math.round(totalCost * 100) / 100)}</span></div>
                    </div>
                  </div>
                )}
                <div className="card print-hide">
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

          {tab === 'assets' && (
            <table className="table table-striped">
              <thead><tr><th>Asset Tag</th><th>Name</th><th>Model</th><th>Status</th></tr></thead>
              <tbody>
                {asset.checkedOutAssets.map((a) => (
                  <tr key={a.id}>
                    <td><Link className="link" href={`/hardware/${a.id}`}>{a.assetTag}</Link></td>
                    <td>{a.name}</td>
                    <td>{a.model.name}</td>
                    <td><span className="badge" style={{ background: a.status.color }}>{a.status.name}</span></td>
                  </tr>
                ))}
                {asset.checkedOutAssets.length === 0 && <tr><td colSpan={4} className="text-center text-gray-500 py-4">No assets are checked out to this asset.</td></tr>}
              </tbody>
            </table>
          )}

          {tab === 'accessories' && (
            <div>
              <p className="text-sm text-gray-500 mb-3">Accessories currently checked out to {asset.assignedTo ? <strong>{asset.assignedTo.name}</strong> : 'the same user as this asset'}.</p>
              <table className="table table-striped">
                <thead><tr><th>Accessory</th><th>Qty</th><th>Checked Out</th></tr></thead>
                <tbody>
                  {userAccessories.map((c) => (
                    <tr key={c.id}>
                      <td><Link className="link" href={`/accessories/${c.accessoryId}`}>{c.accessory.name}</Link></td>
                      <td>{c.qty}</td>
                      <td>{fmtDate(c.checkedOutAt)}</td>
                    </tr>
                  ))}
                  {userAccessories.length === 0 && <tr><td colSpan={3} className="text-center text-gray-500 py-4">No accessories checked out to this asset&apos;s user.</td></tr>}
                </tbody>
              </table>
            </div>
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

          {tab === 'audits' && (
            <table className="table table-striped">
              <thead><tr><th>Date</th><th>Audited By</th><th>Note</th></tr></thead>
              <tbody>
                {auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap">{fmtDateTime(l.createdAt)}</td>
                    <td>{l.user?.name ?? 'System'}</td>
                    <td>{l.note ?? '—'}</td>
                  </tr>
                ))}
                {auditLogs.length === 0 && <tr><td colSpan={3} className="text-center text-gray-500 py-4">This asset has not been audited yet. Last audit: {fmtDate(asset.lastAuditDate)} · Next audit: {fmtDate(asset.nextAuditDate)}</td></tr>}
              </tbody>
            </table>
          )}

          {tab === 'notes' && (
            <div className="space-y-4">
              <form action={addAssetNoteAction.bind(null, asset.id)} className="flex gap-2">
                <input name="note" className="input flex-1" placeholder="Add a note about this asset…" required />
                <button className="btn btn-primary" type="submit">Add Note</button>
              </form>
              <table className="table table-striped">
                <thead><tr><th>Date</th><th>User</th><th>Note</th></tr></thead>
                <tbody>
                  {noteLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="whitespace-nowrap">{fmtDateTime(l.createdAt)}</td>
                      <td>{l.user?.name ?? 'System'}</td>
                      <td>{l.note}</td>
                    </tr>
                  ))}
                  {noteLogs.length === 0 && <tr><td colSpan={3} className="text-center text-gray-500 py-4">No notes yet.</td></tr>}
                </tbody>
              </table>
            </div>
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
