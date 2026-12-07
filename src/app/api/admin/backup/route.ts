import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { buildBackup } from '@/lib/backup';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requirePermission('settings.manage');
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const backup = await buildBackup();
  return new NextResponse(JSON.stringify(backup, null, 2), {
    headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="erpgen-backup-${new Date().toISOString().slice(0, 10)}.json"` },
  });
}
