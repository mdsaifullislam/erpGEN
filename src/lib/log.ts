import { prisma } from './prisma';

export async function logAction(opts: {
  userId?: number | null;
  actionType: string;
  itemType: string;
  itemId?: number | null;
  itemLabel?: string | null;
  targetType?: string | null;
  targetId?: number | null;
  targetLabel?: string | null;
  note?: string | null;
}) {
  try {
    await prisma.actionLog.create({
      data: {
        userId: opts.userId ?? null,
        actionType: opts.actionType,
        itemType: opts.itemType,
        itemId: opts.itemId ?? null,
        itemLabel: opts.itemLabel ?? null,
        targetType: opts.targetType ?? null,
        targetId: opts.targetId ?? null,
        targetLabel: opts.targetLabel ?? null,
        note: opts.note ?? null,
      },
    });
  } catch {
    // never let logging break a mutation
  }
}
