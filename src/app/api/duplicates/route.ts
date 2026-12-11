import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, hasPermission } from '@/lib/auth';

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

  // These checks serve create/edit forms and answer existence + label, so
  // login alone would be an oracle (people, license keys, asset tags).
  // Require the matching form permission per kind; unknown kinds default-deny.
  const KIND_PERMISSIONS: Record<string, string[]> = {
    assetTag: ['assets.view', 'assets.create', 'assets.edit'],
    serial: ['assets.view', 'assets.create', 'assets.edit'],
    licenseKey: ['licenses.create', 'licenses.edit'],
    username: ['users.create', 'users.edit'],
    email: ['users.create', 'users.edit'],
  };
  const allowed = KIND_PERMISSIONS[kind];
  if (!allowed) return NextResponse.json({ exists: false }, { status: 400 });
  if (!allowed.some((k) => hasPermission(user, k))) {
    return NextResponse.json({ exists: false, error: 'Forbidden' }, { status: 403 });
  }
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
