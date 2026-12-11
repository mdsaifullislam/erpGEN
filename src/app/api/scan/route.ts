import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, hasPermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** Quick Scan lookup: find an asset by exact tag (or serial) for the scan panel. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ found: false, error: 'Unauthorized' }, { status: 401 });
  // Asset tags are sequential/predictable, so login alone would let any
  // account enumerate inventory + assignees — require the module view gate.
  if (!hasPermission(user, 'assets.view')) {
    return NextResponse.json({ found: false, error: 'Forbidden' }, { status: 403 });
  }
  const tag = new URL(req.url).searchParams.get('tag')?.trim() ?? '';
  if (!tag) return NextResponse.json({ found: false, error: 'Missing tag' }, { status: 400 });

  const asset = await prisma.asset.findFirst({
    where: {
      deletedAt: null,
      OR: [
        { assetTag: { equals: tag, mode: 'insensitive' } },
        { serial: { equals: tag, mode: 'insensitive' } },
      ],
    },
    include: {
      model: true, status: true, location: true,
      assignedTo: { select: { id: true, name: true } },
      assignedLocation: { select: { id: true, name: true } },
    },
  });
  if (!asset) return NextResponse.json({ found: false });

  const checkedOut = !!(asset.assignedToId || asset.assignedLocationId || asset.assignedAssetId);
  return NextResponse.json({
    found: true,
    id: asset.id,
    assetTag: asset.assetTag,
    name: asset.name,
    serial: asset.serial,
    model: asset.model.name,
    status: asset.status.name,
    statusType: asset.status.type,
    checkedOut,
    assignedToName: asset.assignedTo?.name ?? asset.assignedLocation?.name ?? null,
    locationName: asset.location?.name ?? null,
    expectedCheckin: asset.expectedCheckin?.toISOString() ?? null,
    lastAuditDate: asset.lastAuditDate?.toISOString() ?? null,
  });
}
