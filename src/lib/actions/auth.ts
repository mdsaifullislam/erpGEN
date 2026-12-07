'use server';

import { redirect } from 'next/navigation';
import { prisma } from '../prisma';
import { createSession, destroySession, verifyPassword } from '../auth';
import { logAction } from '../log';

export async function loginAction(formData: FormData) {
  const login = String(formData.get('login') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!login || !password) redirect('/login?error=missing');
  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      activated: true,
      OR: [{ username: login }, { email: login }],
    },
  });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    redirect('/login?error=invalid');
  }
  await createSession(user!.id);
  await logAction({ userId: user!.id, actionType: 'login', itemType: 'User', itemId: user!.id, itemLabel: user!.username });
  redirect('/');
}

export async function logoutAction() {
  await destroySession();
  redirect('/login');
}
