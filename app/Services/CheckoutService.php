<?php

namespace App\Services;

use App\Models\ActionLog;
use App\Models\Asset;
use App\Models\AssetAcceptance;
use App\Models\Location;
use App\Models\StatusLabel;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

/**
 * Central asset checkout/checkin logic, shared by the web controllers,
 * predefined-kit checkout and the REST API.
 */
class CheckoutService
{
    /**
     * Check an asset out to a user, location or another asset.
     * Creates a pending acceptance when the asset's category requires it
     * and the target is a user.
     */
    public function checkout(Asset $asset, string $targetType, Model $target, ?string $expectedCheckin = null, ?string $note = null, ?int $statusId = null): Asset
    {
        $deployedStatus = $statusId
            ?? StatusLabel::where('type', 'undeployable')->where('name', 'like', '%Deployed%')->value('id')
            ?? StatusLabel::where('type', 'undeployable')->value('id')
            ?? $asset->status_id;

        $asset->update([
            'assigned_type' => $targetType,
            'assigned_to' => $target->getKey(),
            'status_id' => $deployedStatus,
            'expected_checkin' => $expectedCheckin,
            'last_checkout' => now(),
            'checkout_counter' => $asset->checkout_counter + 1,
        ]);
        $asset->update(['archived' => $asset->status?->type === 'archived']);

        ActionLog::record('checkout', 'asset', $asset, $target, $targetType, $note);

        if ($targetType === 'user' && $target instanceof User) {
            $category = $asset->model?->category;
            if ($category && $category->require_acceptance) {
                AssetAcceptance::create([
                    'asset_id' => $asset->id,
                    'assigned_to' => $target->id,
                    'created_by' => auth()->id(),
                    'status' => 'pending',
                ]);
            }
        }

        return $asset;
    }

    /** Check an asset back in, cancelling any still-pending acceptance. */
    public function checkin(Asset $asset, ?int $statusId = null, ?int $locationId = null, ?string $note = null): Asset
    {
        $previous = $asset->assignee();
        $readyStatus = $statusId
            ?? StatusLabel::where('type', 'deployable')->value('id')
            ?? $asset->status_id;

        AssetAcceptance::where('asset_id', $asset->id)->where('status', 'pending')
            ->update(['status' => 'declined', 'note' => 'Cancelled by checkin']);

        $asset->update([
            'assigned_type' => null,
            'assigned_to' => null,
            'status_id' => $readyStatus,
            'location_id' => $locationId ?? $asset->location_id,
            'expected_checkin' => null,
            'last_checkin' => now(),
        ]);
        $asset->update(['archived' => $asset->status?->type === 'archived']);

        ActionLog::record('checkin', 'asset', $asset, $previous, $previous ? strtolower(class_basename($previous)) : null, $note);

        return $asset;
    }

    public function resolveTarget(string $type, int $id): Model
    {
        return match ($type) {
            'user' => User::findOrFail($id),
            'location' => Location::findOrFail($id),
            'asset' => Asset::findOrFail($id),
        };
    }
}
