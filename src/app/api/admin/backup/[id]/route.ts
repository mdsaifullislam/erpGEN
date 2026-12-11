import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  // Backups contain password hashes and 2FA secrets: superadmin only.
  let user;
  try {
    user = await requirePermission('admin');
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (user.role !== 'superadmin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { id } = await params;
  const rec = await prisma.backupRecord.findUnique({ where: { id: parseInt(id, 10) } });
  if (!rec) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return new NextResponse(JSON.stringify(rec.data, null, 2), {
    headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="${rec.name}"` },
  });
}
