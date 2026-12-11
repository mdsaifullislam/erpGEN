import { prisma } from '@/lib/prisma';
import { apiUser, unauthorized, forbidden, apiCan, apiIsAdmin } from '@/lib/api-auth';

export const dynamic = 'force-dynamic';

const select = {
  id: true, name: true, username: true, email: true, role: true, jobTitle: true, phone: true,
  employeeNum: true, departmentId: true, locationId: true, companyId: true, activated: true, createdAt: true,
} as const;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'users.view')) return forbidden();
  const { id } = await params;
  const found = await prisma.user.findUnique({ where: { id: parseInt(id, 10) }, select });
  if (!found) return Response.json({ status: 'error', messages: 'User not found' }, { status: 404 });
  return Response.json({ status: 'success', payload: found });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'users.delete')) return forbidden();
  const { id } = await params;
  const targetId = parseInt(id, 10);
  if (targetId === user.id) return forbidden();
  const target = await prisma.user.findUnique({ where: { id: targetId }, select: { role: true, deletedAt: true } });
  if (!target || target.deletedAt) return Response.json({ status: 'error', messages: 'User not found' }, { status: 404 });
  // Deleting a privileged account requires at least that privilege level:
  // superadmin targets need a superadmin, admin targets need an admin actor.
  if (target.role === 'superadmin' && user.role !== 'superadmin') return forbidden();
  if (target.role === 'admin' && !apiIsAdmin(user)) return forbidden();
  await prisma.user.update({ where: { id: targetId }, data: { deletedAt: new Date() } });
  return Response.json({ status: 'success', messages: 'User deleted' });
}
