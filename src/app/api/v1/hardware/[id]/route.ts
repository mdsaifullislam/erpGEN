import { prisma } from '@/lib/prisma';
import { apiUser, unauthorized, forbidden, apiCan } from '@/lib/api-auth';
import { logAction } from '@/lib/log';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'assets.view')) return forbidden();
  const { id } = await params;
  const asset = await prisma.asset.findUnique({
    where: { id: parseInt(id, 10) },
    include: { model: { include: { category: true, manufacturer: true } }, status: true, location: true, company: true, supplier: true, assignedTo: { select: { id: true, name: true } } },
  });
  if (!asset) return Response.json({ status: 'error', messages: 'Asset not found' }, { status: 404 });
  return Response.json({ status: 'success', payload: asset });
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'assets.edit')) return forbidden();
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: Record<string, any> = {};
  if (body.name !== undefined) data.name = String(body.name);
  if (body.serial !== undefined) data.serial = body.serial;
  if (body.model_id !== undefined) data.modelId = Number(body.model_id);
  if (body.status_id !== undefined) data.statusId = Number(body.status_id);
  if (body.location_id !== undefined) data.locationId = body.location_id ? Number(body.location_id) : null;
  if (body.purchase_cost !== undefined) data.purchaseCost = body.purchase_cost != null ? Number(body.purchase_cost) : null;
  if (body.notes !== undefined) data.notes = body.notes;
  const asset = await prisma.asset.update({ where: { id: parseInt(id, 10) }, data });
  await logAction({ userId: user.id, actionType: 'update', itemType: 'Asset', itemId: asset.id, itemLabel: `${asset.name} (${asset.assetTag})`, note: 'API' });
  return Response.json({ status: 'success', payload: asset });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'assets.delete')) return forbidden();
  const { id } = await params;
  const asset = await prisma.asset.update({ where: { id: parseInt(id, 10) }, data: { deletedAt: new Date() } });
  await logAction({ userId: user.id, actionType: 'delete', itemType: 'Asset', itemId: asset.id, itemLabel: `${asset.name} (${asset.assetTag})`, note: 'API' });
  return Response.json({ status: 'success', messages: 'Asset deleted' });
}
