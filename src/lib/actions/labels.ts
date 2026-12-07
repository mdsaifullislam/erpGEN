'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '../prisma';
import { requirePermission } from '../auth';
import { logAction } from '../log';
import { parseFloatOrNull, str } from '../utils';
import { LABEL_FIELD_KEYS } from '../labels';

function templateData(formData: FormData) {
  const fields = LABEL_FIELD_KEYS.filter((k) => formData.get(`field_${k}`) === 'on');
  return {
    name: str(formData.get('name')) ?? 'Untitled template',
    widthMm: parseFloatOrNull(formData.get('widthMm')) ?? 89,
    heightMm: parseFloatOrNull(formData.get('heightMm')) ?? 57,
    titleTemplate: str(formData.get('titleTemplate')) ?? '{COMPANY}',
    fields: fields.length ? fields : ['name'],
    showQr: formData.get('showQr') === 'on',
    showBarcode: formData.get('showBarcode') === 'on',
    logoChoice: str(formData.get('logoChoice')) ?? 'none',
  };
}

export async function saveLabelTemplateAction(id: number | null, formData: FormData) {
  const user = await requirePermission('settings.manage');
  const data = templateData(formData);
  let savedId: number;
  if (id) {
    await prisma.labelTemplate.update({ where: { id }, data });
    savedId = id;
  } else {
    const count = await prisma.labelTemplate.count();
    const created = await prisma.labelTemplate.create({ data: { ...data, isActive: count === 0 } });
    savedId = created.id;
  }
  await logAction({ userId: user.id, actionType: id ? 'update' : 'create', itemType: 'LabelTemplate', itemId: savedId, itemLabel: data.name });
  revalidatePath('/admin/labels');
  redirect('/admin/labels?saved=1');
}

export async function activateLabelTemplateAction(id: number) {
  const user = await requirePermission('settings.manage');
  await prisma.labelTemplate.updateMany({ data: { isActive: false } });
  await prisma.labelTemplate.update({ where: { id }, data: { isActive: true } });
  await logAction({ userId: user.id, actionType: 'update', itemType: 'LabelTemplate', itemId: id, itemLabel: 'Activated label template' });
  revalidatePath('/admin/labels');
  redirect('/admin/labels?saved=1');
}

export async function cloneLabelTemplateAction(id: number) {
  const user = await requirePermission('settings.manage');
  const src = await prisma.labelTemplate.findUnique({ where: { id } });
  if (!src) throw new Error('Template not found');
  const copy = await prisma.labelTemplate.create({
    data: {
      name: `${src.name} (copy)`, widthMm: src.widthMm, heightMm: src.heightMm,
      titleTemplate: src.titleTemplate, fields: src.fields as never,
      showQr: src.showQr, showBarcode: src.showBarcode, logoChoice: src.logoChoice, isActive: false,
    },
  });
  await logAction({ userId: user.id, actionType: 'create', itemType: 'LabelTemplate', itemId: copy.id, itemLabel: copy.name });
  revalidatePath('/admin/labels');
  redirect(`/admin/labels?edit=${copy.id}`);
}

export async function deleteLabelTemplateAction(id: number) {
  const user = await requirePermission('settings.manage');
  await prisma.labelTemplate.delete({ where: { id } });
  await logAction({ userId: user.id, actionType: 'delete', itemType: 'LabelTemplate', itemId: id });
  revalidatePath('/admin/labels');
  redirect('/admin/labels');
}
