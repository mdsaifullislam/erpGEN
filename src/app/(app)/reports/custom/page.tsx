import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { fmtDate, fmtMoney } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

const ALL_COLUMNS = [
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

export default async function CustomReportPage({ searchParams }: { searchParams: Promise<{ cols?: string | string[]; status?: string; category?: string; location?: string }> }) {
  await requirePermission('reports.view');
  const sp = await searchParams;
  const selected = sp.cols ? (Array.isArray(sp.cols) ? sp.cols : sp.cols.split(',')) : ['assetTag', 'name', 'model', 'status', 'purchaseCost'];
  const [statuses, categories, locations] = await Promise.all([
    prisma.statusLabel.findMany({ orderBy: { id: 'asc' } }),
    prisma.category.findMany({ where: { type: { in: ['asset', 'model'] } }, orderBy: { name: 'asc' } }),
    prisma.location.findMany({ orderBy: { name: 'asc' } }),
  ]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = { deletedAt: null };
  if (sp.status) where.statusId = parseInt(sp.status, 10);
  if (sp.location) where.locationId = parseInt(sp.location, 10);
  if (sp.category) where.model = { categoryId: parseInt(sp.category, 10) };
  const assets = await prisma.asset.findMany({
    where,
    include: { model: { include: { category: true } }, status: true, location: true, company: true, assignedTo: true },
    orderBy: { id: 'asc' },
    take: 1000,
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cell = (a: any, key: string): string => {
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
  const csvParams = new URLSearchParams({ module: 'custom', cols: selected.join(',') });
  if (sp.status) csvParams.set('status', sp.status);
  if (sp.category) csvParams.set('category', sp.category);
  if (sp.location) csvParams.set('location', sp.location);
  return (
    <div>
      <PageHeader title="Custom Asset Report">
        <a href={`/api/export?${csvParams.toString()}`} className="btn btn-default">Download CSV</a>
      </PageHeader>
      <form method="get" className="card mb-3">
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
            <div><label className="label">Location</label>
              <select name="location" className="input w-40" defaultValue={sp.location ?? ''}>
                <option value="">All</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select></div>
            <button className="btn btn-primary" type="submit">Run Report</button>
          </div>
        </div>
      </form>
      <div className="card">
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr>{ALL_COLUMNS.filter((c) => selected.includes(c.key)).map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
            <tbody>
              {assets.map((a) => (
                <tr key={a.id}>{ALL_COLUMNS.filter((c) => selected.includes(c.key)).map((c) => <td key={c.key}>{cell(a, c.key)}</td>)}</tr>
              ))}
              {assets.length === 0 && <tr><td className="text-center text-gray-500 py-6">No assets match.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
