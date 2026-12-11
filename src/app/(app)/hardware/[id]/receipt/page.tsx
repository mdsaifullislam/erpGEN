import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getSettings } from '@/lib/settings';
import { fmtDate, fmtDateTime, fmtMoney } from '@/lib/utils';
import PageHeader from '@/components/PageHeader';
import PrintButton from '@/components/PrintButton';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('assets.view');
  const { id } = await params;
  const assetId = parseInt(id, 10);
  const asset = await prisma.asset.findUnique({
    where: { id: assetId },
    include: {
      model: { include: { category: true, manufacturer: true } },
      status: true, company: true, location: true, supplier: true,
      assignedTo: true, assignedLocation: true, assignedAsset: true,
    },
  });
  if (!asset) notFound();
  const settings = await getSettings();

  const [lastCheckoutLog, acceptance] = await Promise.all([
    prisma.actionLog.findFirst({
      where: { itemType: 'Asset', itemId: assetId, actionType: 'checkout' },
      include: { user: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.checkoutAcceptance.findFirst({
      where: { assetId },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const companyName = asset.company?.name ?? settings.company_name ?? settings.site_name;
  const assignee = asset.assignedTo?.name ?? asset.assignedLocation?.name ?? (asset.assignedAsset ? `${asset.assignedAsset.name} (${asset.assignedAsset.assetTag})` : null);
  const eula = asset.model.category?.eulaText ?? null;

  const rows: [string, string][] = [
    ['Asset Tag', asset.assetTag],
    ['Asset Name', asset.name],
    ['Serial', asset.serial ?? '—'],
    ['Model', `${asset.model.name}${asset.model.modelNumber ? ` (${asset.model.modelNumber})` : ''}`],
    ['Category', asset.model.category?.name ?? '—'],
    ['Manufacturer', asset.model.manufacturer?.name ?? '—'],
    ['Status', asset.status.name],
    ['Checked Out To', assignee ?? '— (not currently checked out)'],
    ['Checkout Date', fmtDateTime(asset.lastCheckoutAt ?? lastCheckoutLog?.createdAt)],
    ['Expected Checkin', fmtDate(asset.expectedCheckin)],
    ['Checked Out By', lastCheckoutLog?.user?.name ?? '—'],
    ['Purchase Cost', fmtMoney(asset.purchaseCost)],
  ];

  return (
    <div>
      <div className="print:hidden">
        <PageHeader title={`Checkout Receipt — ${asset.assetTag}`} breadcrumb={`Assets / ${asset.assetTag} / Receipt`}>
          <Link href={`/hardware/${asset.id}`} className="btn btn-default">Back to asset</Link>
          <PrintButton />
        </PageHeader>
      </div>

      <div className="flex justify-center py-2 print:py-0">
        <div className="print-area w-full max-w-3xl">
          <div className="receipt-sheet bg-white shadow-md print:shadow-none p-8 text-gray-800">
            <div className="text-center border-b pb-4 mb-4">
              <div className="text-2xl font-bold">{companyName}</div>
              <div className="text-sm text-gray-500">{settings.site_name}</div>
              <h2 className="text-lg font-semibold mt-3 tracking-wide">ASSET CHECKOUT RECEIPT</h2>
            </div>

            <table className="w-full text-sm">
              <tbody>
                {rows.map(([k, v]) => (
                  <tr key={k} className="border-b last:border-0">
                    <td className="py-2 pr-4 font-semibold text-gray-600 w-44 align-top">{k}</td>
                    <td className="py-2">{v}</td>
                  </tr>
                ))}
                {lastCheckoutLog?.note && (
                  <tr className="border-b last:border-0">
                    <td className="py-2 pr-4 font-semibold text-gray-600 align-top">Checkout Note</td>
                    <td className="py-2">{lastCheckoutLog.note}</td>
                  </tr>
                )}
                {asset.notes && (
                  <tr className="border-b last:border-0">
                    <td className="py-2 pr-4 font-semibold text-gray-600 align-top">Asset Notes</td>
                    <td className="py-2">{asset.notes}</td>
                  </tr>
                )}
              </tbody>
            </table>

            {eula && (
              <div className="mt-6">
                <div className="font-semibold text-sm mb-1">Terms &amp; Conditions (EULA)</div>
                <p className="text-sm text-gray-600 whitespace-pre-line border rounded p-3 bg-gray-50 print:bg-white">{eula}</p>
              </div>
            )}

            {acceptance?.acceptedAt && (
              <p className="text-sm mt-4">
                ✅ Accepted electronically by <strong>{acceptance.signatureName ?? assignee}</strong> on {fmtDateTime(acceptance.acceptedAt)}.
              </p>
            )}

            <div className="grid grid-cols-2 gap-10 mt-12 text-sm">
              <div>
                <div className="border-t border-gray-400 pt-2">Checked out by (IT / Admin)</div>
                <div className="text-gray-500 mt-1">{lastCheckoutLog?.user?.name ?? ''}</div>
              </div>
              <div>
                <div className="border-t border-gray-400 pt-2">Received by</div>
                <div className="text-gray-500 mt-1">{acceptance?.signatureName ?? assignee ?? ''}</div>
              </div>
            </div>

            <p className="text-xs text-gray-400 text-center mt-10">
              Generated {fmtDateTime(new Date())} · {settings.site_name} · Please return this asset by the expected checkin date.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
