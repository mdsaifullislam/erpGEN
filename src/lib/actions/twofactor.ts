'use server';

import { redirect } from 'next/navigation';
import { prisma } from '../prisma';
import { createSession, getCurrentUser, getSessionUserId, requirePermission } from '../auth';
import { logAction } from '../log';
import { getSetting } from '../settings';
import {
  getPendingTwoFactorUserId, clearPendingTwoFactor, verifyTotp, newTotpSecret,
  encryptTotpSecret, isEncryptedTotpSecret,
} from '../twofactor';

// Marker stored in LoginAttempt.userAgent so 2FA challenge attempts can be
// throttled separately from password failures.
const CHALLENGE_MARKER = '2fa-challenge';
const CHALLENGE_MAX_FAILURES = 5;
const CHALLENGE_WINDOW_MS = 15 * 60 * 1000;

async function recordChallengeAttempt(username: string, successful: boolean) {
  await prisma.loginAttempt.create({
    data: { username, successful, userAgent: CHALLENGE_MARKER },
  }).catch(() => undefined);
}

/** Failures in the window since the last successful challenge. */
async function recentChallengeFailures(username: string): Promise<number> {
  const windowStart = new Date(Date.now() - CHALLENGE_WINDOW_MS);
  const lastSuccess = await prisma.loginAttempt.findFirst({
    where: { username, successful: true, userAgent: CHALLENGE_MARKER, createdAt: { gte: windowStart } },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
  }).catch(() => null);
  return prisma.loginAttempt.count({
    where: {
      username, successful: false, userAgent: CHALLENGE_MARKER,
      createdAt: { gt: lastSuccess?.createdAt ?? windowStart },
    },
  }).catch(() => 0);
}

/** Step 2 of login: verify the TOTP code for the pending user, then create the real session. */
export async function verifyChallengeAction(formData: FormData) {
  const code = String(formData.get('code') ?? '');
  const userId = await getPendingTwoFactorUserId();
  if (!userId) redirect('/login');
  const user = await prisma.user.findFirst({ where: { id: userId!, deletedAt: null, activated: true } });
  if (!user || !user.twoFactorSecret) {
    await clearPendingTwoFactor();
    redirect('/login');
  }
  if ((await recentChallengeFailures(user!.username)) >= CHALLENGE_MAX_FAILURES) {
    await clearPendingTwoFactor();
    redirect('/login?error=throttled');
  }
  if (!verifyTotp(user!.twoFactorSecret!, code)) {
    await recordChallengeAttempt(user!.username, false);
    redirect('/login/2fa?error=invalid');
  }
  await recordChallengeAttempt(user!.username, true);
  await clearPendingTwoFactor();
  await prisma.user.update({
    where: { id: user!.id },
    data: {
      lastLoginAt: new Date(),
      // Opportunistically upgrade a legacy plaintext secret to encrypted-at-rest.
      ...(isEncryptedTotpSecret(user!.twoFactorSecret!)
        ? {}
        : { twoFactorSecret: encryptTotpSecret(user!.twoFactorSecret!) }),
    },
  });
  await createSession(user!.id);
  await logAction({ userId: user!.id, actionType: 'login', itemType: 'User', itemId: user!.id, itemLabel: user!.username, note: '2FA verified' });
  redirect('/');
}

/**
 * The user enrolling in 2FA: either a pending-enrolment login (required
 * policy, no session yet) or a signed-in user. Resolved from the pending
 * cookie / raw session id because getCurrentUser() rejects not-yet-enrolled
 * users under the required policy.
 */
async function resolveEnrolmentUser() {
  const pendingId = await getPendingTwoFactorUserId('2fa-enrol');
  const uid = pendingId ?? (await getSessionUserId());
  if (!uid) return { user: null, pending: false };
  const user = await prisma.user.findFirst({ where: { id: uid, deletedAt: null, activated: true } });
  return { user, pending: pendingId !== null };
}

function enrolReturnTo(formData: FormData | null, pending: boolean): string {
  const requested = formData ? String(formData.get('returnTo') ?? '') : '';
  if (requested === '/login/2fa-enrol' || requested === '/account/2fa') return requested;
  return pending ? '/login/2fa-enrol' : '/account/2fa';
}

/**
 * Generate (or regenerate) a pending secret. Regenerating while 2FA is
 * already enabled requires a current code from the existing secret —
 * otherwise a hijacked session could silently replace/disable 2FA.
 */
export async function startEnrolmentAction(formData: FormData) {
  const { user, pending } = await resolveEnrolmentUser();
  if (!user) redirect('/login');
  const returnTo = enrolReturnTo(formData, pending);
  if (user!.twoFactorEnabled) {
    const code = String(formData.get('code') ?? '');
    if (!user!.twoFactorSecret || !verifyTotp(user!.twoFactorSecret, code)) {
      redirect(`${returnTo}?error=invalid`);
    }
  }
  await prisma.user.update({
    where: { id: user!.id },
    data: { twoFactorSecret: encryptTotpSecret(newTotpSecret()), twoFactorEnabled: false },
  });
  await logAction({ userId: user!.id, actionType: 'update', itemType: 'User', itemId: user!.id, itemLabel: user!.username, note: '2FA enrolment (re)started' });
  redirect(returnTo);
}

export async function confirmEnrolmentAction(formData: FormData) {
  const { user, pending } = await resolveEnrolmentUser();
  if (!user) redirect('/login');
  const returnTo = enrolReturnTo(formData, pending);
  const code = String(formData.get('code') ?? '');
  if (!user!.twoFactorSecret || !verifyTotp(user!.twoFactorSecret, code)) {
    redirect(`${returnTo}?error=invalid`);
  }
  await prisma.user.update({
    where: { id: user!.id },
    data: {
      twoFactorEnabled: true,
      ...(isEncryptedTotpSecret(user!.twoFactorSecret!)
        ? {}
        : { twoFactorSecret: encryptTotpSecret(user!.twoFactorSecret!) }),
    },
  });
  await logAction({ userId: user!.id, actionType: 'update', itemType: 'User', itemId: user!.id, itemLabel: user!.username, note: '2FA enabled' });
  if (pending) {
    // Mandatory enrolment finished — only now does the full session exist.
    await clearPendingTwoFactor();
    await prisma.user.update({ where: { id: user!.id }, data: { lastLoginAt: new Date() } });
    await createSession(user!.id);
    redirect('/');
  }
  redirect('/account/2fa?enabled=1');
}

export async function disableTwoFactorAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  if ((await getSetting('two_factor_setting').catch(() => 'optional')) === 'required') {
    redirect('/account/2fa?error=required');
  }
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
