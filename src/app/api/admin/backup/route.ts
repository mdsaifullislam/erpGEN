import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { buildBackup } from '@/lib/backup';

export const dynamic = 'force-dynamic';

export async function GET() {
  // Backups contain password hashes and 2FA secrets: superadmin only.
  let user;
  try {
    user = await requirePermission('admin');
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (user.role !== 'superadmin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const backup = await buildBackup();
  return new NextResponse(JSON.stringify(backup, null, 2), {
    headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="erpgen-backup-${new Date().toISOString().slice(0, 10)}.json"` },
  });
}
