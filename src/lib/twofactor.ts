import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from 'crypto';
import { generateSecret, generateURI, generateSync, verifySync } from 'otplib';
import QRCode from 'qrcode';
import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';

const secret = new TextEncoder().encode(process.env.SESSION_SECRET || 'dev-secret-change-me');
export const PENDING_2FA_COOKIE = 'erpgen_pending_2fa';

export function newTotpSecret(): string {
  return generateSecret();
}

export function totpUri(issuer: string, accountLabel: string, totpSecret: string): string {
  return generateURI({ issuer, label: accountLabel, secret: totpSecret });
}

export async function totpQrDataUrl(uri: string): Promise<string> {
  return QRCode.toDataURL(uri, { margin: 1, width: 220 });
}

const ENC_PREFIX = 'enc:v1:';

/** AES-256-GCM key derived from SESSION_SECRET. Rotating SESSION_SECRET invalidates stored TOTP secrets (users must re-enrol). */
function totpKey(): Buffer {
  return createHash('sha256').update(`erpgen-totp:${process.env.SESSION_SECRET || 'dev-secret-change-me'}`).digest();
}

/** Encrypt a TOTP secret for storage, so DB rows and backups never hold it in plaintext. */
export function encryptTotpSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', totpKey(), iv);
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return ENC_PREFIX + [iv, cipher.getAuthTag(), ct].map((b) => b.toString('base64url')).join('.');
}

export function isEncryptedTotpSecret(stored: string): boolean {
  return stored.startsWith(ENC_PREFIX);
}

/** Decrypt a stored TOTP secret. Legacy plaintext values (pre-encryption rows) pass through unchanged. */
export function decryptTotpSecret(stored: string): string {
  if (!isEncryptedTotpSecret(stored)) return stored;
  const [iv, tag, ct] = stored.slice(ENC_PREFIX.length).split('.').map((s) => Buffer.from(s, 'base64url'));
  const decipher = createDecipheriv('aes-256-gcm', totpKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
}

export function verifyTotp(storedSecret: string, token: string): boolean {
  return verifyTotpStep(storedSecret, token) !== null;
}

/**
 * Like verifyTotp, but returns the TOTP time-step the code belongs to so
 * callers can record it as consumed — the same code must not be replayable
 * across challenge / disable / re-enrol within its validity window.
 */
export function verifyTotpStep(storedSecret: string, token: string): number | null {
  const clean = token.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean)) return null;
  try {
    const res = verifySync({ secret: decryptTotpSecret(storedSecret), token: clean });
    if (!res.valid) return null;
    const delta = 'delta' in res && typeof res.delta === 'number' ? res.delta : 0;
    return Math.floor(Date.now() / 30000) + delta;
  } catch {
    return null;
  }
}

/** Test helper (also used by the verification script): current code for a secret. */
export function currentTotpCode(totpSecret: string): string {
  return generateSync({ secret: totpSecret });
}

export type PendingStage = '2fa' | '2fa-enrol';

/**
 * After a successful password check, park the user id in a short-lived cookie
 * until the TOTP challenge ('2fa') or mandatory enrolment ('2fa-enrol')
 * passes. No full session exists while this cookie is the only credential.
 */
export async function setPendingTwoFactor(userId: number, stage: PendingStage = '2fa') {
  const minutes = stage === '2fa-enrol' ? 15 : 5;
  const token = await new SignJWT({ uid: userId, stage })
    .setJti(randomUUID())
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${minutes}m`)
    .sign(secret);
  const jar = await cookies();
  jar.set(PENDING_2FA_COOKIE, token, {
    httpOnly: true, sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/', maxAge: 60 * minutes,
  });
}

export async function getPendingTwoFactor(
  stage: PendingStage = '2fa',
): Promise<{ uid: number; jti: string } | null> {
  const jar = await cookies();
  const token = jar.get(PENDING_2FA_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    // jti is required: pending tokens are consumed server-side exactly once,
    // so a captured cookie cannot be replayed after logout/session minting.
    return payload.stage === stage && typeof payload.uid === 'number' && typeof payload.jti === 'string'
      ? { uid: payload.uid, jti: payload.jti }
      : null;
  } catch {
    return null;
  }
}

export async function getPendingTwoFactorUserId(stage: PendingStage = '2fa'): Promise<number | null> {
  return (await getPendingTwoFactor(stage))?.uid ?? null;
}

export async function clearPendingTwoFactor() {
  const jar = await cookies();
  jar.delete(PENDING_2FA_COOKIE);
}
