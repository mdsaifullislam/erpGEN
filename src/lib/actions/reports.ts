'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '../prisma';
import { requirePermission } from '../auth';

function str(v: FormDataEntryValue | null): string | null {
  const s = String(v ?? '').trim();
  return s === '' ? null : s;
}

/** Save the current custom-report configuration as a named template for this user. */
export async function saveReportTemplateAction(formData: FormData) {
  const user = await requirePermission('reports.view');
  const name = str(formData.get('templateName'));
  const type = str(formData.get('type')) ?? 'assets';
  if (!name) redirect(`/reports/custom?type=${type}`);
  const columns = formData.getAll('cols').map(String).filter(Boolean);
  const filters: Record<string, string> = {};
  for (const key of ['status', 'category', 'location']) {
    const v = str(formData.get(key));
    if (v) filters[key] = v;
  }
  await prisma.reportTemplate.create({ data: { name, kind: type, config: { columns, filters }, userId: user.id } });
  revalidatePath('/reports/custom');
  redirect(`/reports/custom?type=${type}`);
}

export async function deleteReportTemplateAction(id: number) {
  const user = await requirePermission('reports.view');
  await prisma.reportTemplate.deleteMany({ where: { id, userId: user.id } });
  revalidatePath('/reports/custom');
}
