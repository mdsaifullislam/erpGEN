import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { createAccessoryAction } from '@/lib/actions/modules';
import ModuleForm, { toOpts } from '@/components/ModuleForm';
import PageHeader from '@/components/PageHeader';
import { ACCESSORY_FIELDS } from '@/lib/module-fields';

export const dynamic = 'force-dynamic';

export default async function NewPage() {
  await requirePermission('accessories.create');
  const [categories, manufacturers, suppliers, locations, companies] = await Promise.all([
    prisma.category.findMany({ where: { type: 'accessory' }, orderBy: { name: 'asc' } }),
    prisma.manufacturer.findMany({ orderBy: { name: 'asc' } }),
    prisma.supplier.findMany({ orderBy: { name: 'asc' } }),
    prisma.location.findMany({ orderBy: { name: 'asc' } }),
    prisma.company.findMany({ orderBy: { name: 'asc' } }),
  ]);
  return (
    <div>
      <PageHeader title="Create Accessory" />
      <ModuleForm
        fields={ACCESSORY_FIELDS}
        options={{ categoryId: toOpts(categories), manufacturerId: toOpts(manufacturers), supplierId: toOpts(suppliers), locationId: toOpts(locations), companyId: toOpts(companies) }}
        action={createAccessoryAction}
        cancelHref="/accessories"
      />
    </div>
  );
}
