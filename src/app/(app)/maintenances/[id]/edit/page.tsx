import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { updateMaintenanceAction } from '@/lib/actions/modules';
import ModuleForm, { toOpts } from '@/components/ModuleForm';
import PageHeader from '@/components/PageHeader';
import { MAINTENANCE_FIELDS } from '@/lib/module-fields';
import FileUpload from '@/components/FileUpload';
import { fmtSize } from '@/lib/files';
import { fmtDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function EditMaintenancePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('maintenances.manage');
  const { id } = await params;
  const row = await prisma.maintenance.findUnique({ where: { id: parseInt(id, 10) }, include: { files: { include: { uploadedBy: true }, orderBy: { createdAt: 'desc' } } } });
  if (!row) notFound();
  const [assets, types, suppliers, users] = await Promise.all([
    prisma.asset.findMany({ where: { deletedAt: null }, orderBy: { assetTag: 'asc' }, take: 500 }),
    prisma.maintenanceType.findMany({ orderBy: { name: 'asc' } }),
    prisma.supplier.findMany({ orderBy: { name: 'asc' } }),
    prisma.user.findMany({ where: { deletedAt: null }, orderBy: { name: 'asc' }, take: 500 }),
  ]);
  const assetOpts = assets.map((a) => ({ value: String(a.id), label: `${a.assetTag} — ${a.name}` }));
  return (
    <div>
      <PageHeader title={`Edit Maintenance — ${row.title}`} />
      <ModuleForm
        fields={MAINTENANCE_FIELDS}
        row={row}
        options={{ assetId: assetOpts, typeId: toOpts(types), supplierId: toOpts(suppliers), responsibleId: toOpts(users) }}
        action={updateMaintenanceAction.bind(null, row.id)}
        cancelHref="/maintenances"
      />
      <div className="card mt-4 max-w-3xl">
        <div className="card-header">Files</div>
        <div className="card-body">
          <FileUpload
            maintenanceId={row.id}
            files={row.files.map((f) => ({
              id: f.id, filename: f.filename, sizeLabel: fmtSize(f.size),
              uploadedByName: f.uploadedBy?.name ?? null, createdAtLabel: fmtDate(f.createdAt),
            }))}
          />
          <p className="text-xs text-gray-400 mt-2">Allowed: images, PDF, spreadsheets, documents, text, .lic, .key, .pem and .zip files (max 10 MB).</p>
        </div>
      </div>
    </div>
  );
}
