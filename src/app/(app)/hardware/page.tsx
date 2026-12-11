import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { fmtMoney, fmtDate, currentValue, displayName } from '@/lib/utils';
import { getCurrentUser } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import ColumnChooser from '@/components/ColumnChooser';
import { bulkCheckoutAction, bulkCheckinAction, bulkEditAction, bulkDeleteAction, bulkLabelsAction } from '@/lib/actions/assets';
import PageHeader, { CreateButton } from '@/components/PageHeader';
import Pagination from '@/components/Pagination';
import { parsePagination, paginate } from '@/lib/pagination';

export const dynamic = 'force-dynamic';

export default async function HardwareListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tag?: string; filter?: string; status?: string; category?: string; model?: string; location?: string; company?: string; supplier?: string; department?: string; page?: string; pageSize?: string }>;
}) {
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
  const lookupsPromise = Promise.all([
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

  const requested = parsePagination(sp);
  const assetInclude = {
    model: { include: { category: true, manufacturer: true, depreciation: true } },
    status: true, location: true, assignedTo: true, company: true, supplier: true,
  } as const;
  let meta;
  let assets;
  if (sp.filter === 'past-eol') {
    // EOL is derived (purchaseDate + model.eolMonths), so it cannot be a
    // plain where clause. Filtering after `take: 500` (the old code) gave
    // wrong results past 500 rows; instead scan only id/purchaseDate/eolMonths
    // for candidates, paginate the matching ids, then load that page in full.
    const candidates = await prisma.asset.findMany({
      where: {
        ...where,
        purchaseDate: { not: null },
        model: { ...(where.model ?? {}), eolMonths: { not: null } },
      },
      select: { id: true, purchaseDate: true, model: { select: { eolMonths: true } } },
      orderBy: { id: 'desc' },
    });
    const pastEolIds = candidates
      .filter((a) => {
        if (!a.purchaseDate || !a.model.eolMonths) return false;
        const eol = new Date(a.purchaseDate);
        eol.setMonth(eol.getMonth() + a.model.eolMonths);
        return eol < now;
      })
      .map((a) => a.id);
    meta = paginate(pastEolIds.length, requested);
    const pageIds = pastEolIds.slice(meta.skip, meta.skip + meta.take);
    const rows = await prisma.asset.findMany({
      where: { id: { in: pageIds } },
      include: assetInclude,
    });
    const byId = new Map(rows.map((r) => [r.id, r]));
    assets = pageIds.map((id) => byId.get(id)).filter((r) => r !== undefined);
  } else {
    const total = await prisma.asset.count({ where });
    meta = paginate(total, requested);
    assets = await prisma.asset.findMany({
      where,
      include: assetInclude,
      orderBy: { id: 'desc' },
      skip: meta.skip,
      take: meta.take,
    });
  }
  const [statuses, categories, models, locations, users, companies, suppliers, departments, listFields] =
    await lookupsPromise;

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
          <input type="hidden" name="pageSize" value={meta.pageSize} />
        <div className="card-body flex flex-wrap gap-2 items-end">
          <div><label className="label" htmlFor="hw-q">Search</label><input id="hw-q" name="q" defaultValue={sp.q ?? ''} className="input w-48" placeholder="Name, tag, serial" /></div>
          <div><label className="label" htmlFor="hw-status">Status</label>
            <select id="hw-status" name="status" className="input w-40" defaultValue={sp.status ?? ''}>
              <option value="">All</option>
              {statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select></div>
          <div><label className="label" htmlFor="hw-category">Category</label>
            <select id="hw-category" name="category" className="input w-40" defaultValue={sp.category ?? ''}>
              <option value="">All</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          <div><label className="label" htmlFor="hw-model">Model</label>
            <select id="hw-model" name="model" className="input w-44" defaultValue={sp.model ?? ''}>
              <option value="">All</option>
              {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select></div>
          <div><label className="label" htmlFor="hw-location">Location</label>
            <select id="hw-location" name="location" className="input w-40" defaultValue={sp.location ?? ''}>
              <option value="">All</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select></div>
          <div><label className="label" htmlFor="hw-company">Company</label>
            <select id="hw-company" name="company" className="input w-40" defaultValue={sp.company ?? ''}>
              <option value="">All</option>
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          <div><label className="label" htmlFor="hw-supplier">Supplier</label>
            <select id="hw-supplier" name="supplier" className="input w-40" defaultValue={sp.supplier ?? ''}>
              <option value="">All</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select></div>
          <div><label className="label" htmlFor="hw-department">Department</label>
            <select id="hw-department" name="department" className="input w-40" defaultValue={sp.department ?? ''}>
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
            <div><label className="label" htmlFor="hw-bulk-type">Bulk checkout to</label>
              <select id="hw-bulk-type" name="bulkTargetType" className="input w-32">
                <option value="user">User</option>
                <option value="location">Location</option>
                <option value="asset">Asset</option>
              </select></div>
            <div><label className="label" htmlFor="hw-bulk-user">User</label>
              <select id="hw-bulk-user" name="assignedUserId" className="input w-48">
                <option value="">— Select user —</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select></div>
            <div><label className="label" htmlFor="hw-bulk-location">Location</label>
              <select id="hw-bulk-location" name="assignedLocationId" className="input w-44">
                <option value="">— Select location —</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select></div>
            <div><label className="label" htmlFor="hw-bulk-asset">Asset</label>
              <select id="hw-bulk-asset" name="assignedAssetId" className="input w-52">
                <option value="">— Select asset —</option>
                {assets.map((a) => <option key={a.id} value={a.id}>{a.assetTag} — {a.name}</option>)}
              </select></div>
            <button className="btn btn-checkout" formAction={bulkCheckoutAction}>Bulk Checkout</button>
            <button className="btn btn-success" formAction={bulkCheckinAction}>Bulk Checkin</button>
            <div><label className="label" htmlFor="hw-bulk-status">Bulk edit status</label>
              <select id="hw-bulk-status" name="statusId" className="input w-40">
                <option value="">— Keep —</option>
                {statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select></div>
            <div><label className="label" htmlFor="hw-bulk-edit-location">Bulk edit location</label>
              <select id="hw-bulk-edit-location" name="locationId" className="input w-40">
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
              <caption className="sr-only">Assets</caption>
              <thead>
                <tr>
                  <th scope="col"><span className="sr-only">Select for bulk actions</span></th><th scope="col" data-col="image">Image</th><th scope="col">Asset Tag</th><th scope="col">Asset Name</th><th scope="col" data-col="company">Company</th><th scope="col" data-col="serial">Serial</th><th scope="col">Model</th><th scope="col" data-col="modelno">Model No.</th><th scope="col" data-col="category">Category</th>
                  <th scope="col">Status</th><th scope="col">Checked Out To</th><th scope="col">Location</th><th scope="col" data-col="manufacturer">Manufacturer</th><th scope="col" data-col="supplier">Supplier</th><th scope="col" data-col="purchasedate">Purchase Date</th>
                  <th scope="col" data-col="purchasecost">Purchase Cost</th><th scope="col" data-col="bookvalue">Book Value</th><th scope="col" data-col="ordernumber">Order Number</th><th scope="col" data-col="expectedcheckin">Expected Checkin</th>
                  {listFields.map((f) => <th scope="col" key={f.id}>{f.name}</th>)}
                  <th scope="col" className="print-hide">Checkin/Checkout</th><th scope="col" className="print-hide">Actions</th>
                </tr>
              </thead>
              <tbody>
                {assets.map((a) => {
                  const cf = (a.customFields as Record<string, string>) ?? {};
                  return (
                  <tr key={a.id}>
                    <td><input type="checkbox" name="ids" value={a.id} className="h-4 w-4" aria-label={`Select asset ${a.assetTag} for bulk actions`} /></td>
                    <td data-col="image">{a.imageUrl ? <img src={a.imageUrl} alt="" width={36} height={36} loading="lazy" className="h-9 w-9 object-cover rounded" /> : <span className="text-gray-300">🖼️</span>}</td>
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
                      <Link href={`/hardware/${a.id}/edit`} className="btn btn-default btn-sm mr-1" title="Edit" aria-label={`Edit asset ${a.assetTag}`}><span aria-hidden="true">✏️</span></Link>
                      <Link href={`/hardware/${a.id}/label`} className="btn btn-default btn-sm" title="Label" aria-label={`Print label for asset ${a.assetTag}`}><span aria-hidden="true">🏷️</span></Link>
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
          <Pagination
            basePath="/hardware"
            label="Assets"
            meta={meta}
            params={{ q: sp.q, filter: sp.filter, status: sp.status, category: sp.category, model: sp.model, location: sp.location, company: sp.company, supplier: sp.supplier, department: sp.department }}
          />
        </div>
      </form>
    </div>
  );
}
