'use server';

import { redirect } from 'next/navigation';
import { prisma } from '../prisma';
import { createSession, getCurrentUser, requirePermission } from '../auth';
import { logAction } from '../log';
import { getPendingTwoFactorUserId, clearPendingTwoFactor, verifyTotp, newTotpSecret } from '../twofactor';

/** Step 2 of login: verify the TOTP code for the pending user, then create the real session. */
export async function verifyChallengeAction(formData: FormData) {
  const code = String(formData.get('code') ?? '');
  const userId = await getPendingTwoFactorUserId();
  if (!userId) redirect('/login');
  const user = await prisma.user.findFirst({ where: { id: userId!, deletedAt: null, activated: true } });
  if (!user || !user.twoFactorSecret || !verifyTotp(user.twoFactorSecret, code)) {
    redirect('/login/2fa?error=invalid');
  }
  await clearPendingTwoFactor();
  await prisma.user.update({ where: { id: user!.id }, data: { lastLoginAt: new Date() } });
  await createSession(user!.id);
  await logAction({ userId: user!.id, actionType: 'login', itemType: 'User', itemId: user!.id, itemLabel: user!.username, note: '2FA verified' });
  redirect('/');
}

/** Generate (or regenerate) a pending secret for the signed-in user. Enrolment completes via confirmEnrolmentAction. */
export async function startEnrolmentAction() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  await prisma.user.update({ where: { id: user!.id }, data: { twoFactorSecret: newTotpSecret(), twoFactorEnabled: false } });
  redirect('/account/2fa');
}

export async function confirmEnrolmentAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const code = String(formData.get('code') ?? '');
  if (!user!.twoFactorSecret || !verifyTotp(user!.twoFactorSecret, code)) {
    redirect('/account/2fa?error=invalid');
  }
  await prisma.user.update({ where: { id: user!.id }, data: { twoFactorEnabled: true } });
  await logAction({ userId: user!.id, actionType: 'update', itemType: 'User', itemId: user!.id, itemLabel: user!.username, note: '2FA enabled' });
  redirect('/account/2fa?enabled=1');
}

export async function disableTwoFactorAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const code = String(formData.get('code') ?? '');
  if (!user!.twoFactorSecret || !verifyTotp(user!.twoFactorSecret, code)) {
    redirect('/account/2fa?error=invalid');
  }
  await prisma.user.update({ where: { id: user!.id }, data: { twoFactorEnabled: false, twoFactorSecret: null } });
  await logAction({ userId: user!.id, actionType: 'update', itemType: 'User', itemId: user!.id, itemLabel: user!.username, note: '2FA disabled' });
  redirect('/account/2fa?disabled=1');
}

/** Admin "Test LDAP" action (Admin → LDAP page). */
export async function testLdapAction(formData: FormData) {
  await requirePermission('admin');
  const username = String(formData.get('username') ?? 'admin');
  const { ldapTestSearch } = await import('../ldap');
  const res = await ldapTestSearch(username);
  redirect(`/admin/ldap?test=${encodeURIComponent(`${res.ok ? 'OK' : 'Failed'}: ${res.message}`)}`);
}
