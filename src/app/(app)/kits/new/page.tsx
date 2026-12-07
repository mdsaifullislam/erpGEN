import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { createKitAction } from '@/lib/actions/modules';
import ModuleForm, { toOpts } from '@/components/ModuleForm';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function NewKitPage() {
  await requirePermission('kits.manage');
  const categories = await prisma.category.findMany({ orderBy: { name: 'asc' } });
  return (
    <div>
      <PageHeader title="Create Predefined Kit" />
      <ModuleForm
        fields={[
          { name: 'name', label: 'Name', type: 'text', required: true },
          { name: 'categoryId', label: 'Category', type: 'select', optionsFrom: 'category' },
          { name: 'notes', label: 'Notes', type: 'textarea' },
        ]}
        options={{ categoryId: toOpts(categories) }}
        action={createKitAction}
        cancelHref="/kits"
      />
    </div>
  );
}
