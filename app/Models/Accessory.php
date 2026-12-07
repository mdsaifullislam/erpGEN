<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Accessory extends Model
{
    protected $fillable = [
        'name', 'category_id', 'manufacturer_id', 'supplier_id', 'location_id', 'company_id',
        'model_number', 'order_number', 'qty', 'min_amt', 'purchase_date', 'purchase_cost', 'notes', 'image', 'requestable',
    ];

    protected function casts(): array
    {
        return ['purchase_date' => 'date', 'purchase_cost' => 'decimal:2', 'requestable' => 'boolean'];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function manufacturer(): BelongsTo
    {
        return $this->belongsTo(Manufacturer::class);
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function checkouts(): HasMany
    {
        return $this->hasMany(AccessoryCheckout::class);
    }

    public function activeCheckouts(): HasMany
    {
        return $this->hasMany(AccessoryCheckout::class)->whereNull('checked_in_at');
    }

    public function getCheckedOutCountAttribute(): int
    {
        return $this->activeCheckouts()->count();
    }

    public function getRemainingAttribute(): int
    {
        return max(0, $this->qty - $this->checked_out_count);
    }
}
