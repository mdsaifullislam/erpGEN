import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { updateAccessoryAction } from '@/lib/actions/modules';
import ModuleForm, { toOpts } from '@/components/ModuleForm';
import PageHeader from '@/components/PageHeader';
import { ACCESSORY_FIELDS } from '@/lib/module-fields';

export const dynamic = 'force-dynamic';

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('accessories.edit');
  const { id } = await params;
  const row = await prisma.accessory.findUnique({ where: { id: parseInt(id, 10) } });
  if (!row) notFound();
  const [categories, manufacturers, suppliers, locations, companies] = await Promise.all([
    prisma.category.findMany({ where: { type: 'accessory' }, orderBy: { name: 'asc' } }),
    prisma.manufacturer.findMany({ orderBy: { name: 'asc' } }),
    prisma.supplier.findMany({ orderBy: { name: 'asc' } }),
    prisma.location.findMany({ orderBy: { name: 'asc' } }),
    prisma.company.findMany({ orderBy: { name: 'asc' } }),
  ]);
  return (
    <div>
      <PageHeader title={`Edit Accessory — ${row.name}`} />
      <ModuleForm
        fields={ACCESSORY_FIELDS}
        row={row}
        options={{ categoryId: toOpts(categories), manufacturerId: toOpts(manufacturers), supplierId: toOpts(suppliers), locationId: toOpts(locations), companyId: toOpts(companies) }}
        action={updateAccessoryAction.bind(null, row.id)}
        cancelHref={`/accessories/${row.id}`}
      />
    </div>
  );
}
