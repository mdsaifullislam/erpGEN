import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { fmtMoney, fmtDate, currentValue, displayName } from '@/lib/utils';
import { getCurrentUser } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import ColumnChooser from '@/components/ColumnChooser';
import { bulkCheckoutAction, bulkCheckinAction, bulkEditAction, bulkDeleteAction, bulkLabelsAction } from '@/lib/actions/assets';
import PageHeader, { CreateButton } from '@/components/PageHeader';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function HardwareListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tag?: string; filter?: string; status?: string; category?: string; model?: string; location?: string; company?: string; supplier?: string; department?: string }>;
}) {
  await requirePermission('assets.view');
  const sp = await searchParams;
  const [me, settings] = await Promise.all([getCurrentUser(), getSettings()]);
  if (sp.tag) {
    const found = await prisma.asset.findUnique({ where: { assetTag: sp.tag.trim() } });
    if (found) redirect(`/hardware/${found.id}`);
  }
  const now = new Date();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {};
  if (sp.filter === 'deleted') where.deletedAt = { not: null };
  else where.deletedAt = null;
  if (sp.filter === 'deployed') where.assignedToId = { not: null };
  if (sp.filter === 'ready') { where.assignedToId = null; where.status = { type: 'deployable' }; }
  if (sp.filter === 'pending') where.status = { type: 'pending' };
  if (sp.filter === 'archived') where.status = { type: 'archived' };
  if (sp.filter === 'undeployable') where.status = { type: 'undeployable' };
  if (sp.filter === 'requestable') where.requestable = true;
  if (sp.filter === 'checkin-due') {
    where.expectedCheckin = { not: null, lte: new Date(now.getTime() + 30 * 86400000) };
    where.assignedToId = { not: null };
  }
  if (sp.status) where.statusId = parseInt(sp.status, 10);
  if (sp.model) where.modelId = parseInt(sp.model, 10);
  if (sp.location) where.locationId = parseInt(sp.location, 10);
  if (sp.company) where.companyId = parseInt(sp.company, 10);
  if (sp.supplier) where.supplierId = parseInt(sp.supplier, 10);
  // Full multiple companies: non-superadmins only see their own company's items.
  if (settings.full_multiple_companies === '1' && me && me.role !== 'superadmin' && me.companyId) {
    where.companyId = me.companyId;
  }
  if (sp.department) where.assignedTo = { departmentId: parseInt(sp.department, 10) };
  if (sp.category) where.model = { categoryId: parseInt(sp.category, 10) };
  if (sp.q) {
    where.OR = [
      { name: { contains: sp.q, mode: 'insensitive' } },
      { assetTag: { contains: sp.q, mode: 'insensitive' } },
      { serial: { contains: sp.q, mode: 'insensitive' } },
    ];
  }
  const [assetsRaw, statuses, categories, models, locations, users, companies, suppliers, departments, listFields] = await Promise.all([
    prisma.asset.findMany({
      where,
      include: {
        model: { include: { category: true, manufacturer: true, depreciation: true } },
        status: true, location: true, assignedTo: true, company: true, supplier: true,
      },
      orderBy: { id: 'desc' },
      take: 500,
    }),
    prisma.statusLabel.findMany({ orderBy: { id: 'asc' } }),
    prisma.category.findMany({ where: { type: { in: ['asset', 'model'] } }, orderBy: { name: 'asc' } }),
    prisma.assetModel.findMany({ orderBy: { name: 'asc' } }),
    prisma.location.findMany({ orderBy: { name: 'asc' } }),
    prisma.user.findMany({ where: { deletedAt: null }, orderBy: { name: 'asc' } }),
    prisma.company.findMany({ orderBy: { name: 'asc' } }),
    prisma.supplier.findMany({ orderBy: { name: 'asc' } }),
    prisma.department.findMany({ orderBy: { name: 'asc' } }),
    prisma.customField.findMany({ where: { showInList: true }, orderBy: { id: 'asc' } }),
  ]);

  const assets = sp.filter === 'past-eol'
    ? assetsRaw.filter((a) => {
        if (!a.purchaseDate || !a.model.eolMonths) return false;
        const eol = new Date(a.purchaseDate);
        eol.setMonth(eol.getMonth() + a.model.eolMonths);
        return eol < now;
      })
    : assetsRaw;

  const titles: Record<string, string> = {
    deployed: 'Deployed Assets', ready: 'Ready to Deploy', pending: 'Pending Assets',
    archived: 'Archived Assets', deleted: 'Deleted Assets', undeployable: 'Un-deployable Assets',
    'checkin-due': 'Due for Checkin', 'past-eol': 'Past EOL Assets', requestable: 'Requestable Assets',
  };

  return (
    <div>
      <PageHeader title={sp.filter ? titles[sp.filter] ?? 'Assets' : 'All Assets'}>
        <a href="/api/export?module=assets" className="btn btn-default">Export</a>
        <Link href="/import" className="btn btn-default">Import Assets</Link>
        <CreateButton href="/hardware/new" label="Create New" />
      </PageHeader>

      <div className="flex flex-wrap gap-2 mb-3 items-center">
        {statuses.filter((st) => st.showInNav).map((st) => (
          <Link key={st.id} href={`/hardware?status=${st.id}`} className="btn btn-default btn-sm">
            <span className="inline-block w-2.5 h-2.5 rounded-full mr-1" style={{ background: st.color }} />{st.name}
          </Link>
        ))}
        <span className="ml-auto">
          <ColumnChooser storageKey="cols-hardware" columns={[
            { key: 'image', label: 'Image' }, { key: 'company', label: 'Company' }, { key: 'serial', label: 'Serial' },
            { key: 'modelno', label: 'Model No.' }, { key: 'category', label: 'Category' }, { key: 'manufacturer', label: 'Manufacturer' },
            { key: 'supplier', label: 'Supplier' }, { key: 'purchasedate', label: 'Purchase Date' }, { key: 'purchasecost', label: 'Purchase Cost' },
            { key: 'bookvalue', label: 'Book Value' }, { key: 'ordernumber', label: 'Order Number' }, { key: 'expectedcheckin', label: 'Expected Checkin' },
          ]} />
        </span>
      </div>

      <form method="get" className="card mb-3 print-hide">
        <div className="card-body flex flex-wrap gap-2 items-end">
          <div><label className="label">Search</label><input name="q" defaultValue={sp.q ?? ''} className="input w-48" placeholder="Name, tag, serial" /></div>
          <div><label className="label">Status</label>
            <select name="status" className="input w-40" defaultValue={sp.status ?? ''}>
              <option value="">All</option>
              {statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select></div>
          <div><label className="label">Category</label>
            <select name="category" className="input w-40" defaultValue={sp.category ?? ''}>
              <option value="">All</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          <div><label className="label">Model</label>
            <select name="model" className="input w-44" defaultValue={sp.model ?? ''}>
              <option value="">All</option>
              {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select></div>
          <div><label className="label">Location</label>
            <select name="location" className="input w-40" defaultValue={sp.location ?? ''}>
              <option value="">All</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select></div>
          <div><label className="label">Company</label>
            <select name="company" className="input w-40" defaultValue={sp.company ?? ''}>
              <option value="">All</option>
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          <div><label className="label">Supplier</label>
            <select name="supplier" className="input w-40" defaultValue={sp.supplier ?? ''}>
              <option value="">All</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select></div>
          <div><label className="label">Department</label>
            <select name="department" className="input w-40" defaultValue={sp.department ?? ''}>
              <option value="">All</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select></div>
          <button className="btn btn-primary" type="submit">Filter</button>
          <Link href="/hardware" className="btn btn-default">Reset</Link>
          <Link href="/hardware?filter=deleted" className="btn btn-default">Show Deleted Assets</Link>
        </div>
      </form>

      <form>
        <div className="card mb-3 print-hide">
          <div className="card-body flex flex-wrap gap-2 items-end">
            <div><label className="label">Bulk checkout to</label>
              <select name="bulkTargetType" className="input w-32">
                <option value="user">User</option>
                <option value="location">Location</option>
                <option value="asset">Asset</option>
              </select></div>
            <div><label className="label">User</label>
              <select name="assignedUserId" className="input w-48">
                <option value="">— Select user —</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select></div>
            <div><label className="label">Location</label>
              <select name="assignedLocationId" className="input w-44">
                <option value="">— Select location —</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select></div>
            <div><label className="label">Asset</label>
              <select name="assignedAssetId" className="input w-52">
                <option value="">— Select asset —</option>
                {assets.map((a) => <option key={a.id} value={a.id}>{a.assetTag} — {a.name}</option>)}
              </select></div>
            <button className="btn btn-checkout" formAction={bulkCheckoutAction}>Bulk Checkout</button>
            <button className="btn btn-success" formAction={bulkCheckinAction}>Bulk Checkin</button>
            <div><label className="label">Bulk edit status</label>
              <select name="statusId" className="input w-40">
                <option value="">— Keep —</option>
                {statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select></div>
            <div><label className="label">Bulk edit location</label>
              <select name="locationId" className="input w-40">
                <option value="">— Keep —</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select></div>
            <button className="btn btn-primary" formAction={bulkEditAction}>Bulk Edit</button>
            <button className="btn btn-danger" formAction={bulkDeleteAction}>Bulk Delete</button>
            <button className="btn btn-default" formAction={bulkLabelsAction}>🏷️ Print Labels</button>
            <Link href="/hardware/labels" className="btn btn-default">Label Picker</Link>
          </div>
        </div>

        <div className="card">
          <div className="overflow-x-auto">
            <table className="table table-striped">
              <thead>
                <tr>
                  <th></th><th data-col="image">Image</th><th>Asset Tag</th><th>Asset Name</th><th data-col="company">Company</th><th data-col="serial">Serial</th><th>Model</th><th data-col="modelno">Model No.</th><th data-col="category">Category</th>
                  <th>Status</th><th>Checked Out To</th><th>Location</th><th data-col="manufacturer">Manufacturer</th><th data-col="supplier">Supplier</th><th data-col="purchasedate">Purchase Date</th>
                  <th data-col="purchasecost">Purchase Cost</th><th data-col="bookvalue">Book Value</th><th data-col="ordernumber">Order Number</th><th data-col="expectedcheckin">Expected Checkin</th>
                  {listFields.map((f) => <th key={f.id}>{f.name}</th>)}
                  <th className="print-hide">Checkin/Checkout</th><th className="print-hide">Actions</th>
                </tr>
              </thead>
              <tbody>
                {assets.map((a) => {
                  const cf = (a.customFields as Record<string, string>) ?? {};
                  return (
                  <tr key={a.id}>
                    <td><input type="checkbox" name="ids" value={a.id} className="h-4 w-4" /></td>
                    <td data-col="image">{a.imageUrl ? <img src={a.imageUrl} alt="" className="h-9 w-9 object-cover rounded" /> : <span className="text-gray-300">🖼️</span>}</td>
                    <td><Link className="link font-medium" href={`/hardware/${a.id}`}>{a.assetTag}</Link></td>
                    <td>{a.name}</td>
                    <td data-col="company">{a.company?.name ?? '—'}</td>
                    <td data-col="serial">{a.serial ?? '—'}</td>
                    <td>{a.model.name}</td>
                    <td data-col="modelno">{a.model.modelNumber ?? '—'}</td>
                    <td data-col="category">{a.model.category?.name ?? '—'}</td>
                    <td><span className="badge" style={{ background: a.status.color }}>{a.status.name}</span></td>
                    <td>{a.assignedTo ? displayName(a.assignedTo.name, settings.name_display_format) : a.assignedLocationId ? '📍 Location' : a.assignedAssetId ? '💻 Asset' : '—'}</td>
                    <td>{a.location?.name ?? '—'}</td>
                    <td data-col="manufacturer">{a.model.manufacturer?.name ?? '—'}</td>
                    <td data-col="supplier">{a.supplier?.name ?? '—'}</td>
                    <td data-col="purchasedate" className="whitespace-nowrap">{fmtDate(a.purchaseDate)}</td>
                    <td data-col="purchasecost">{fmtMoney(a.purchaseCost)}</td>
                    <td data-col="bookvalue">{fmtMoney(currentValue(a.purchaseCost, a.purchaseDate, a.model.depreciation?.months ?? null, a.model.depreciation?.floor ?? null))}</td>
                    <td data-col="ordernumber">{a.orderNumber ?? '—'}</td>
                    <td data-col="expectedcheckin" className="whitespace-nowrap">{a.expectedCheckin ? <span className={a.expectedCheckin < new Date() ? 'text-red-600 font-semibold' : ''}>{fmtDate(a.expectedCheckin)}</span> : '—'}</td>
                    {listFields.map((f) => <td key={f.id}>{cf[f.name] ?? '—'}</td>)}
                    <td className="print-hide">
                      {a.assignedToId || a.assignedLocationId || a.assignedAssetId ? (
                        <Link href={`/hardware/${a.id}/checkin`} className="btn btn-success btn-sm">Checkin</Link>
                      ) : a.status.type === 'deployable' && !a.deletedAt ? (
                        <Link href={`/hardware/${a.id}/checkout`} className="btn btn-checkout btn-sm">Checkout</Link>
                      ) : <span className="text-gray-400 text-xs">—</span>}
                    </td>
                    <td className="whitespace-nowrap print-hide">
                      <Link href={`/hardware/${a.id}/edit`} className="btn btn-default btn-sm mr-1" title="Edit">✏️</Link>
                      <Link href={`/hardware/${a.id}/label`} className="btn btn-default btn-sm" title="Label">🏷️</Link>
                    </td>
                  </tr>
                  );
                })}
                {assets.length === 0 && (
                  <tr><td colSpan={21 + listFields.length} className="text-center text-gray-500 py-6">No assets found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2 text-sm text-gray-500 border-t">{assets.length} row(s) · Purchase dates from {fmtDate(assets[assets.length - 1]?.purchaseDate)}</div>
        </div>
      </form>
    </div>
  );
}
