import { prisma } from './prisma';

export interface ExpiringLicense { id: number; name: string; expirationDate: Date; daysLeft: number }
export interface WarrantyAsset { id: number; name: string; assetTag: string; warrantyEnd: Date; daysLeft: number }
export interface OverdueAsset { id: number; name: string; assetTag: string; expectedCheckin: Date; assignedToName: string | null }

function daysUntil(d: Date, now: Date) {
  return Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export async function getExpiringItems(withinDays = 30) {
  const now = new Date();
  const horizon = new Date(now.getTime() + withinDays * 24 * 60 * 60 * 1000);

  const licenses = await prisma.license.findMany({
    where: { expirationDate: { not: null, lte: horizon } },
    orderBy: { expirationDate: 'asc' },
  });
  const expiringLicenses: ExpiringLicense[] = licenses
    .filter((l) => l.expirationDate)
    .map((l) => ({ id: l.id, name: l.name, expirationDate: l.expirationDate as Date, daysLeft: daysUntil(l.expirationDate as Date, now) }));

  const assets = await prisma.asset.findMany({
    where: { deletedAt: null, purchaseDate: { not: null }, warrantyMonths: { not: null } },
    select: { id: true, name: true, assetTag: true, purchaseDate: true, warrantyMonths: true },
  });
  const warrantyAssets: WarrantyAsset[] = [];
  for (const a of assets) {
    if (!a.purchaseDate || !a.warrantyMonths) continue;
    const end = new Date(a.purchaseDate);
    end.setMonth(end.getMonth() + a.warrantyMonths);
    if (end <= horizon) warrantyAssets.push({ id: a.id, name: a.name, assetTag: a.assetTag, warrantyEnd: end, daysLeft: daysUntil(end, now) });
  }
  warrantyAssets.sort((x, y) => x.warrantyEnd.getTime() - y.warrantyEnd.getTime());

  const overdueRaw = await prisma.asset.findMany({
    where: { deletedAt: null, expectedCheckin: { not: null, lt: now }, assignedToId: { not: null } },
    include: { assignedTo: true },
    orderBy: { expectedCheckin: 'asc' },
  });
  const overdueAssets: OverdueAsset[] = overdueRaw.map((a) => ({
    id: a.id, name: a.name, assetTag: a.assetTag,
    expectedCheckin: a.expectedCheckin as Date, assignedToName: a.assignedTo?.name ?? null,
  }));

  return { expiringLicenses, warrantyAssets, overdueAssets };
}

export function formatAlertsSummary(data: Awaited<ReturnType<typeof getExpiringItems>>, withinDays: number): string {
  const lines: string[] = [`Expiration & overdue alerts (next ${withinDays} days)`, ''];
  lines.push(`LICENSES EXPIRING (${data.expiringLicenses.length}):`);
  for (const l of data.expiringLicenses) {
    lines.push(`- ${l.name} — expires ${l.expirationDate.toISOString().slice(0, 10)} (${l.daysLeft < 0 ? `${-l.daysLeft} days ago` : `${l.daysLeft} days left`})`);
  }
  lines.push('', `ASSET WARRANTIES EXPIRING (${data.warrantyAssets.length}):`);
  for (const a of data.warrantyAssets) {
    lines.push(`- ${a.assetTag} — ${a.name} — warranty ends ${a.warrantyEnd.toISOString().slice(0, 10)} (${a.daysLeft < 0 ? `${-a.daysLeft} days ago` : `${a.daysLeft} days left`})`);
  }
  lines.push('', `OVERDUE CHECKINS (${data.overdueAssets.length}):`);
  for (const a of data.overdueAssets) {
    lines.push(`- ${a.assetTag} — ${a.name} — expected back ${a.expectedCheckin.toISOString().slice(0, 10)} (checked out to ${a.assignedToName ?? '—'})`);
  }
  return lines.join('\n');
}
