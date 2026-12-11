import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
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
  const clean = token.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean)) return false;
  try {
    const res = verifySync({ secret: decryptTotpSecret(storedSecret), token: clean });
    return !!res.valid;
  } catch {
    return false;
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

export async function getPendingTwoFactorUserId(stage: PendingStage = '2fa'): Promise<number | null> {
  const jar = await cookies();
  const token = jar.get(PENDING_2FA_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload.stage === stage && typeof payload.uid === 'number' ? payload.uid : null;
  } catch {
    return null;
  }
}

export async function clearPendingTwoFactor() {
  const jar = await cookies();
  jar.delete(PENDING_2FA_COOKIE);
}
