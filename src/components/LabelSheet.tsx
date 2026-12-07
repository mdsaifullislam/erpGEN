import { qrSvg, barcodeSvg } from '@/lib/barcode';

// Physical label sizes (mm) for the Admin → Labels "Label Size" presets.
// Custom label_width_mm / label_height_mm settings override these.
export const LABEL_SIZES: Record<string, { w: number; h: number }> = {
  small: { w: 57, h: 32 },
  standard: { w: 89, h: 57 },
  large: { w: 102, h: 64 },
};

export function resolveLabelSize(settings: Record<string, string>): { w: number; h: number } {
  const preset = LABEL_SIZES[settings.label_size] ?? LABEL_SIZES.standard;
  const customW = parseFloat(settings.label_width_mm || '');
  const customH = parseFloat(settings.label_height_mm || '');
  return {
    w: customW > 0 ? customW : preset.w,
    h: customH > 0 ? customH : preset.h,
  };
}

interface LabelAsset {
  assetTag: string;
  name: string;
  serial: string | null;
  model: { name: string };
  company: { name: string } | null;
}

/** One printable asset label sheet (QR + barcode), sized in millimetres. */
export default async function LabelSheet({
  asset,
  settings,
  w,
  h,
}: {
  asset: LabelAsset;
  settings: Record<string, string>;
  w: number;
  h: number;
}) {
  const small = h <= 40;
  const qrSize = Math.max(16, h - 7); // mm, leaves room for padding
  const qr = await qrSvg(asset.assetTag);
  const barcode = barcodeSvg(asset.assetTag);
  return (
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
  );
}
