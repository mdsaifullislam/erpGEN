import { prisma } from '@/lib/prisma';
import { apiUser, unauthorized, forbidden, apiCan } from '@/lib/api-auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'licenses.view')) return forbidden();
  const { id } = await params;
  const license = await prisma.license.findUnique({
    where: { id: parseInt(id, 10) },
    include: { category: true, manufacturer: true, licenseSeats: { include: { asset: { select: { id: true, assetTag: true, name: true } }, assignedTo: { select: { id: true, name: true } } } } },
  });
  if (!license) return Response.json({ status: 'error', messages: 'License not found' }, { status: 404 });
  return Response.json({ status: 'success', payload: license });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'licenses.delete')) return forbidden();
  const { id } = await params;
  await prisma.license.delete({ where: { id: parseInt(id, 10) } });
  return Response.json({ status: 'success', messages: 'License deleted' });
}
