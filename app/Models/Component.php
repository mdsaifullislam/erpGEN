<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Component extends Model
{
    protected $table = 'components';

    protected $fillable = [
        'name', 'serial', 'category_id', 'location_id', 'company_id',
        'qty', 'min_amt', 'purchase_cost', 'purchase_date', 'order_number', 'notes',
    ];

    protected function casts(): array
    {
        return ['purchase_date' => 'date', 'purchase_cost' => 'decimal:2'];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function assets(): BelongsToMany
    {
        return $this->belongsToMany(Asset::class, 'component_assets')
            ->withPivot(['id', 'assigned_qty'])
            ->withTimestamps();
    }

    public function getAssignedQtyAttribute(): int
    {
        return (int) $this->assets()->sum('component_assets.assigned_qty');
    }

    public function getRemainingAttribute(): int
    {
        return max(0, $this->qty - $this->assigned_qty);
    }
}
