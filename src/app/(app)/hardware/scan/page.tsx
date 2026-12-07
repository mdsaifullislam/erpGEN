import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import PageHeader from '@/components/PageHeader';
import ScanPanel from './ScanPanel';

export const dynamic = 'force-dynamic';

export default async function QuickScanPage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string; msg?: string }>;
}) {
  await requirePermission('assets.view');
  const sp = await searchParams;
  const users = await prisma.user.findMany({
    where: { deletedAt: null, activated: true },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
  return (
    <div>
      <PageHeader title="Quick Scan" breadcrumb="Assets / Quick Scan" />
      <p className="text-sm text-gray-500 mb-3">
        Scan an asset label (QR or barcode) or type the tag, then check out, check in or audit in one tap.
      </p>
      <ScanPanel users={users} initialTag={sp.tag} message={sp.msg} />
    </div>
  );
}
