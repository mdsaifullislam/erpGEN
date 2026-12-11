import { prisma } from '@/lib/prisma';
import { apiUser, unauthorized } from '@/lib/api-auth';
import { logAction } from '@/lib/log';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  const { id } = await params;
  const assetId = parseInt(id, 10);
  const body = await req.json().catch(() => ({}));
  const asset = await prisma.asset.findUnique({ where: { id: assetId }, include: { model: { include: { category: true } } } });
  if (!asset) return Response.json({ status: 'error', messages: 'Asset not found' }, { status: 404 });
  if (asset.deletedAt || asset.assignedToId || asset.assignedLocationId || asset.assignedAssetId) {
    return Response.json({ status: 'error', messages: 'Asset is already checked out or deleted' }, { status: 422 });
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
    if (!target || target.deletedAt) return Response.json({ status: 'error', messages: 'assigned_user not found' }, { status: 422 });
    targetLabel = target.name;
  }
  // Conditional claim (free + deployable + not deleted) so concurrent API
  // checkouts cannot both succeed; acceptance row is created in the same tx.
  const updated = await prisma.$transaction(async (tx) => {
    const claimed = await tx.asset.updateMany({
      where: {
        id: assetId, deletedAt: null, assignedToId: null, assignedLocationId: null, assignedAssetId: null,
        status: { type: 'deployable' },
      },
      data,
    });
    if (claimed.count !== 1) return null;
    if (targetType === 'User' && targetId && asset.model.category?.requireAcceptance) {
      await tx.checkoutAcceptance.create({ data: { assetId, assignedToId: targetId } });
    }
    return tx.asset.findUnique({ where: { id: assetId } });
  });
  if (!updated) {
    return Response.json({ status: 'error', messages: 'Asset is not available for checkout (already checked out, not deployable, or deleted)' }, { status: 422 });
  }
  await logAction({ userId: user.id, actionType: 'checkout', itemType: 'Asset', itemId: assetId, itemLabel: `${asset.name} (${asset.assetTag})`, targetType, targetId, targetLabel, note: body.note ?? 'API' });
  return Response.json({ status: 'success', payload: updated });
}
