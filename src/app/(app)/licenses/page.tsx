import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { fmtDate } from '@/lib/utils';
import PageHeader, { CreateButton } from '@/components/PageHeader';
import ColumnChooser from '@/components/ColumnChooser';
import Pagination from '@/components/Pagination';
import { parsePagination, paginate } from '@/lib/pagination';

export const dynamic = 'force-dynamic';

export default async function LicensesPage({ searchParams }: { searchParams: Promise<{ q?: string; error?: string; page?: string; pageSize?: string }> }) {
  const sp = await searchParams;
  const { q, error } = sp;
  const where = q ? { OR: [{ name: { contains: q, mode: 'insensitive' as const } }, { productKey: { contains: q, mode: 'insensitive' as const } }] } : {};
  const meta = paginate(await prisma.license.count({ where }), parsePagination(sp));
  const licenses = await prisma.license.findMany({
    where,
    include: { manufacturer: true, category: true, licenseSeats: true },
    orderBy: { id: 'desc' },
    skip: meta.skip,
    take: meta.take,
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
      <form method="get" className="mb-3 flex gap-2 print-hide" role="search">
        <input type="hidden" name="pageSize" value={meta.pageSize} />
        <input name="q" defaultValue={q ?? ''} placeholder="Search…" aria-label="Search licenses" className="input max-w-xs" />
        <button className="btn btn-default" type="submit">Search</button>
      </form>
      <div className="card">
        <div className="overflow-x-auto">
          <table className="table">
            <caption className="sr-only">Software licenses</caption>
            <thead><tr><th scope="col">Name</th><th scope="col" data-col="key">Product Key</th><th scope="col" data-col="expires">Expiration</th><th scope="col" data-col="manufacturer">Manufacturer</th><th scope="col" data-col="total">Total</th><th scope="col" data-col="avail">Avail</th><th scope="col">% Remaining</th><th scope="col" className="print-hide">Actions</th></tr></thead>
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
                      <div role="progressbar" aria-label={`${pct}% of seats remaining for ${l.name}`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="w-28 bg-gray-200 rounded h-2 inline-block align-middle mr-2"><div className="bg-[#3c8dbc] h-2 rounded" style={{ width: `${pct}%` }} /></div>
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
                <td colSpan={4}>Totals (this page: {licenses.length} of {meta.total} licenses)</td>
                <td>{licenses.reduce((s, l) => s + l.seats, 0)}</td>
                <td>{licenses.reduce((s, l) => s + (l.seats - l.licenseSeats.filter((x) => x.assetId || x.assignedToId).length), 0)}</td>
                <td></td><td></td>
              </tr>
            </tfoot>
          </table>
        </div>
        <Pagination basePath="/licenses" label="Licenses" meta={meta} params={{ q }} />
      </div>
    </div>
  );
}
