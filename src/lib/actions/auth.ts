'use server';

import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { prisma } from '../prisma';
import { createSession, destroySession, verifyPassword } from '../auth';
import { logAction } from '../log';
import { getSettings } from '../settings';
import { setPendingTwoFactor } from '../twofactor';
import { ldapAuthenticate } from '../ldap';

async function clientIp(): Promise<string | null> {
  const h = await headers();
  return (h.get('x-forwarded-for') ?? h.get('x-real-ip') ?? '').split(',')[0].trim() || null;
}

async function recordLoginAttempt(username: string, successful: boolean) {
  try {
    const h = await headers();
    await prisma.loginAttempt.create({
      data: {
        username,
        successful,
        ipAddress: await clientIp(),
        userAgent: h.get('user-agent')?.slice(0, 500) ?? null,
      },
    });
  } catch {
    // never let audit logging break login
  }
}

// Login throttling: too many recent password failures for this account or
// from this IP and further attempts are refused before any credential check
// (LDAP included). 2FA-challenge failures are throttled separately and are
// excluded here. Throttled attempts are not recorded, so the window can
// actually expire instead of being extended by the attacker.
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES_PER_ACCOUNT = 10;
const LOGIN_MAX_FAILURES_PER_IP = 30;

async function isLoginThrottled(login: string): Promise<boolean> {
  const since = new Date(Date.now() - LOGIN_WINDOW_MS);
  const base = {
    successful: false,
    createdAt: { gte: since },
    // Exclude 2FA-challenge failures; the explicit null arm matters because
    // NOT (userAgent = ...) drops NULL-userAgent rows in Postgres.
    OR: [{ userAgent: null }, { NOT: { userAgent: '2fa-challenge' } }],
  };
  try {
    const accountFailures = await prisma.loginAttempt.count({ where: { ...base, username: login } });
    if (accountFailures >= LOGIN_MAX_FAILURES_PER_ACCOUNT) return true;
    const ip = await clientIp();
    if (ip) {
      const ipFailures = await prisma.loginAttempt.count({ where: { ...base, ipAddress: ip } });
      if (ipFailures >= LOGIN_MAX_FAILURES_PER_IP) return true;
    }
  } catch {
    // never let the throttle check break login on a DB hiccup
  }
  return false;
}

// Compared against when the account does not exist, so unknown-user and
// wrong-password take the same bcrypt time (no account-enumeration timing leak).
const DUMMY_PASSWORD_HASH = '$2b$10$WbAZ6A.Nhob4YvHSCbyZB.Bze.Ucd0sxiN5lUnESnkxfy8xSomaqC';

async function finishLogin(userId: number, username: string) {
  await prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  await createSession(userId);
  await logAction({ userId, actionType: 'login', itemType: 'User', itemId: userId, itemLabel: username });
}

export async function loginAction(formData: FormData) {
  const login = String(formData.get('login') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!login || !password) redirect('/login?error=missing');
  if (await isLoginThrottled(login)) redirect('/login?error=throttled');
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
  // Login disabled (activated=false) accounts cannot sign in — same error as
  // bad credentials, and the bcrypt compare runs either way (timing).
  const passwordOk = await verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
  if (!user || !user.activated || !passwordOk) {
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
