import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import PageHeader, { CreateButton } from '@/components/PageHeader';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function KitsPage() {
  await requirePermission('kits.view');
  const kits = await prisma.kit.findMany({
    include: { category: true, _count: { select: { models: true, licenses: true, accessories: true, consumables: true, components: true } } },
    orderBy: { id: 'desc' },
  });
  return (
    <div>
      <PageHeader title="Predefined Kits">
        <CreateButton href="/kits/new" label="Create New" />
      </PageHeader>
      <div className="card">
        <table className="table">
          <thead><tr><th>Name</th><th>Category</th><th>Models</th><th>Licenses</th><th>Accessories</th><th>Consumables</th><th>Components</th><th className="print-hide">Actions</th></tr></thead>
          <tbody>
            {kits.map((k) => (
              <tr key={k.id}>
                <td><Link className="link font-medium" href={`/kits/${k.id}`}>{k.name}</Link></td>
                <td>{k.category?.name ?? '—'}</td>
                <td>{k._count.models}</td><td>{k._count.licenses}</td><td>{k._count.accessories}</td><td>{k._count.consumables}</td><td>{k._count.components}</td>
                <td className="print-hide"><Link href={`/kits/${k.id}`} className="btn btn-default btn-sm">View / Checkout</Link></td>
              </tr>
            ))}
            {kits.length === 0 && <tr><td colSpan={8} className="text-center text-gray-500 py-6">No kits yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
