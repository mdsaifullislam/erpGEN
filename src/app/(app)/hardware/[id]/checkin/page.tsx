import { notFound, redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { checkinAssetAction } from '@/lib/actions/assets';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function CheckinPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('assets.checkin');
  const { id } = await params;
  const asset = await prisma.asset.findUnique({
    where: { id: parseInt(id, 10) },
    include: { assignedTo: true, assignedLocation: true, assignedAsset: true },
  });
  if (!asset) notFound();
  if (!asset.assignedToId && !asset.assignedLocationId && !asset.assignedAssetId) redirect(`/hardware/${asset.id}`);
  const from = asset.assignedTo?.name ?? asset.assignedLocation?.name ?? asset.assignedAsset?.name ?? '—';
  return (
    <div>
      <PageHeader title={`Checkin — ${asset.name} (${asset.assetTag})`} />
      <form action={checkinAssetAction.bind(null, asset.id)} className="card card-blue max-w-2xl">
        <div className="card-body space-y-4">
          <p className="text-sm text-gray-600">Checking in from: <strong>{from}</strong></p>
          <div>
            <label className="label">Note</label>
            <textarea name="note" className="input" rows={2} />
          </div>
        </div>
        <div className="px-4 py-3 border-t flex gap-2">
          <button type="submit" className="btn btn-success">Checkin</button>
          <a href={`/hardware/${asset.id}`} className="btn btn-default">Cancel</a>
        </div>
      </form>
    </div>
  );
}
