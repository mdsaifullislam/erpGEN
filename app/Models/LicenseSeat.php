<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LicenseSeat extends Model
{
    protected $fillable = ['license_id', 'asset_id', 'assigned_to', 'notes'];

    public function license(): BelongsTo
    {
        return $this->belongsTo(License::class);
    }

    public function asset(): BelongsTo
    {
        return $this->belongsTo(Asset::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function getIsCheckedOutAttribute(): bool
    {
        return $this->assigned_to !== null || $this->asset_id !== null;
    }
}
