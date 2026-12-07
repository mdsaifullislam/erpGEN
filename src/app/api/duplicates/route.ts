import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * Live duplicate check for forms.
 * GET /api/duplicates?kind=assetTag|serial|licenseKey|username|email&value=X&excludeId=N
 * → { exists: boolean, label?: string }
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ exists: false }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  const kind = sp.get('kind') ?? '';
  const value = (sp.get('value') ?? '').trim();
  const excludeId = parseInt(sp.get('excludeId') ?? '', 10);
  if (!value) return NextResponse.json({ exists: false });

  const notSelf = Number.isNaN(excludeId) ? {} : { id: { not: excludeId } };
  const eq = { equals: value, mode: 'insensitive' as const };

  if (kind === 'assetTag') {
    const hit = await prisma.asset.findFirst({ where: { assetTag: eq, ...notSelf }, select: { assetTag: true } });
    return NextResponse.json({ exists: !!hit, label: hit?.assetTag });
  }
  if (kind === 'serial') {
    const hit = await prisma.asset.findFirst({ where: { serial: eq, ...notSelf }, select: { assetTag: true } });
    return NextResponse.json({ exists: !!hit, label: hit?.assetTag });
  }
  if (kind === 'licenseKey') {
    const hit = await prisma.license.findFirst({ where: { productKey: eq, ...notSelf }, select: { name: true } });
    return NextResponse.json({ exists: !!hit, label: hit?.name });
  }
  if (kind === 'username') {
    const hit = await prisma.user.findFirst({ where: { username: eq, ...notSelf }, select: { name: true } });
    return NextResponse.json({ exists: !!hit, label: hit?.name });
  }
  if (kind === 'email') {
    const hit = await prisma.user.findFirst({ where: { email: eq, ...notSelf }, select: { name: true } });
    return NextResponse.json({ exists: !!hit, label: hit?.name });
  }
  return NextResponse.json({ exists: false }, { status: 400 });
}
