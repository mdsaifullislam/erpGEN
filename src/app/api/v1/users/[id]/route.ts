import { prisma } from '@/lib/prisma';
import { apiUser, unauthorized } from '@/lib/api-auth';

export const dynamic = 'force-dynamic';

const select = {
  id: true, name: true, username: true, email: true, role: true, jobTitle: true, phone: true,
  employeeNum: true, departmentId: true, locationId: true, companyId: true, activated: true, createdAt: true,
} as const;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  const { id } = await params;
  const found = await prisma.user.findUnique({ where: { id: parseInt(id, 10) }, select });
  if (!found) return Response.json({ status: 'error', messages: 'User not found' }, { status: 404 });
  return Response.json({ status: 'success', payload: found });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  const { id } = await params;
  await prisma.user.update({ where: { id: parseInt(id, 10) }, data: { deletedAt: new Date() } });
  return Response.json({ status: 'success', messages: 'User deleted' });
}
