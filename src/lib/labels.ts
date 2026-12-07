import { prisma } from './prisma';

// Physical label sizes (mm) for the legacy Admin → Labels "Label Size" presets.
export const LABEL_SIZES: Record<string, { w: number; h: number }> = {
  small: { w: 57, h: 32 },
  standard: { w: 89, h: 57 },
  large: { w: 102, h: 64 },
};

export interface ResolvedLabelTemplate {
  id: number | null;
  name: string;
  w: number;
  h: number;
  titleTemplate: string;
  fields: string[];
  showQr: boolean;
  showBarcode: boolean;
  logoChoice: string; // none | company | site
  source: 'template' | 'settings';
}

export const LABEL_FIELD_KEYS = ['name', 'model', 'serial', 'tag', 'company', 'location'] as const;

/**
 * The label layout to render with: the active LabelTemplate if one exists,
 * otherwise derived from the legacy Admin → Labels settings.
 */
export async function getActiveLabelTemplate(settings: Record<string, string>): Promise<ResolvedLabelTemplate> {
  const active = await prisma.labelTemplate.findFirst({ where: { isActive: true }, orderBy: { id: 'asc' } }).catch(() => null);
  if (active) {
    const fields = Array.isArray(active.fields) ? (active.fields as string[]) : ['name', 'model', 'serial', 'tag'];
    return {
      id: active.id, name: active.name, w: active.widthMm, h: active.heightMm,
      titleTemplate: active.titleTemplate, fields, showQr: active.showQr,
      showBarcode: active.showBarcode, logoChoice: active.logoChoice, source: 'template',
    };
  }
  const preset = LABEL_SIZES[settings.label_size] ?? LABEL_SIZES.standard;
  const customW = parseFloat(settings.label_width_mm || '');
  const customH = parseFloat(settings.label_height_mm || '');
  const fields: string[] = [];
  if (settings.label_show_name === '1') fields.push('name');
  if (settings.label_show_model === '1') fields.push('model');
  if (settings.label_show_serial === '1') fields.push('serial');
  if (settings.label_show_tag === '1') fields.push('tag');
  if (settings.label_show_company === '1') fields.push('company');
  return {
    id: null, name: 'Settings (legacy)', w: customW > 0 ? customW : preset.w, h: customH > 0 ? customH : preset.h,
    titleTemplate: '{COMPANY}', fields, showQr: true, showBarcode: true, logoChoice: 'none', source: 'settings',
  };
}

/** Replace {COMPANY}/{NAME}/{SERIAL}/{MODEL}/{TAG} placeholders; **text** renders bold. */
export function renderLabelTitle(template: string, vars: Record<string, string>): { bold: boolean; text: string }[] {
  const replaced = template.replace(/\{(COMPANY|NAME|SERIAL|MODEL|TAG)\}/gi, (_, k: string) => vars[k.toUpperCase()] ?? '');
  const parts: { bold: boolean; text: string }[] = [];
  for (const seg of replaced.split(/(\*\*[^*]+\*\*)/g)) {
    if (!seg) continue;
    if (seg.startsWith('**') && seg.endsWith('**')) parts.push({ bold: true, text: seg.slice(2, -2) });
    else parts.push({ bold: false, text: seg });
  }
  return parts;
}
