import { prisma } from '@/lib/prisma';
import { apiUser, unauthorized } from '@/lib/api-auth';
import { logAction } from '@/lib/log';
import { claimAssetCheckin } from '@/lib/checkin';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  const { id } = await params;
  const assetId = parseInt(id, 10);
  const body = await req.json().catch(() => ({}));
  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset) return Response.json({ status: 'error', messages: 'Asset not found' }, { status: 404 });
  const ready = await prisma.statusLabel.findFirst({ where: { name: { contains: 'Ready', mode: 'insensitive' } } })
    ?? await prisma.statusLabel.findFirst({ where: { type: 'deployable' } });
  // Conditional claim pinned to the assignment read above (pending
  // acceptances are removed in the same transaction, only on success):
  // an asset that is not checked out, was reassigned in between, or is
  // deleted is a 422, not a silent flip to Ready that unassigns whoever
  // holds it now.
  const checkedIn = await claimAssetCheckin(asset, ready?.id ?? null);
  if (!checkedIn) {
    return Response.json({ status: 'error', messages: 'Asset is not checked out (already checked in, reassigned, or deleted)' }, { status: 422 });
  }
  const updated = await prisma.asset.findUnique({ where: { id: assetId } });
  await logAction({ userId: user.id, actionType: 'checkin', itemType: 'Asset', itemId: assetId, itemLabel: `${asset.name} (${asset.assetTag})`, note: body.note ?? 'API' });
  return Response.json({ status: 'success', payload: updated });
}
