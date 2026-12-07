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

export function verifyTotp(totpSecret: string, token: string): boolean {
  const clean = token.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean)) return false;
  try {
    const res = verifySync({ secret: totpSecret, token: clean });
    return !!res.valid;
  } catch {
    return false;
  }
}

/** Test helper (also used by the verification script): current code for a secret. */
export function currentTotpCode(totpSecret: string): string {
  return generateSync({ secret: totpSecret });
}

/** After a successful password check, park the user id in a short-lived cookie until the TOTP challenge passes. */
export async function setPendingTwoFactor(userId: number) {
  const token = await new SignJWT({ uid: userId, stage: '2fa' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(secret);
  const jar = await cookies();
  jar.set(PENDING_2FA_COOKIE, token, {
    httpOnly: true, sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/', maxAge: 60 * 5,
  });
}

export async function getPendingTwoFactorUserId(): Promise<number | null> {
  const jar = await cookies();
  const token = jar.get(PENDING_2FA_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload.stage === '2fa' && typeof payload.uid === 'number' ? payload.uid : null;
  } catch {
    return null;
  }
}

export async function clearPendingTwoFactor() {
  const jar = await cookies();
  jar.delete(PENDING_2FA_COOKIE);
}
