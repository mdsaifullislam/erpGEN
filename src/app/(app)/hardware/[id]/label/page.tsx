import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getSettings } from '@/lib/settings';
import PageHeader from '@/components/PageHeader';
import PrintButton from '@/components/PrintButton';
import LabelSheet from '@/components/LabelSheet';
import { getActiveLabelTemplate } from '@/lib/labels';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function LabelPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('assets.view');
  const { id } = await params;
  const asset = await prisma.asset.findUnique({
    where: { id: parseInt(id, 10) },
    include: { model: true, company: true, location: true },
  });
  if (!asset) notFound();
  const settings = await getSettings();
  const template = await getActiveLabelTemplate(settings);
  const { w, h } = template;

  return (
    <div>
      {/* Printed page is exactly the label size; the .print-area rules in
          globals.css hide all app chrome so only the label prints. */}
      <style>{`@page { size: ${w}mm ${h}mm; margin: 0; @bottom-left { content: none; } @bottom-right { content: none; } }`}</style>
      <div className="print:hidden">
        <PageHeader title={`Label — ${asset.assetTag}`}>
          <PrintButton />
        </PageHeader>
      </div>
      <div className="flex justify-center py-2 print:py-0">
        <div className="print-area">
          <LabelSheet asset={asset} template={template} settings={settings} />
        </div>
      </div>
      <p className="text-sm text-gray-500 mt-3 text-center print:hidden">
        Label template: {template.name} — {w}mm × {h}mm. Printing outputs only the label, at this size.
      </p>
    </div>
  );
}
