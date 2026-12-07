import { qrSvg, barcodeSvg } from '@/lib/barcode';
import type { ResolvedLabelTemplate } from '@/lib/labels';
import { renderLabelTitle, LABEL_SIZES } from '@/lib/labels';

export { LABEL_SIZES };

export function resolveLabelSize(settings: Record<string, string>): { w: number; h: number } {
  const preset = LABEL_SIZES[settings.label_size] ?? LABEL_SIZES.standard;
  const customW = parseFloat(settings.label_width_mm || '');
  const customH = parseFloat(settings.label_height_mm || '');
  return {
    w: customW > 0 ? customW : preset.w,
    h: customH > 0 ? customH : preset.h,
  };
}

export interface LabelAsset {
  assetTag: string;
  name: string;
  serial: string | null;
  model: { name: string };
  company: { name: string } | null;
  location?: { name: string } | null;
}

/** One printable asset label sheet, rendered from a label template. */
export default async function LabelSheet({
  asset,
  template,
  settings,
}: {
  asset: LabelAsset;
  template: ResolvedLabelTemplate;
  settings: Record<string, string>;
}) {
  const { w, h } = template;
  const small = h <= 40;
  const qrSize = Math.max(16, h - 7); // mm, leaves room for padding
  const qr = template.showQr ? await qrSvg(asset.assetTag) : null;
  const barcode = template.showBarcode ? barcodeSvg(asset.assetTag) : null;
  const companyName = asset.company?.name ?? settings.company_name ?? '';
  const titleParts = renderLabelTitle(template.titleTemplate, {
    COMPANY: companyName,
    NAME: asset.name,
    SERIAL: asset.serial ?? '',
    MODEL: asset.model.name,
    TAG: asset.assetTag,
  });
  const logoText = template.logoChoice === 'company' ? companyName : template.logoChoice === 'site' ? (settings.site_logo_text ?? '') : '';

  const fieldValue = (key: string): string | null => {
    switch (key) {
      case 'name': return asset.name;
      case 'model': return asset.model.name;
      case 'serial': return asset.serial ? `Serial: ${asset.serial}` : null;
      case 'tag': return asset.assetTag;
      case 'company': return companyName || null;
      case 'location': return asset.location?.name ?? null;
      default: return null;
    }
  };

  return (
    <div
      className="label-sheet bg-white shadow-md print:shadow-none flex items-center"
      style={{ width: `${w}mm`, height: `${h}mm`, padding: '2.5mm', gap: '3mm', boxSizing: 'border-box' }}
    >
      {qr && (
        <div className="label-qr shrink-0" style={{ width: `${qrSize}mm`, height: `${qrSize}mm` }} dangerouslySetInnerHTML={{ __html: qr }} />
      )}
      <div className="min-w-0">
        {logoText && <div className="text-[10px] font-semibold text-gray-500 truncate">{logoText}</div>}
        {titleParts.some((p) => p.text) && (
          <div className={`${small ? 'text-[11px]' : 'text-sm'} text-gray-600 truncate`}>
            {titleParts.map((p, i) => (p.bold ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>))}
          </div>
        )}
        {template.fields.map((key) => {
          const v = fieldValue(key);
          if (!v) return null;
          if (key === 'name') return <div key={key} className={`font-bold leading-tight ${small ? 'text-sm' : 'text-lg'}`}>{v}</div>;
          return <div key={key} className={`${small ? 'text-[11px]' : 'text-sm'} text-gray-600`}>{v}</div>;
        })}
        {barcode && (
          <div className="label-barcode mt-1" style={{ maxWidth: `${w - (qr ? qrSize : 0) - 12}mm` }} dangerouslySetInnerHTML={{ __html: barcode }} />
        )}
      </div>
    </div>
  );
}
