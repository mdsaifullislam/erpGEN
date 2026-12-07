'use server';

import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { prisma } from '../prisma';
import { createSession, destroySession, verifyPassword } from '../auth';
import { logAction } from '../log';
import { getSettings } from '../settings';
import { setPendingTwoFactor } from '../twofactor';
import { ldapAuthenticate } from '../ldap';

async function recordLoginAttempt(username: string, successful: boolean) {
  try {
    const h = await headers();
    await prisma.loginAttempt.create({
      data: {
        username,
        successful,
        ipAddress: (h.get('x-forwarded-for') ?? h.get('x-real-ip') ?? '').split(',')[0].trim() || null,
        userAgent: h.get('user-agent')?.slice(0, 500) ?? null,
      },
    });
  } catch {
    // never let audit logging break login
  }
}

async function finishLogin(userId: number, username: string) {
  await prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  await createSession(userId);
  await logAction({ userId, actionType: 'login', itemType: 'User', itemId: userId, itemLabel: username });
}

export async function loginAction(formData: FormData) {
  const login = String(formData.get('login') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!login || !password) redirect('/login?error=missing');
  const settings = await getSettings().catch(() => ({} as Record<string, string>));

  // Optional LDAP path first when enabled (falls back to local auth on failure).
  if (settings.ldap_enabled === '1') {
    const ldapUser = await ldapAuthenticate(login, password);
    if (ldapUser && ldapUser.activated && !ldapUser.deletedAt) {
      await recordLoginAttempt(login, true);
      await finishLogin(ldapUser.id, ldapUser.username);
      redirect('/');
    }
  }

  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      OR: [{ username: login }, { email: login }],
    },
  });
  // Login disabled (activated=false) accounts cannot sign in — same error as bad credentials.
  if (!user || !user.activated || !(await verifyPassword(password, user.passwordHash))) {
    await recordLoginAttempt(login, false);
    redirect('/login?error=invalid');
  }
  await recordLoginAttempt(login, true);

  const twoFactorSetting = settings.two_factor_setting || 'optional';
  if (user!.twoFactorEnabled && user!.twoFactorSecret && twoFactorSetting !== 'disabled') {
    await setPendingTwoFactor(user!.id);
    redirect('/login/2fa');
  }
  await finishLogin(user!.id, user!.username);
  if (twoFactorSetting === 'required' && !user!.twoFactorEnabled) {
    redirect('/account/2fa?required=1');
  }
  redirect('/');
}

/** Remote (header) login: enabled in Admin → Security; the reverse proxy asserts the identity header. */
export async function remoteLoginAction() {
  const settings = await getSettings().catch(() => ({} as Record<string, string>));
  if (settings.remote_user_login !== '1') redirect('/login');
  const h = await headers();
  const remoteUser = h.get('x-remote-user') ?? h.get('remote-user');
  if (!remoteUser) redirect('/login?error=invalid');
  const user = await prisma.user.findFirst({
    where: { deletedAt: null, activated: true, OR: [{ username: remoteUser! }, { email: remoteUser! }] },
  });
  if (!user) {
    await recordLoginAttempt(remoteUser!, false);
    redirect('/login?error=invalid');
  }
  await recordLoginAttempt(remoteUser!, true);
  await finishLogin(user!.id, user!.username);
  redirect('/');
}

export async function logoutAction() {
  await destroySession();
  redirect('/login');
}
