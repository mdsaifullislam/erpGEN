'use server';

import { redirect } from 'next/navigation';
import { prisma } from '../prisma';
import { createSession, getCurrentUser, getSessionUserId, requirePermission } from '../auth';
import { logAction } from '../log';
import { getSetting } from '../settings';
import {
  getPendingTwoFactor, clearPendingTwoFactor, verifyTotpStep, newTotpSecret,
  encryptTotpSecret, isEncryptedTotpSecret,
} from '../twofactor';

// Markers stored in LoginAttempt.userAgent so 2FA code attempts can be
// throttled separately from password failures, and consumed one-time
// values (pending-token jtis, TOTP steps) recorded server-side.
const CHALLENGE_MARKER = '2fa-challenge';
const PROOF_MARKER = '2fa-proof';
const CONSUMED_MARKER = '2fa-consumed';
const CHALLENGE_MAX_FAILURES = 5;
const CHALLENGE_WINDOW_MS = 15 * 60 * 1000;

/**
 * Reserve one code-verification attempt BEFORE checking the code: under a
 * per-account advisory lock, count recent failures and insert a provisional
 * failure row. Parallel guesses therefore serialise on the reservation and
 * cannot all slip under the cap; a correct code flips its row to success.
 * Returns the attempt id, or null when throttled. Throws on DB error —
 * callers fail closed.
 */
async function reserveCodeAttempt(username: string, marker: string): Promise<number | null> {
  const windowStart = new Date(Date.now() - CHALLENGE_WINDOW_MS);
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${marker}:${username}`}))`;
    const lastSuccess = await tx.loginAttempt.findFirst({
      where: { username, successful: true, userAgent: marker, createdAt: { gte: windowStart } },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    const failures = await tx.loginAttempt.count({
      where: {
        username, successful: false, userAgent: marker,
        createdAt: { gt: lastSuccess?.createdAt ?? windowStart },
      },
    });
    if (failures >= CHALLENGE_MAX_FAILURES) return null;
    const row = await tx.loginAttempt.create({
      data: { username, successful: false, userAgent: marker },
      select: { id: true },
    });
    return row.id;
  });
}

async function markAttemptSuccess(attemptId: number) {
  await prisma.loginAttempt.update({ where: { id: attemptId }, data: { successful: true } });
}

/**
 * Consume a one-time value (pending-token jti or TOTP step) exactly once,
 * server-side. Returns false on replay. Throws on DB error (fail closed).
 */
async function consumeOnce(key: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
    const existing = await tx.loginAttempt.findFirst({
      where: { username: key, userAgent: CONSUMED_MARKER },
      select: { id: true },
    });
    if (existing) return false;
    await tx.loginAttempt.create({
      data: { username: key, successful: true, userAgent: CONSUMED_MARKER },
    });
    return true;
  });
}

/** Step 2 of login: verify the TOTP code for the pending user, then create the real session. */
export async function verifyChallengeAction(formData: FormData) {
  const code = String(formData.get('code') ?? '');
  const pending = await getPendingTwoFactor();
  if (!pending) redirect('/login');
  const user = await prisma.user.findFirst({ where: { id: pending!.uid, deletedAt: null, activated: true } });
  if (!user || !user.twoFactorSecret) {
    await clearPendingTwoFactor();
    redirect('/login');
  }
  let attemptId: number | null = null;
  try {
    attemptId = await reserveCodeAttempt(user!.username, CHALLENGE_MARKER);
  } catch {
    attemptId = null; // fail closed: throttle store unavailable
  }
  if (attemptId === null) {
    await clearPendingTwoFactor();
    redirect('/login?error=throttled');
  }
  const step = verifyTotpStep(user!.twoFactorSecret!, code);
  if (step === null) {
    redirect('/login/2fa?error=invalid');
  }
  // One-time consumption: neither the pending token nor this TOTP step may
  // be replayed to mint another session.
  let consumed = false;
  try {
    consumed = (await consumeOnce(`2fa-pending:${pending!.jti}`))
      && (await consumeOnce(`2fa-step:${user!.id}:${step}`));
  } catch {
    consumed = false;
  }
  if (!consumed) {
    await clearPendingTwoFactor();
    redirect('/login');
  }
  await markAttemptSuccess(attemptId!).catch(() => undefined);
  await clearPendingTwoFactor();
  // Conditional update pinned to the secret we verified against, so a
  // concurrent rotation is never overwritten by the legacy-plaintext upgrade.
  await prisma.user.updateMany({
    where: { id: user!.id, twoFactorSecret: user!.twoFactorSecret },
    data: {
      lastLoginAt: new Date(),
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
  const pendingToken = await getPendingTwoFactor('2fa-enrol');
  const uid = pendingToken?.uid ?? (await getSessionUserId());
  if (!uid) return { user: null, pending: false, pendingJti: null as string | null };
  const user = await prisma.user.findFirst({ where: { id: uid, deletedAt: null, activated: true } });
  return { user, pending: pendingToken !== null, pendingJti: pendingToken?.jti ?? null };
}

/**
 * Verify a proof code (disable / re-enrol / confirm) with the same
 * reserve-before-verify throttle and one-time step consumption as the
 * login challenge. Returns false on wrong code, throttle, replay, or
 * throttle-store failure (fail closed).
 */
async function verifyProofCode(
  user: { id: number; username: string; twoFactorSecret: string | null },
  code: string,
): Promise<boolean> {
  if (!user.twoFactorSecret) return false;
  let attemptId: number | null = null;
  try {
    attemptId = await reserveCodeAttempt(user.username, PROOF_MARKER);
  } catch {
    return false;
  }
  if (attemptId === null) return false;
  const step = verifyTotpStep(user.twoFactorSecret, code);
  if (step === null) return false;
  let consumed = false;
  try {
    consumed = await consumeOnce(`2fa-step:${user.id}:${step}`);
  } catch {
    consumed = false;
  }
  if (!consumed) return false;
  await markAttemptSuccess(attemptId).catch(() => undefined);
  return true;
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
    if (!(await verifyProofCode(user!, code))) {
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
  const { user, pending, pendingJti } = await resolveEnrolmentUser();
  if (!user) redirect('/login');
  const returnTo = enrolReturnTo(formData, pending);
  const code = String(formData.get('code') ?? '');
  if (!(await verifyProofCode(user!, code))) {
    redirect(`${returnTo}?error=invalid`);
  }
  // Conditional on the exact secret verified above: a concurrent rotation
  // (second tab/session) must not be silently enabled instead.
  const updated = await prisma.user.updateMany({
    where: { id: user!.id, twoFactorSecret: user!.twoFactorSecret },
    data: {
      twoFactorEnabled: true,
      ...(isEncryptedTotpSecret(user!.twoFactorSecret!)
        ? {}
        : { twoFactorSecret: encryptTotpSecret(user!.twoFactorSecret!) }),
    },
  });
  if (updated.count !== 1) redirect(`${returnTo}?error=invalid`);
  await logAction({ userId: user!.id, actionType: 'update', itemType: 'User', itemId: user!.id, itemLabel: user!.username, note: '2FA enabled' });
  if (pending) {
    // Mandatory enrolment finished — consume the pending token exactly once
    // before the full session exists, so it cannot be replayed.
    let consumed = false;
    try {
      consumed = pendingJti !== null && (await consumeOnce(`2fa-pending:${pendingJti}`));
    } catch {
      consumed = false;
    }
    await clearPendingTwoFactor();
    if (!consumed) redirect('/login');
    await prisma.user.update({ where: { id: user!.id }, data: { lastLoginAt: new Date() } });
    await createSession(user!.id);
    redirect('/');
  }
  redirect('/account/2fa?enabled=1');
}

export async function disableTwoFactorAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  if ((await getSetting('two_factor_setting').catch(() => 'required')) === 'required') {
    redirect('/account/2fa?error=required');
  }
  const code = String(formData.get('code') ?? '');
  if (!(await verifyProofCode(user!, code))) {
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
