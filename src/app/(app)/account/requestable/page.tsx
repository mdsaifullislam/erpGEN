import { prisma } from '@/lib/prisma';
import { createRequestAction } from '@/lib/actions/modules';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function RequestablePage() {
  const [models, assets, accessories, consumables, licenses] = await Promise.all([
    prisma.assetModel.findMany({ where: { requestable: true }, orderBy: { name: 'asc' } }),
    prisma.asset.findMany({ where: { requestable: true, deletedAt: null }, include: { model: true }, orderBy: { name: 'asc' } }),
    prisma.accessory.findMany({ where: { requestable: true }, orderBy: { name: 'asc' } }),
    prisma.consumable.findMany({ where: { requestable: true }, orderBy: { name: 'asc' } }),
    prisma.license.findMany({ orderBy: { name: 'asc' } }),
  ]);
  const items: { type: string; id: number; name: string }[] = [
    ...models.map((m) => ({ type: 'model', id: m.id, name: `Model: ${m.name}` })),
    ...assets.map((a) => ({ type: 'asset', id: a.id, name: `Asset: ${a.assetTag} — ${a.name}` })),
    ...accessories.map((a) => ({ type: 'accessory', id: a.id, name: `Accessory: ${a.name}` })),
    ...consumables.map((c) => ({ type: 'consumable', id: c.id, name: `Consumable: ${c.name}` })),
    ...licenses.map((l) => ({ type: 'license', id: l.id, name: `License: ${l.name}` })),
  ];
  return (
    <div>
      <PageHeader title="Requestable Items" />
      <div className="card">
        <table className="table">
          <thead><tr><th>Item</th><th>Request</th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={`${i.type}-${i.id}`}>
                <td>{i.name}</td>
                <td>
                  <form action={createRequestAction} className="flex gap-2 items-center">
                    <input type="hidden" name="itemType" value={i.type} />
                    <input type="hidden" name="itemId" value={i.id} />
                    <input type="hidden" name="itemName" value={i.name} />
                    <input name="qty" type="number" defaultValue={1} min={1} className="input !w-20 !py-1" />
                    <input name="note" placeholder="Note" className="input !w-48 !py-1" />
                    <input name="startDate" type="date" className="input !w-40 !py-1" title="Requested start date" />
                    <input name="endDate" type="date" className="input !w-40 !py-1" title="Requested end date" />
                    <button className="btn btn-primary btn-sm" type="submit">Request</button>
                  </form>
                </td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={2} className="text-center text-gray-500 py-6">No requestable items.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
