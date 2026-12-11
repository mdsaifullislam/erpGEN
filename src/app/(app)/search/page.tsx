import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import PageHeader from '@/components/PageHeader';
import { requireAnyPermission, MODULE_VIEW_PERMISSIONS } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const TAKE = 25;

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAnyPermission(MODULE_VIEW_PERMISSIONS);
  const { q } = await searchParams;
  const query = (q ?? '').trim();

  if (query) {
    // Fast path: an exact asset tag jumps straight to the asset.
    const exact = await prisma.asset.findFirst({
      where: { assetTag: { equals: query, mode: 'insensitive' }, deletedAt: null },
      select: { id: true },
    });
    if (exact) redirect(`/hardware/${exact.id}`);
  }

  if (!query) {
    return (
      <div>
        <PageHeader title="Search" />
        <div className="card"><div className="card-body text-gray-500">Type a query in the search box above — it searches assets, people, licenses, accessories, components, consumables and models.</div></div>
      </div>
    );
  }

  const contains = { contains: query, mode: 'insensitive' as const };
  const [assets, users, licenses, accessories, components, consumables, models] = await Promise.all([
    prisma.asset.findMany({
      where: {
        deletedAt: null,
        OR: [
          { assetTag: contains }, { serial: contains }, { name: contains },
          { model: { name: contains } }, { model: { modelNumber: contains } },
        ],
      },
      include: { model: true, status: true, assignedTo: true },
      orderBy: { id: 'desc' },
      take: TAKE,
    }),
    prisma.user.findMany({
      where: { deletedAt: null, OR: [{ name: contains }, { username: contains }, { email: contains }] },
      orderBy: { name: 'asc' },
      take: TAKE,
    }),
    prisma.license.findMany({
      where: { OR: [{ name: contains }, { productKey: contains }] },
      orderBy: { name: 'asc' },
      take: TAKE,
    }),
    prisma.accessory.findMany({
      where: { OR: [{ name: contains }, { modelNumber: contains }] },
      orderBy: { name: 'asc' },
      take: TAKE,
    }),
    prisma.component.findMany({
      where: { OR: [{ name: contains }, { serial: contains }] },
      orderBy: { name: 'asc' },
      take: TAKE,
    }),
    prisma.consumable.findMany({
      where: { OR: [{ name: contains }, { modelNumber: contains }, { itemNo: contains }] },
      orderBy: { name: 'asc' },
      take: TAKE,
    }),
    prisma.assetModel.findMany({
      where: { OR: [{ name: contains }, { modelNumber: contains }] },
      include: { category: true, manufacturer: true },
      orderBy: { name: 'asc' },
      take: TAKE,
    }),
  ]);

  const total = assets.length + users.length + licenses.length + accessories.length + components.length + consumables.length + models.length;

  const Section = ({ title, count, children }: { title: string; count: number; children: React.ReactNode }) =>
    count === 0 ? null : (
      <div className="card">
        <div className="card-header">{title} <span className="badge bg-gray-400">{count}</span></div>
        <div className="overflow-x-auto">{children}</div>
      </div>
    );

  return (
    <div>
      <PageHeader title={`Search results for “${query}”`} breadcrumb="Search" />
      <p className="text-sm text-gray-500 mb-3">{total} result(s) across all modules.</p>

      <Section title="💻 Assets" count={assets.length}>
        <table className="table table-striped">
          <thead><tr><th>Asset Tag</th><th>Name</th><th>Serial</th><th>Model</th><th>Status</th><th>Checked Out To</th></tr></thead>
          <tbody>
            {assets.map((a) => (
              <tr key={a.id}>
                <td><Link className="link font-medium" href={`/hardware/${a.id}`}>{a.assetTag}</Link></td>
                <td>{a.name}</td>
                <td>{a.serial ?? '—'}</td>
                <td>{a.model.name}</td>
                <td><span className="badge" style={{ background: a.status.color }}>{a.status.name}</span></td>
                <td>{a.assignedTo?.name ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="👥 People" count={users.length}>
        <table className="table table-striped">
          <thead><tr><th>Name</th><th>Username</th><th>Email</th><th>Job Title</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td><Link className="link font-medium" href={`/people/${u.id}`}>{u.name}</Link></td>
                <td>{u.username}</td>
                <td>{u.email}</td>
                <td>{u.jobTitle ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="🔑 Licenses" count={licenses.length}>
        <table className="table table-striped">
          <thead><tr><th>Name</th><th>Product Key</th><th>Seats</th></tr></thead>
          <tbody>
            {licenses.map((l) => (
              <tr key={l.id}>
                <td><Link className="link font-medium" href={`/licenses/${l.id}`}>{l.name}</Link></td>
                <td>{l.productKey ?? '—'}</td>
                <td>{l.seats}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="🖱️ Accessories" count={accessories.length}>
        <table className="table table-striped">
          <thead><tr><th>Name</th><th>Model No.</th><th>Qty</th></tr></thead>
          <tbody>
            {accessories.map((a) => (
              <tr key={a.id}>
                <td><Link className="link font-medium" href={`/accessories/${a.id}`}>{a.name}</Link></td>
                <td>{a.modelNumber ?? '—'}</td>
                <td>{a.qty}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="🧩 Components" count={components.length}>
        <table className="table table-striped">
          <thead><tr><th>Name</th><th>Serial</th><th>Qty</th></tr></thead>
          <tbody>
            {components.map((c) => (
              <tr key={c.id}>
                <td><Link className="link font-medium" href={`/components/${c.id}`}>{c.name}</Link></td>
                <td>{c.serial ?? '—'}</td>
                <td>{c.qty}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="🧴 Consumables" count={consumables.length}>
        <table className="table table-striped">
          <thead><tr><th>Name</th><th>Item No.</th><th>Qty</th></tr></thead>
          <tbody>
            {consumables.map((c) => (
              <tr key={c.id}>
                <td><Link className="link font-medium" href={`/consumables/${c.id}`}>{c.name}</Link></td>
                <td>{c.itemNo ?? '—'}</td>
                <td>{c.qty}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="🗂️ Asset Models" count={models.length}>
        <table className="table table-striped">
          <thead><tr><th>Model</th><th>Model No.</th><th>Category</th><th>Manufacturer</th></tr></thead>
          <tbody>
            {models.map((m) => (
              <tr key={m.id}>
                <td><Link className="link font-medium" href={`/hardware?model=${m.id}`}>{m.name}</Link></td>
                <td>{m.modelNumber ?? '—'}</td>
                <td>{m.category?.name ?? '—'}</td>
                <td>{m.manufacturer?.name ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      {total === 0 && (
        <div className="card"><div className="card-body text-gray-500">No matches found for “{query}”. Try an asset tag, serial number, name or email fragment.</div></div>
      )}
    </div>
  );
}
