import { prisma } from '@/lib/prisma';
import { apiUser, unauthorized } from '@/lib/api-auth';
import { hashPassword } from '@/lib/auth';
import { logAction } from '@/lib/log';

export const dynamic = 'force-dynamic';

const select = {
  id: true, name: true, username: true, email: true, role: true, jobTitle: true, phone: true,
  employeeNum: true, departmentId: true, locationId: true, companyId: true, activated: true, createdAt: true,
} as const;

export async function GET(req: Request) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  const users = await prisma.user.findMany({ where: { deletedAt: null }, select, orderBy: { id: 'asc' }, take: 200 });
  return Response.json({ status: 'success', total: users.length, rows: users });
}

export async function POST(req: Request) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  if (!body?.name || !body?.username || !body?.email) {
    return Response.json({ status: 'error', messages: 'name, username and email are required' }, { status: 422 });
  }
  const created = await prisma.user.create({
    data: {
      name: String(body.name),
      username: String(body.username),
      email: String(body.email),
      passwordHash: await hashPassword(body.password ? String(body.password) : 'password'),
      role: ['superadmin', 'admin', 'user'].includes(body.role) ? body.role : 'user',
      jobTitle: body.job_title ?? null,
      phone: body.phone ?? null,
      employeeNum: body.employee_num ?? null,
    },
    select,
  });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'User', itemId: created.id, itemLabel: created.name, note: 'API' });
  return Response.json({ status: 'success', payload: created }, { status: 201 });
}
