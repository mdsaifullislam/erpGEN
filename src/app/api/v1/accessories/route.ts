import { prisma } from '@/lib/prisma';
import { apiUser, unauthorized, forbidden, apiCan } from '@/lib/api-auth';
import { logAction } from '@/lib/log';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'accessories.view')) return forbidden();
  const items = await prisma.accessory.findMany({
    include: { category: true, location: true, checkouts: true },
    orderBy: { id: 'asc' },
    take: 200,
  });
  const rows = items.map((a) => ({
    ...a,
    remaining: a.qty - a.checkouts.filter((c) => !c.checkedInAt).reduce((s, c) => s + c.qty, 0),
  }));
  return Response.json({ status: 'success', total: rows.length, rows });
}

export async function POST(req: Request) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'accessories.create')) return forbidden();
  const body = await req.json().catch(() => null);
  if (!body?.name) return Response.json({ status: 'error', messages: 'name is required' }, { status: 422 });
  const accessory = await prisma.accessory.create({
    data: {
      name: String(body.name),
      categoryId: body.category_id ? Number(body.category_id) : null,
      manufacturerId: body.manufacturer_id ? Number(body.manufacturer_id) : null,
      supplierId: body.supplier_id ? Number(body.supplier_id) : null,
      locationId: body.location_id ? Number(body.location_id) : null,
      modelNumber: body.model_number ?? null,
      orderNumber: body.order_number ?? null,
      purchaseDate: body.purchase_date ? new Date(body.purchase_date) : null,
      purchaseCost: body.purchase_cost != null ? Number(body.purchase_cost) : null,
      qty: Number(body.qty ?? 1),
      minQty: body.min_qty != null ? Number(body.min_qty) : null,
      notes: body.notes ?? null,
    },
  });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'Accessory', itemId: accessory.id, itemLabel: accessory.name, note: 'API' });
  return Response.json({ status: 'success', payload: accessory }, { status: 201 });
}
