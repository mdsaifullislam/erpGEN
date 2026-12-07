import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { updateMaintenanceAction } from '@/lib/actions/modules';
import ModuleForm, { toOpts } from '@/components/ModuleForm';
import PageHeader from '@/components/PageHeader';
import { MAINTENANCE_FIELDS } from '@/lib/module-fields';

export const dynamic = 'force-dynamic';

export default async function EditMaintenancePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('maintenances.manage');
  const { id } = await params;
  const row = await prisma.maintenance.findUnique({ where: { id: parseInt(id, 10) } });
  if (!row) notFound();
  const [assets, types, suppliers] = await Promise.all([
    prisma.asset.findMany({ where: { deletedAt: null }, orderBy: { assetTag: 'asc' }, take: 500 }),
    prisma.maintenanceType.findMany({ orderBy: { name: 'asc' } }),
    prisma.supplier.findMany({ orderBy: { name: 'asc' } }),
  ]);
  const assetOpts = assets.map((a) => ({ value: String(a.id), label: `${a.assetTag} — ${a.name}` }));
  return (
    <div>
      <PageHeader title={`Edit Maintenance — ${row.title}`} />
      <ModuleForm
        fields={MAINTENANCE_FIELDS}
        row={row}
        options={{ assetId: assetOpts, typeId: toOpts(types), supplierId: toOpts(suppliers) }}
        action={updateMaintenanceAction.bind(null, row.id)}
        cancelHref="/maintenances"
      />
    </div>
  );
}
