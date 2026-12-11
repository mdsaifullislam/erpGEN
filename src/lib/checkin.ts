import { prisma } from './prisma';

/** The assignment state a checkin caller read, pinned in the claim below. */
export interface AssetCheckinSnapshot {
  id: number;
  assignedToId: number | null;
  assignedLocationId: number | null;
  assignedAssetId: number | null;
  lastCheckoutAt: Date | null;
  statusId: number;
}

/**
 * Conditional asset checkin claim, shared by single / bulk / quick / scan /
 * API checkin. Previously every path deleted pending acceptances and then
 * unconditionally updated the asset by id, so a checkin that raced a
 * checkin + re-checkout unassigned the *new* holder, flipped the status to
 * Ready, and stranded the new holder's pending acceptance (accept and
 * decline both then throw). Checkin of an asset that was not out at all
 * (double-submit, stale page, API call) likewise flipped archived/pending
 * or deleted assets to a Ready/deployable status.
 *
 * The claim pins the exact assignment the caller read (plus lastCheckoutAt,
 * so even a re-checkout to the same holder in between is a different
 * checkout and does not match) and requires deletedAt to still be null.
 * Exactly one concurrent writer can match: a changed assignment yields
 * count 0 and nothing is written. Pending acceptances are deleted in the
 * same transaction, after the claim, so they are only removed when this
 * checkin actually happened — and the asset row lock held by the claim
 * until commit means a concurrent checkout cannot create a fresh
 * acceptance that this delete would then remove.
 *
 * Returns true only when this call performed the checkin; callers must
 * only log/notify (or report success) in that case.
 */
export async function claimAssetCheckin(
  asset: AssetCheckinSnapshot,
  readyStatusId: number | null,
): Promise<boolean> {
  // Not checked out: never flip status / stamp lastCheckinAt. (The pinned
  // predicate alone would match an unassigned asset, so guard explicitly.)
  if (!asset.assignedToId && !asset.assignedLocationId && !asset.assignedAssetId) {
    return false;
  }
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.asset.updateMany({
      where: {
        id: asset.id,
        deletedAt: null,
        assignedToId: asset.assignedToId,
        assignedLocationId: asset.assignedLocationId,
        assignedAssetId: asset.assignedAssetId,
        lastCheckoutAt: asset.lastCheckoutAt,
      },
      data: {
        assignedToId: null,
        assignedLocationId: null,
        assignedAssetId: null,
        checkoutToType: null,
        expectedCheckin: null,
        lastCheckinAt: new Date(),
        statusId: readyStatusId ?? asset.statusId,
      },
    });
    if (claimed.count !== 1) return false;
    await tx.checkoutAcceptance.deleteMany({
      where: { assetId: asset.id, acceptedAt: null, declinedAt: null },
    });
    return true;
  });
}
