import { prisma } from '@/lib/prisma';
import { apiUser, unauthorized, forbidden, apiCan } from '@/lib/api-auth';
import { logAction } from '@/lib/log';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'assets.checkout')) return forbidden();
  const { id } = await params;
  const assetId = parseInt(id, 10);
  const body = await req.json().catch(() => ({}));
  const asset = await prisma.asset.findUnique({ where: { id: assetId }, include: { model: { include: { category: true } } } });
  if (!asset) return Response.json({ status: 'error', messages: 'Asset not found' }, { status: 404 });
  if (asset.assignedToId || asset.assignedLocationId || asset.assignedAssetId) {
    return Response.json({ status: 'error', messages: 'Asset is already checked out' }, { status: 422 });
  }
  const deployed = await prisma.statusLabel.findFirst({ where: { type: 'deployable', name: { contains: 'Deployed', mode: 'insensitive' } } })
    ?? await prisma.statusLabel.findFirst({ where: { type: 'deployable' } });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: Record<string, any> = { statusId: deployed?.id ?? asset.statusId, lastCheckoutAt: new Date(), expectedCheckin: body.expected_checkin ? new Date(body.expected_checkin) : null };
  let targetLabel: string | null = null;
  let targetType: string | null = null;
  let targetId: number | null = null;
  if (body.assigned_location) {
    data.assignedLocationId = Number(body.assigned_location);
    data.checkoutToType = 'location';
    targetType = 'Location'; targetId = data.assignedLocationId;
  } else if (body.assigned_asset) {
    data.assignedAssetId = Number(body.assigned_asset);
    data.checkoutToType = 'asset';
    targetType = 'Asset'; targetId = data.assignedAssetId;
  } else {
    const uid = Number(body.assigned_user ?? body.user_id);
    if (!uid) return Response.json({ status: 'error', messages: 'assigned_user is required' }, { status: 422 });
    data.assignedToId = uid;
    data.checkoutToType = 'user';
    targetType = 'User'; targetId = uid;
    const target = await prisma.user.findUnique({ where: { id: uid } });
    targetLabel = target?.name ?? null;
    if (asset.model.category?.requireAcceptance) {
      await prisma.checkoutAcceptance.create({ data: { assetId, assignedToId: uid } });
    }
  }
  const updated = await prisma.asset.update({ where: { id: assetId }, data });
  await logAction({ userId: user.id, actionType: 'checkout', itemType: 'Asset', itemId: assetId, itemLabel: `${asset.name} (${asset.assetTag})`, targetType, targetId, targetLabel, note: body.note ?? 'API' });
  return Response.json({ status: 'success', payload: updated });
}
