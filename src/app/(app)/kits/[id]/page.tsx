import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { updateKitAction, deleteKitAction, setKitItemAction, removeKitItemAction, checkoutKitAction } from '@/lib/actions/modules';
import ModuleForm, { toOpts } from '@/components/ModuleForm';
import PageHeader from '@/components/PageHeader';
import DeleteButton from '@/components/DeleteButton';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function KitDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ checkedout?: string }> }) {
  await requirePermission('kits.view');
  const { id } = await params;
  const { checkedout } = await searchParams;
  const kit = await prisma.kit.findUnique({
    where: { id: parseInt(id, 10) },
    include: {
      category: true,
      models: { include: { model: true } },
      licenses: { include: { license: true } },
      accessories: { include: { accessory: true } },
      consumables: { include: { consumable: true } },
      components: { include: { component: true } },
    },
  });
  if (!kit) notFound();
  const [categories, models, licenses, accessories, consumables, components, users] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: 'asc' } }),
    prisma.assetModel.findMany({ orderBy: { name: 'asc' } }),
    prisma.license.findMany({ orderBy: { name: 'asc' } }),
    prisma.accessory.findMany({ orderBy: { name: 'asc' } }),
    prisma.consumable.findMany({ orderBy: { name: 'asc' } }),
    prisma.component.findMany({ orderBy: { name: 'asc' } }),
    prisma.user.findMany({ where: { deletedAt: null, activated: true }, orderBy: { name: 'asc' } }),
  ]);
  const sections: { kind: string; label: string; options: { id: number; name: string }[]; items: { itemId: number; name: string; qty: number }[] }[] = [
    { kind: 'model', label: 'Asset Models', options: models, items: kit.models.map((x) => ({ itemId: x.modelId, name: x.model.name, qty: x.qty })) },
    { kind: 'license', label: 'Licenses', options: licenses, items: kit.licenses.map((x) => ({ itemId: x.licenseId, name: x.license.name, qty: x.qty })) },
    { kind: 'accessory', label: 'Accessories', options: accessories, items: kit.accessories.map((x) => ({ itemId: x.accessoryId, name: x.accessory.name, qty: x.qty })) },
    { kind: 'consumable', label: 'Consumables', options: consumables, items: kit.consumables.map((x) => ({ itemId: x.consumableId, name: x.consumable.name, qty: x.qty })) },
    { kind: 'component', label: 'Components', options: components, items: kit.components.map((x) => ({ itemId: x.componentId, name: x.component.name, qty: x.qty })) },
  ];
  return (
    <div>
      <PageHeader title={`Kit — ${kit.name}`}>
        <form action={deleteKitAction.bind(null, kit.id)} className="inline"><DeleteButton /></form>
      </PageHeader>
      {checkedout && <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2 mb-3">Kit checked out successfully.</div>}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="space-y-4">
          <div className="card">
            <div className="card-header">Kit Details</div>
            <div className="p-0">
              <ModuleForm
                fields={[
                  { name: 'name', label: 'Name', type: 'text', required: true },
                  { name: 'categoryId', label: 'Category', type: 'select', optionsFrom: 'category' },
                  { name: 'notes', label: 'Notes', type: 'textarea' },
                ]}
                row={kit}
                options={{ categoryId: toOpts(categories) }}
                action={updateKitAction.bind(null, kit.id)}
                cancelHref="/kits"
              />
            </div>
          </div>
          <div className="card card-blue">
            <div className="card-header">Checkout Kit</div>
            <div className="card-body">
              <form action={checkoutKitAction.bind(null, kit.id)} className="flex gap-2 items-end flex-wrap">
                <div><label className="label">Checkout to user</label>
                  <select name="userId" className="input w-64" required>
                    <option value="">— Select user —</option>
                    {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select></div>
                <button className="btn btn-checkout" type="submit">Checkout Kit</button>
              </form>
              <p className="text-xs text-gray-500 mt-2">Checks out deployable assets for each model, free license seats, accessories and consumables in this kit.</p>
            </div>
          </div>
        </div>
        <div className="space-y-4">
          {sections.map((s) => (
            <div key={s.kind} className="card">
              <div className="card-header">{s.label}</div>
              <div className="card-body space-y-2">
                {s.items.map((it) => (
                  <div key={it.itemId} className="flex items-center justify-between text-sm border-b pb-1">
                    <span>{it.name} × {it.qty}</span>
                    <form action={removeKitItemAction.bind(null, kit.id, s.kind, it.itemId)}>
                      <button className="btn btn-danger btn-sm" type="submit">Remove</button>
                    </form>
                  </div>
                ))}
                <form action={setKitItemAction.bind(null, kit.id, s.kind)} className="flex gap-2 items-end">
                  <select name="itemId" className="input" required>
                    <option value="">— Add item —</option>
                    {s.options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                  </select>
                  <input name="qty" type="number" defaultValue={1} min={1} className="input w-20" />
                  <button className="btn btn-primary btn-sm" type="submit">Add</button>
                </form>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
