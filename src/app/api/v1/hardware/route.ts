import { prisma } from '@/lib/prisma';
import { apiUser, unauthorized, forbidden, apiCan } from '@/lib/api-auth';
import { logAction } from '@/lib/log';
import { nextAssetTag } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'assets.view')) return forbidden();
  const url = new URL(req.url);
  const limit = Math.min(200, parseInt(url.searchParams.get('limit') ?? '50', 10) || 50);
  const offset = parseInt(url.searchParams.get('offset') ?? '0', 10) || 0;
  const search = url.searchParams.get('search');
  const assets = await prisma.asset.findMany({
    where: {
      deletedAt: null,
      ...(search ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { assetTag: { contains: search, mode: 'insensitive' } }, { serial: { contains: search, mode: 'insensitive' } }] } : {}),
    },
    include: { model: true, status: true, location: true, assignedTo: { select: { id: true, name: true } } },
    orderBy: { id: 'asc' },
    skip: offset,
    take: limit,
  });
  const total = await prisma.asset.count({ where: { deletedAt: null } });
  return Response.json({ status: 'success', total, rows: assets });
}

export async function POST(req: Request) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'assets.create')) return forbidden();
  const body = await req.json().catch(() => null);
  if (!body?.name || !body?.model_id || !body?.status_id) {
    return Response.json({ status: 'error', messages: 'name, model_id and status_id are required' }, { status: 422 });
  }
  const asset = await prisma.asset.create({
    data: {
      name: String(body.name),
      assetTag: body.asset_tag ? String(body.asset_tag) : await nextAssetTag(),
      serial: body.serial ?? null,
      modelId: Number(body.model_id),
      statusId: Number(body.status_id),
      supplierId: body.supplier_id ? Number(body.supplier_id) : null,
      companyId: body.company_id ? Number(body.company_id) : null,
      locationId: body.location_id ? Number(body.location_id) : null,
      purchaseDate: body.purchase_date ? new Date(body.purchase_date) : null,
      purchaseCost: body.purchase_cost != null ? Number(body.purchase_cost) : null,
      orderNumber: body.order_number ?? null,
      warrantyMonths: body.warranty_months != null ? Number(body.warranty_months) : null,
      notes: body.notes ?? null,
      createdById: user.id,
    },
    include: { model: true, status: true },
  });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'Asset', itemId: asset.id, itemLabel: `${asset.name} (${asset.assetTag})`, note: 'API' });
  return Response.json({ status: 'success', payload: asset }, { status: 201 });
}
