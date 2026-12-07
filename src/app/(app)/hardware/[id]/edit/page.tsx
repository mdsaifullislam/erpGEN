import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { updateAssetAction } from '@/lib/actions/assets';
import AssetForm from '@/components/AssetForm';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function EditAssetPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ modelId?: string }> }) {
  await requirePermission('assets.edit');
  const { id } = await params;
  const { modelId } = await searchParams;
  const asset = await prisma.asset.findUnique({ where: { id: parseInt(id, 10) } });
  if (!asset) notFound();
  const [models, statuses, suppliers, companies, locations] = await Promise.all([
    prisma.assetModel.findMany({ orderBy: { name: 'asc' } }),
    prisma.statusLabel.findMany({ orderBy: { id: 'asc' } }),
    prisma.supplier.findMany({ orderBy: { name: 'asc' } }),
    prisma.company.findMany({ orderBy: { name: 'asc' } }),
    prisma.location.findMany({ orderBy: { name: 'asc' } }),
  ]);
  const selectedModelId = modelId ?? String(asset.modelId);
  const model = await prisma.assetModel.findUnique({ where: { id: parseInt(selectedModelId, 10) }, include: { fieldset: { include: { fields: true } } } });
  const toOpts = (rows: { id: number; name: string }[]) => rows.map((r) => ({ value: String(r.id), label: r.name }));
  return (
    <div>
      <PageHeader title={`Edit Asset — ${asset.assetTag}`} />
      <AssetForm
        asset={asset}
        models={toOpts(models)} statuses={toOpts(statuses)} suppliers={toOpts(suppliers)}
        companies={toOpts(companies)} locations={toOpts(locations)}
        customFields={model?.fieldset?.fields ?? []} selectedModelId={selectedModelId}
        action={updateAssetAction.bind(null, asset.id)} basePath={`/hardware/${asset.id}/edit`}
      />
    </div>
  );
}
