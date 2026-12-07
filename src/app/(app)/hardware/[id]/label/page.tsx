import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getSettings } from '@/lib/settings';
import PageHeader from '@/components/PageHeader';
import PrintButton from '@/components/PrintButton';
import LabelSheet, { resolveLabelSize } from '@/components/LabelSheet';

export const dynamic = 'force-dynamic';

export default async function LabelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const asset = await prisma.asset.findUnique({
    where: { id: parseInt(id, 10) },
    include: { model: true, company: true },
  });
  if (!asset) notFound();
  const settings = await getSettings();
  const { w, h } = resolveLabelSize(settings);
  const custom = parseFloat(settings.label_width_mm || '') > 0 && parseFloat(settings.label_height_mm || '') > 0;

  return (
    <div>
      {/* Printed page is exactly the label size; the .print-area rules in
          globals.css hide all app chrome so only the label prints. */}
      <style>{`@page { size: ${w}mm ${h}mm; margin: 0; }`}</style>
      <div className="print:hidden">
        <PageHeader title={`Label — ${asset.assetTag}`}>
          <PrintButton />
        </PageHeader>
      </div>
      <div className="flex justify-center py-2 print:py-0">
        <div className="print-area">
          <LabelSheet asset={asset} settings={settings} w={w} h={h} />
        </div>
      </div>
      <p className="text-sm text-gray-500 mt-3 text-center print:hidden">
        Label size: {w}mm × {h}mm{custom ? ' (custom)' : ` (${settings.label_size})`}. Printing outputs only the label, at this size.
      </p>
    </div>
  );
}
