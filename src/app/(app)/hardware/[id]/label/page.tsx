import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getSettings } from '@/lib/settings';
import { qrSvg, barcodeSvg } from '@/lib/barcode';
import PageHeader from '@/components/PageHeader';
import PrintButton from '@/components/PrintButton';

export const dynamic = 'force-dynamic';

export default async function LabelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const asset = await prisma.asset.findUnique({
    where: { id: parseInt(id, 10) },
    include: { model: true, company: true },
  });
  if (!asset) notFound();
  const settings = await getSettings();
  const qr = await qrSvg(asset.assetTag);
  const barcode = barcodeSvg(asset.assetTag);
  return (
    <div>
      <PageHeader title={`Label — ${asset.assetTag}`}>
        <PrintButton />
      </PageHeader>
      <div className="card inline-block print:shadow-none">
        <div className="p-5 flex gap-5 items-center" style={{ minWidth: 380 }}>
          <div dangerouslySetInnerHTML={{ __html: qr }} />
          <div>
            {settings.label_show_company === '1' && <div className="text-xs text-gray-500">{asset.company?.name ?? settings.company_name}</div>}
            {settings.label_show_name === '1' && <div className="font-bold text-lg leading-tight">{asset.name}</div>}
            {settings.label_show_model === '1' && <div className="text-sm text-gray-600">{asset.model.name}</div>}
            {settings.label_show_serial === '1' && asset.serial && <div className="text-sm">Serial: {asset.serial}</div>}
            {settings.label_show_tag === '1' && (
              <div className="mt-2" dangerouslySetInnerHTML={{ __html: barcode }} />
            )}
          </div>
        </div>
      </div>
      <p className="text-sm text-gray-500 mt-3">Label size setting: {settings.label_size}. Use your browser&apos;s print dialog to print this label.</p>
    </div>
  );
}
