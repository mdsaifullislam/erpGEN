import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getSettings } from '@/lib/settings';
import { qrSvg, barcodeSvg } from '@/lib/barcode';
import PageHeader from '@/components/PageHeader';
import PrintButton from '@/components/PrintButton';

export const dynamic = 'force-dynamic';

// Physical label sizes (mm) for the Admin → Labels "Label Size" presets.
// Custom label_width_mm / label_height_mm settings override these.
const LABEL_SIZES: Record<string, { w: number; h: number }> = {
  small: { w: 57, h: 32 },
  standard: { w: 89, h: 57 },
  large: { w: 102, h: 64 },
};

export default async function LabelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const asset = await prisma.asset.findUnique({
    where: { id: parseInt(id, 10) },
    include: { model: true, company: true },
  });
  if (!asset) notFound();
  const settings = await getSettings();

  const preset = LABEL_SIZES[settings.label_size] ?? LABEL_SIZES.standard;
  const customW = parseFloat(settings.label_width_mm || '');
  const customH = parseFloat(settings.label_height_mm || '');
  const w = customW > 0 ? customW : preset.w;
  const h = customH > 0 ? customH : preset.h;
  const small = h <= 40;
  const qrSize = Math.max(16, h - 7); // mm, leaves room for padding

  const qr = await qrSvg(asset.assetTag);
  const barcode = barcodeSvg(asset.assetTag);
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
          <div
            className="label-sheet bg-white shadow-md print:shadow-none flex items-center"
            style={{ width: `${w}mm`, height: `${h}mm`, padding: '2.5mm', gap: '3mm', boxSizing: 'border-box' }}
          >
            <div className="label-qr shrink-0" style={{ width: `${qrSize}mm`, height: `${qrSize}mm` }} dangerouslySetInnerHTML={{ __html: qr }} />
            <div className="min-w-0">
              {settings.label_show_company === '1' && <div className="text-[10px] text-gray-500 truncate">{asset.company?.name ?? settings.company_name}</div>}
              {settings.label_show_name === '1' && <div className={`font-bold leading-tight ${small ? 'text-sm' : 'text-lg'}`}>{asset.name}</div>}
              {settings.label_show_model === '1' && <div className={`${small ? 'text-[11px]' : 'text-sm'} text-gray-600`}>{asset.model.name}</div>}
              {settings.label_show_serial === '1' && asset.serial && <div className={small ? 'text-[11px]' : 'text-sm'}>Serial: {asset.serial}</div>}
              {settings.label_show_tag === '1' && (
                <div className="label-barcode mt-1" style={{ maxWidth: `${w - qrSize - 12}mm` }} dangerouslySetInnerHTML={{ __html: barcode }} />
              )}
            </div>
          </div>
        </div>
      </div>
      <p className="text-sm text-gray-500 mt-3 text-center print:hidden">
        Label size: {w}mm × {h}mm{customW > 0 && customH > 0 ? ' (custom)' : ` (${settings.label_size})`}. Printing outputs only the label, at this size.
      </p>
    </div>
  );
}
