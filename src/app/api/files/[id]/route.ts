import { prisma } from '@/lib/prisma';
import { getCurrentUser, hasPermission, MODULE_VIEW_PERMISSIONS } from '@/lib/auth';
import { logAction } from '@/lib/log';

export const dynamic = 'force-dynamic';

const INLINE_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'application/pdf', 'text/plain']);

/** Download/view an uploaded file stored in the database. Requires a signed-in session. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response('Unauthorized', { status: 401 });
  const { id } = await params;
  const file = await prisma.uploadedFile.findUnique({ where: { id: parseInt(id, 10) } });
  if (!file) return new Response('Not found', { status: 404 });
  const canView = file.uploadedById === user.id || MODULE_VIEW_PERMISSIONS.some((k) => hasPermission(user, k));
  if (!canView) return new Response('Forbidden', { status: 403 });
  const disposition = INLINE_TYPES.has(file.mimeType) ? 'inline' : 'attachment';
  return new Response(new Uint8Array(file.data), {
    headers: {
      'Content-Type': file.mimeType,
      'Content-Length': String(file.size),
      'Content-Disposition': `${disposition}; filename="${file.filename.replace(/"/g, '')}"`,
      'Cache-Control': 'private, max-age=3600',
      'Content-Security-Policy': 'sandbox',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ status: 'error', messages: 'Unauthorized' }, { status: 401 });
  const uid = user.id;
  const { id } = await params;
  const file = await prisma.uploadedFile.findUnique({ where: { id: parseInt(id, 10) } });
  if (!file) return Response.json({ status: 'error', messages: 'Not found' }, { status: 404 });
  const canDelete = file.uploadedById === uid || hasPermission(user, 'assets.edit') || hasPermission(user, 'maintenances.manage');
  if (!canDelete) return Response.json({ status: 'error', messages: 'Forbidden' }, { status: 403 });
  await prisma.uploadedFile.delete({ where: { id: file.id } });
  if (file.assetId) {
    await logAction({ userId: uid, actionType: 'delete', itemType: 'Asset', itemId: file.assetId, note: `File removed: ${file.filename}` });
  }
  return Response.json({ status: 'success' });
}
