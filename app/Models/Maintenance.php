<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Maintenance extends Model
{
    protected $table = 'maintenances';

    public const TYPES = ['Maintenance', 'Repair', 'Upgrade', 'PAT Test', 'Software Support', 'Calibration', 'Inspection'];

    protected $fillable = [
        'asset_id', 'type', 'maintenance_type_id', 'title', 'supplier_id', 'start_date',
        'completion_date', 'cost', 'notes', 'user_id',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date',
            'completion_date' => 'date',
            'cost' => 'decimal:2',
        ];
    }

    public function maintenanceType(): BelongsTo
    {
        return $this->belongsTo(MaintenanceType::class);
    }

    public function asset(): BelongsTo
    {
        return $this->belongsTo(Asset::class);
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function getIsCompletedAttribute(): bool
    {
        return $this->completion_date !== null;
    }
}
