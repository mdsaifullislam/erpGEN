import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, requirePermission } from '@/lib/auth';
import { fmtDate, fmtMoney } from '@/lib/utils';
import { saveReportTemplateAction, deleteReportTemplateAction } from '@/lib/actions/reports';
import PageHeader from '@/components/PageHeader';
import DeleteButton from '@/components/DeleteButton';

export const dynamic = 'force-dynamic';

const ASSET_COLUMNS = [
  { key: 'assetTag', label: 'Asset Tag' },
  { key: 'name', label: 'Name' },
  { key: 'serial', label: 'Serial' },
  { key: 'model', label: 'Model' },
  { key: 'category', label: 'Category' },
  { key: 'status', label: 'Status' },
  { key: 'location', label: 'Location' },
  { key: 'company', label: 'Company' },
  { key: 'assignedTo', label: 'Checked Out To' },
  { key: 'purchaseDate', label: 'Purchase Date' },
  { key: 'purchaseCost', label: 'Purchase Cost' },
  { key: 'orderNumber', label: 'Order Number' },
  { key: 'warrantyMonths', label: 'Warranty (months)' },
  { key: 'expectedCheckin', label: 'Expected Checkin' },
  { key: 'nextAuditDate', label: 'Next Audit' },
];

const ITEM_COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'serial', label: 'Serial' },
  { key: 'itemNo', label: 'Item No.' },
  { key: 'category', label: 'Category' },
  { key: 'location', label: 'Location' },
  { key: 'company', label: 'Company' },
  { key: 'supplier', label: 'Supplier' },
  { key: 'qty', label: 'Qty Total' },
  { key: 'remaining', label: 'Remaining' },
  { key: 'minQty', label: 'Min Qty' },
  { key: 'purchaseCost', label: 'Purchase Cost' },
  { key: 'purchaseDate', label: 'Purchase Date' },
  { key: 'orderNumber', label: 'Order Number' },
];

const TYPES = [
  { key: 'assets', label: 'Assets', title: 'Custom Asset Report' },
  { key: 'components', label: 'Components', title: 'Custom Component Report' },
  { key: 'consumables', label: 'Consumables', title: 'Custom Consumable Report' },
] as const;

export default async function CustomReportPage({
  searchParams,
}: {
  searchParams: Promise<{ cols?: string | string[]; status?: string; category?: string; location?: string; type?: string; template?: string }>;
}) {
  await requirePermission('reports.view');
  const me = await getCurrentUser();
  const sp = await searchParams;
  const type = TYPES.some((t) => t.key === sp.type) ? (sp.type as string) : 'assets';
  const ALL_COLUMNS = type === 'assets' ? ASSET_COLUMNS : ITEM_COLUMNS;

  // Saved template application
  let templateCols: string[] | null = null;
  let filters: { status?: string; category?: string; location?: string } = { status: sp.status, category: sp.category, location: sp.location };
  if (sp.template && me) {
    const tpl = await prisma.reportTemplate.findFirst({ where: { id: parseInt(sp.template, 10), userId: me.id, kind: type } });
    if (tpl) {
      const cfg = (tpl.config as { columns?: string[]; filters?: Record<string, string> }) ?? {};
      templateCols = cfg.columns ?? [];
      const f = cfg.filters ?? {};
      filters = { status: f.status, category: f.category, location: f.location };
    }
  }
  const selected = templateCols ?? (sp.cols ? (Array.isArray(sp.cols) ? sp.cols : sp.cols.split(',')) : ALL_COLUMNS.slice(0, 5).map((c) => c.key));

  const [statuses, categories, locations, templates] = await Promise.all([
    prisma.statusLabel.findMany({ orderBy: { id: 'asc' } }),
    prisma.category.findMany({ orderBy: { name: 'asc' } }),
    prisma.location.findMany({ orderBy: { name: 'asc' } }),
    me ? prisma.reportTemplate.findMany({ where: { userId: me.id, kind: type }, orderBy: { name: 'asc' } }) : Promise.resolve([]),
  ]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let rows: any[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let cell: (r: any, key: string) => string = () => '—';
  if (type === 'assets') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = { deletedAt: null };
    if (filters.status) where.statusId = parseInt(filters.status, 10);
    if (filters.location) where.locationId = parseInt(filters.location, 10);
    if (filters.category) where.model = { categoryId: parseInt(filters.category, 10) };
    rows = await prisma.asset.findMany({
      where,
      include: { model: { include: { category: true } }, status: true, location: true, company: true, assignedTo: true },
      orderBy: { id: 'asc' },
      take: 1000,
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    cell = (a: any, key: string): string => {
      switch (key) {
        case 'assetTag': return a.assetTag;
        case 'name': return a.name;
        case 'serial': return a.serial ?? '—';
        case 'model': return a.model.name;
        case 'category': return a.model.category?.name ?? '—';
        case 'status': return a.status.name;
        case 'location': return a.location?.name ?? '—';
        case 'company': return a.company?.name ?? '—';
        case 'assignedTo': return a.assignedTo?.name ?? '—';
        case 'purchaseDate': return fmtDate(a.purchaseDate);
        case 'purchaseCost': return fmtMoney(a.purchaseCost);
        case 'orderNumber': return a.orderNumber ?? '—';
        case 'warrantyMonths': return a.warrantyMonths != null ? String(a.warrantyMonths) : '—';
        case 'expectedCheckin': return fmtDate(a.expectedCheckin);
        case 'nextAuditDate': return fmtDate(a.nextAuditDate);
        default: return '—';
      }
    };
  } else {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = { deletedAt: null };
    if (filters.location) where.locationId = parseInt(filters.location, 10);
    if (filters.category) where.categoryId = parseInt(filters.category, 10);
    rows = type === 'components'
      ? await prisma.component.findMany({ where, include: { category: true, location: true, company: true, assets: true }, orderBy: { id: 'asc' }, take: 1000 })
      : await prisma.consumable.findMany({ where, include: { category: true, location: true, company: true, supplier: true }, orderBy: { id: 'asc' }, take: 1000 });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    cell = (x: any, key: string): string => {
      switch (key) {
        case 'name': return x.name;
        case 'serial': return x.serial ?? '—';
        case 'itemNo': return x.itemNo ?? '—';
        case 'category': return x.category?.name ?? '—';
        case 'location': return x.location?.name ?? '—';
        case 'company': return x.company?.name ?? '—';
        case 'supplier': return x.supplier?.name ?? '—';
        case 'qty': return String(x.qty);
        case 'remaining': return type === 'components' ? String(x.qty - (x.assets ?? []).reduce((t: number, a: { qty: number }) => t + a.qty, 0)) : String(x.qty);
        case 'minQty': return x.minQty != null ? String(x.minQty) : '—';
        case 'purchaseCost': return fmtMoney(x.purchaseCost);
        case 'purchaseDate': return fmtDate(x.purchaseDate);
        case 'orderNumber': return x.orderNumber ?? '—';
        default: return '—';
      }
    };
  }

  const exportModule = type === 'assets' ? 'custom' : `custom-${type}`;
  const csvParams = new URLSearchParams({ module: exportModule, cols: selected.join(',') });
  if (filters.status) csvParams.set('status', filters.status);
  if (filters.category) csvParams.set('category', filters.category);
  if (filters.location) csvParams.set('location', filters.location);
  const visibleCols = ALL_COLUMNS.filter((c) => selected.includes(c.key));

  return (
    <div className="print-landscape">
      <PageHeader title={TYPES.find((t) => t.key === type)?.title ?? 'Custom Report'}>
        <a href={`/api/export?${csvParams.toString()}`} className="btn btn-default">Download CSV</a>
      </PageHeader>
      <nav className="tabs-nav">
        {TYPES.map((t) => (
          <Link key={t.key} href={`/reports/custom?type=${t.key}`} className={type === t.key ? 'active' : ''}>{t.label}</Link>
        ))}
      </nav>

      {templates.length > 0 && (
        <div className="card mb-3 !border-t-0 rounded-t-none">
          <div className="card-body flex flex-wrap gap-2 items-center text-sm">
            <span className="font-semibold">Saved templates:</span>
            {templates.map((t) => (
              <span key={t.id} className="inline-flex items-center gap-1 border rounded px-2 py-1">
                <Link className="link" href={`/reports/custom?type=${type}&template=${t.id}`}>{t.name}</Link>
                <form action={deleteReportTemplateAction.bind(null, t.id)} className="inline">
                  <DeleteButton label="✕" confirmText="Delete this saved template?" />
                </form>
              </span>
            ))}
          </div>
        </div>
      )}

      <form method="get" className="card mb-3 print-hide">
        <input type="hidden" name="type" value={type} />
        <div className="card-body space-y-3">
          <div>
            <span className="label">Columns</span>
            <div className="flex flex-wrap gap-3">
              {ALL_COLUMNS.map((c) => (
                <label key={c.key} className="flex items-center gap-1 text-sm">
                  <input type="checkbox" name="cols" value={c.key} defaultChecked={selected.includes(c.key)} className="h-4 w-4" />
                  {c.label}
                </label>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 items-end">
            {type === 'assets' && (
              <div><label className="label">Status</label>
                <select name="status" className="input w-40" defaultValue={filters.status ?? ''}>
                  <option value="">All</option>
                  {statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select></div>
            )}
            <div><label className="label">Category</label>
              <select name="category" className="input w-40" defaultValue={filters.category ?? ''}>
                <option value="">All</option>
                {categories.filter((c) => type === 'assets' ? ['asset', 'model'].includes(c.type) : c.type === type.slice(0, -1)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select></div>
            <div><label className="label">Location</label>
              <select name="location" className="input w-40" defaultValue={filters.location ?? ''}>
                <option value="">All</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select></div>
            <button className="btn btn-primary" type="submit">Run Report</button>
          </div>
        </div>
      </form>

      <form action={saveReportTemplateAction} className="card mb-3 print-hide">
        <div className="card-body flex flex-wrap gap-2 items-end">
          <input type="hidden" name="type" value={type} />
          {selected.map((c) => <input key={c} type="hidden" name="cols" value={c} />)}
          {filters.status && <input type="hidden" name="status" value={filters.status} />}
          {filters.category && <input type="hidden" name="category" value={filters.category} />}
          {filters.location && <input type="hidden" name="location" value={filters.location} />}
          <div><label className="label">Save current view as template</label>
            <input name="templateName" className="input w-64" placeholder="Template name…" required /></div>
          <button className="btn btn-default" type="submit">Save Template</button>
        </div>
      </form>

      <div className="card">
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr>{visibleCols.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>{visibleCols.map((c) => <td key={c.key}>{cell(r, c.key)}</td>)}</tr>
              ))}
              {rows.length === 0 && <tr><td className="text-center text-gray-500 py-6">No items match.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
