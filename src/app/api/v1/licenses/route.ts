import { prisma } from '@/lib/prisma';
import { apiUser, unauthorized, forbidden, apiCan } from '@/lib/api-auth';
import { logAction } from '@/lib/log';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'licenses.view')) return forbidden();
  const licenses = await prisma.license.findMany({
    include: { category: true, manufacturer: true, licenseSeats: true },
    orderBy: { id: 'asc' },
    take: 200,
  });
  const rows = licenses.map((l) => ({
    ...l,
    available_seats: l.seats - l.licenseSeats.filter((s) => s.assetId || s.assignedToId).length,
  }));
  return Response.json({ status: 'success', total: rows.length, rows });
}

export async function POST(req: Request) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'licenses.create')) return forbidden();
  const body = await req.json().catch(() => null);
  if (!body?.name) return Response.json({ status: 'error', messages: 'name is required' }, { status: 422 });
  const seats = Number(body.seats ?? 1);
  const license = await prisma.license.create({
    data: {
      name: String(body.name),
      productKey: body.product_key ?? null,
      categoryId: body.category_id ? Number(body.category_id) : null,
      manufacturerId: body.manufacturer_id ? Number(body.manufacturer_id) : null,
      supplierId: body.supplier_id ? Number(body.supplier_id) : null,
      seats,
      purchaseDate: body.purchase_date ? new Date(body.purchase_date) : null,
      purchaseCost: body.purchase_cost != null ? Number(body.purchase_cost) : null,
      expirationDate: body.expiration_date ? new Date(body.expiration_date) : null,
      reassignable: body.reassignable !== false,
      notes: body.notes ?? null,
      licenseSeats: { create: Array.from({ length: seats }, () => ({})) },
    },
  });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'License', itemId: license.id, itemLabel: license.name, note: 'API' });
  return Response.json({ status: 'success', payload: license }, { status: 201 });
}
