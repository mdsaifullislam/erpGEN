import { prisma } from '@/lib/prisma';
import { apiUser, unauthorized, forbidden, apiCan, apiIsAdmin } from '@/lib/api-auth';
import { hashPassword } from '@/lib/auth';
import { getSettings, passwordPolicyError } from '@/lib/settings';
import { logAction } from '@/lib/log';

export const dynamic = 'force-dynamic';

const select = {
  id: true, name: true, username: true, email: true, role: true, jobTitle: true, phone: true,
  employeeNum: true, departmentId: true, locationId: true, companyId: true, activated: true, createdAt: true,
} as const;

export async function GET(req: Request) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'users.view')) return forbidden();
  const users = await prisma.user.findMany({ where: { deletedAt: null }, select, orderBy: { id: 'asc' }, take: 200 });
  return Response.json({ status: 'success', total: users.length, rows: users });
}

export async function POST(req: Request) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  if (!apiCan(user, 'users.create')) return forbidden();
  const body = await req.json().catch(() => null);
  if (!body?.name || !body?.username || !body?.email) {
    return Response.json({ status: 'error', messages: 'name, username and email are required' }, { status: 422 });
  }
  // No default password: an API-created account must be given an explicit
  // password meeting the configured policy, never a published known value.
  if (!body.password || typeof body.password !== 'string') {
    return Response.json({ status: 'error', messages: 'password is required' }, { status: 422 });
  }
  const policyError = passwordPolicyError(body.password, await getSettings());
  if (policyError) {
    return Response.json({ status: 'error', messages: policyError }, { status: 422 });
  }
  // Role assignment via the API is admin-only; creating a superadmin requires being one.
  const requestedRole = ['superadmin', 'admin', 'user'].includes(body.role) ? body.role : 'user';
  if (requestedRole !== 'user' && !apiIsAdmin(user)) return forbidden();
  if (requestedRole === 'superadmin' && user.role !== 'superadmin') return forbidden();
  const created = await prisma.user.create({
    data: {
      name: String(body.name),
      username: String(body.username),
      email: String(body.email),
      passwordHash: await hashPassword(body.password),
      role: requestedRole,
      jobTitle: body.job_title ?? null,
      phone: body.phone ?? null,
      employeeNum: body.employee_num ?? null,
    },
    select,
  });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'User', itemId: created.id, itemLabel: created.name, note: 'API' });
  return Response.json({ status: 'success', payload: created }, { status: 201 });
}
