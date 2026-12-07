import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { createAssetAction } from '@/lib/actions/assets';
import { nextAssetTag } from '@/lib/settings';
import AssetForm from '@/components/AssetForm';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function NewAssetPage({ searchParams }: { searchParams: Promise<{ modelId?: string }> }) {
  await requirePermission('assets.create');
  const { modelId } = await searchParams;
  const [models, statuses, suppliers, companies, locations] = await Promise.all([
    prisma.assetModel.findMany({ orderBy: { name: 'asc' } }),
    prisma.statusLabel.findMany({ orderBy: { id: 'asc' } }),
    prisma.supplier.findMany({ orderBy: { name: 'asc' } }),
    prisma.company.findMany({ orderBy: { name: 'asc' } }),
    prisma.location.findMany({ orderBy: { name: 'asc' } }),
  ]);
  const selectedModelId = modelId ?? (models[0] ? String(models[0].id) : '');
  let customFields: { id: number; name: string; element: string; fieldValues: string | null; helpText: string | null; required: boolean }[] = [];
  if (selectedModelId) {
    const model = await prisma.assetModel.findUnique({ where: { id: parseInt(selectedModelId, 10) }, include: { fieldset: { include: { fields: true } } } });
    customFields = model?.fieldset?.fields ?? [];
  }
  const toOpts = (rows: { id: number; name: string }[]) => rows.map((r) => ({ value: String(r.id), label: r.name }));
  return (
    <div>
      <PageHeader title="Create Asset" />
      <AssetForm
        models={toOpts(models)} statuses={toOpts(statuses)} suppliers={toOpts(suppliers)}
        companies={toOpts(companies)} locations={toOpts(locations)}
        customFields={customFields} selectedModelId={selectedModelId} suggestedTag={await nextAssetTag()}
        action={createAssetAction} basePath="/hardware/new"
      />
    </div>
  );
}
