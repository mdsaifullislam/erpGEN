import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { createMaintenanceAction } from '@/lib/actions/modules';
import ModuleForm, { toOpts } from '@/components/ModuleForm';
import PageHeader from '@/components/PageHeader';
import { MAINTENANCE_FIELDS } from '@/lib/module-fields';

export const dynamic = 'force-dynamic';

export default async function NewMaintenancePage({ searchParams }: { searchParams: Promise<{ assetId?: string }> }) {
  await requirePermission('maintenances.manage');
  const { assetId } = await searchParams;
  const [assets, types, suppliers, users] = await Promise.all([
    prisma.asset.findMany({ where: { deletedAt: null }, orderBy: { assetTag: 'asc' }, take: 500 }),
    prisma.maintenanceType.findMany({ orderBy: { name: 'asc' } }),
    prisma.supplier.findMany({ orderBy: { name: 'asc' } }),
    prisma.user.findMany({ where: { deletedAt: null }, orderBy: { name: 'asc' }, take: 500 }),
  ]);
  const assetOpts = assets.map((a) => ({ value: String(a.id), label: `${a.assetTag} — ${a.name}` }));
  return (
    <div>
      <PageHeader title="Create Maintenance" />
      <ModuleForm
        fields={MAINTENANCE_FIELDS}
        row={assetId ? { assetId: parseInt(assetId, 10) } : null}
        options={{ assetId: assetOpts, typeId: toOpts(types), supplierId: toOpts(suppliers), responsibleId: toOpts(users) }}
        action={createMaintenanceAction}
        cancelHref="/maintenances"
      />
    </div>
  );
}
