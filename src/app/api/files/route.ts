import { prisma } from '@/lib/prisma';
import { getCurrentUser, hasPermission } from '@/lib/auth';
import { storeFile, fileUrl } from '@/lib/files';
import { logAction } from '@/lib/log';

export const dynamic = 'force-dynamic';

/** Upload a file (multipart form: `file`, optional `assetId`). Stored in the database. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ status: 'error', messages: 'Unauthorized' }, { status: 401 });
  // Uploads attach to assets/maintenances — require the matching edit permission.
  if (!hasPermission(user, 'assets.edit') && !hasPermission(user, 'maintenances.manage')) {
    return Response.json({ status: 'error', messages: 'Forbidden' }, { status: 403 });
  }
  const uid = user.id;
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) {
    return Response.json({ status: 'error', messages: 'No file provided' }, { status: 422 });
  }
  const assetIdRaw = form?.get('assetId');
  const assetId = assetIdRaw ? parseInt(String(assetIdRaw), 10) : null;
  const maintenanceIdRaw = form?.get('maintenanceId');
  const maintenanceId = maintenanceIdRaw ? parseInt(String(maintenanceIdRaw), 10) : null;
  if (assetId) {
    const asset = await prisma.asset.findUnique({ where: { id: assetId } });
    if (!asset) return Response.json({ status: 'error', messages: 'Asset not found' }, { status: 404 });
  }
  try {
    const saved = await storeFile(file, { assetId, maintenanceId, uploadedById: uid });
    if (assetId) {
      const asset = await prisma.asset.findUnique({ where: { id: assetId } });
      await logAction({
        userId: uid, actionType: 'upload', itemType: 'Asset', itemId: assetId,
        itemLabel: asset ? `${asset.name} (${asset.assetTag})` : undefined, note: `File: ${saved.filename}`,
      });
    }
    return Response.json({ status: 'success', id: saved.id, url: fileUrl(saved.id), filename: saved.filename, size: saved.size });
  } catch (e) {
    return Response.json({ status: 'error', messages: e instanceof Error ? e.message : 'Upload failed' }, { status: 422 });
  }
}
