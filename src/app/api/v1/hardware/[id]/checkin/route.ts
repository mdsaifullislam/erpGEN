import { prisma } from '@/lib/prisma';
import { apiUser, unauthorized, forbidden, apiCan } from '@/lib/api-auth';
import { logAction } from '@/lib/log';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'assets.checkin')) return forbidden();
  const { id } = await params;
  const assetId = parseInt(id, 10);
  const body = await req.json().catch(() => ({}));
  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset) return Response.json({ status: 'error', messages: 'Asset not found' }, { status: 404 });
  const ready = await prisma.statusLabel.findFirst({ where: { name: { contains: 'Ready', mode: 'insensitive' } } })
    ?? await prisma.statusLabel.findFirst({ where: { type: 'deployable' } });
  await prisma.checkoutAcceptance.deleteMany({ where: { assetId, acceptedAt: null, declinedAt: null } });
  const updated = await prisma.asset.update({
    where: { id: assetId },
    data: { assignedToId: null, assignedLocationId: null, assignedAssetId: null, checkoutToType: null, expectedCheckin: null, lastCheckinAt: new Date(), statusId: ready?.id ?? asset.statusId },
  });
  await logAction({ userId: user.id, actionType: 'checkin', itemType: 'Asset', itemId: assetId, itemLabel: `${asset.name} (${asset.assetTag})`, note: body.note ?? 'API' });
  return Response.json({ status: 'success', payload: updated });
}
