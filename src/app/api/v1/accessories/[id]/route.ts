import { prisma } from '@/lib/prisma';
import { apiUser, unauthorized, forbidden, apiCan } from '@/lib/api-auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'accessories.view')) return forbidden();
  const { id } = await params;
  const accessory = await prisma.accessory.findUnique({
    where: { id: parseInt(id, 10) },
    include: { category: true, location: true, checkouts: { include: { assignedTo: { select: { id: true, name: true } } } } },
  });
  if (!accessory) return Response.json({ status: 'error', messages: 'Accessory not found' }, { status: 404 });
  const remaining = accessory.qty - accessory.checkouts.filter((c) => !c.checkedInAt).reduce((s, c) => s + c.qty, 0);
  return Response.json({ status: 'success', payload: { ...accessory, remaining } });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'accessories.delete')) return forbidden();
  const { id } = await params;
  await prisma.accessory.delete({ where: { id: parseInt(id, 10) } });
  return Response.json({ status: 'success', messages: 'Accessory deleted' });
}
