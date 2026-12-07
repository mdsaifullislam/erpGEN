import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { fmtDate } from '@/lib/utils';
import PageHeader, { CreateButton } from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function LicensesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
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
      <form method="get" className="mb-3 flex gap-2">
        <input name="q" defaultValue={q ?? ''} placeholder="Search…" className="input max-w-xs" />
        <button className="btn btn-default" type="submit">Search</button>
      </form>
      <div className="card">
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Name</th><th>Product Key</th><th>Expiration</th><th>Manufacturer</th><th>Total</th><th>Avail</th><th>% Remaining</th><th>Actions</th></tr></thead>
            <tbody>
              {licenses.map((l) => {
                const used = l.licenseSeats.filter((s) => s.assetId || s.assignedToId).length;
                const avail = l.seats - used;
                const pct = l.seats > 0 ? Math.round((avail / l.seats) * 1000) / 10 : 0;
                return (
                  <tr key={l.id}>
                    <td><Link className="link font-medium" href={`/licenses/${l.id}`}>{l.name}</Link></td>
                    <td className="font-mono text-xs">{l.productKey ?? '—'}</td>
                    <td>{fmtDate(l.expirationDate)}</td>
                    <td>{l.manufacturer?.name ?? '—'}</td>
                    <td>{l.seats}</td>
                    <td>{avail}</td>
                    <td>
                      <div className="w-28 bg-gray-200 rounded h-2 inline-block align-middle mr-2"><div className="bg-[#3c8dbc] h-2 rounded" style={{ width: `${pct}%` }} /></div>
                      {pct}%
                    </td>
                    <td className="whitespace-nowrap">
                      <Link href={`/licenses/${l.id}`} className="btn btn-default btn-sm mr-1">Seats</Link>
                      <Link href={`/licenses/${l.id}/edit`} className="btn btn-default btn-sm">Edit</Link>
                    </td>
                  </tr>
                );
              })}
              {licenses.length === 0 && <tr><td colSpan={8} className="text-center text-gray-500 py-6">No licenses found.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
