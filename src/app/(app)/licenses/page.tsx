import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { fmtDate } from '@/lib/utils';
import PageHeader, { CreateButton } from '@/components/PageHeader';
import ColumnChooser from '@/components/ColumnChooser';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function LicensesPage({ searchParams }: { searchParams: Promise<{ q?: string; error?: string }> }) {
  await requirePermission('licenses.view');
  const { q, error } = await searchParams;
  const licenses = await prisma.license.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { productKey: { contains: q, mode: 'insensitive' } }] } : {},
    include: { manufacturer: true, category: true, licenseSeats: true },
    orderBy: { id: 'desc' },
    take: 500,
  });
  return (
    <div>
      <PageHeader title="Software Licenses">
        <a href="/api/export?module=licenses" className="btn btn-default">Export</a>
        <CreateButton href="/licenses/new" label="Create New" />
      </PageHeader>
      {error && <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2 mb-3">{error}</div>}
      <div className="flex justify-end mb-2 print-hide">
        <ColumnChooser storageKey="cols-licenses" columns={[
          { key: 'key', label: 'Product Key' }, { key: 'expires', label: 'Expiration' },
          { key: 'manufacturer', label: 'Manufacturer' }, { key: 'total', label: 'Total Seats' }, { key: 'avail', label: 'Available' },
        ]} />
      </div>
      <form method="get" className="mb-3 flex gap-2 print-hide">
        <input name="q" defaultValue={q ?? ''} placeholder="Search…" className="input max-w-xs" />
        <button className="btn btn-default" type="submit">Search</button>
      </form>
      <div className="card">
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Name</th><th data-col="key">Product Key</th><th data-col="expires">Expiration</th><th data-col="manufacturer">Manufacturer</th><th data-col="total">Total</th><th data-col="avail">Avail</th><th>% Remaining</th><th className="print-hide">Actions</th></tr></thead>
            <tbody>
              {licenses.map((l) => {
                const used = l.licenseSeats.filter((s) => s.assetId || s.assignedToId).length;
                const avail = l.seats - used;
                const pct = l.seats > 0 ? Math.round((avail / l.seats) * 1000) / 10 : 0;
                return (
                  <tr key={l.id}>
                    <td><Link className="link font-medium" href={`/licenses/${l.id}`}>{l.name}</Link></td>
                    <td data-col="key" className="font-mono text-xs">{l.productKey ?? '—'}</td>
                    <td data-col="expires">{fmtDate(l.expirationDate)}</td>
                    <td data-col="manufacturer">{l.manufacturer?.name ?? '—'}</td>
                    <td data-col="total">{l.seats}</td>
                    <td data-col="avail">{avail}</td>
                    <td>
                      <div className="w-28 bg-gray-200 rounded h-2 inline-block align-middle mr-2"><div className="bg-[#3c8dbc] h-2 rounded" style={{ width: `${pct}%` }} /></div>
                      {pct}%
                    </td>
                    <td className="whitespace-nowrap print-hide">
                      <Link href={`/licenses/${l.id}`} className="btn btn-default btn-sm mr-1">Seats</Link>
                      <Link href={`/licenses/${l.id}/edit`} className="btn btn-default btn-sm">Edit</Link>
                    </td>
                  </tr>
                );
              })}
              {licenses.length === 0 && <tr><td colSpan={8} className="text-center text-gray-500 py-6">No licenses found.</td></tr>}
            </tbody>
            <tfoot>
              <tr className="font-semibold bg-gray-50">
                <td colSpan={4}>Totals ({licenses.length} licenses)</td>
                <td>{licenses.reduce((s, l) => s + l.seats, 0)}</td>
                <td>{licenses.reduce((s, l) => s + (l.seats - l.licenseSeats.filter((x) => x.assetId || x.assignedToId).length), 0)}</td>
                <td></td><td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
