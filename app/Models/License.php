<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class License extends Model
{
    protected $fillable = [
        'name', 'product_key', 'seats', 'manufacturer_id', 'supplier_id', 'category_id',
        'company_id', 'purchase_date', 'purchase_cost', 'expiration_date', 'termination_date',
        'licensed_to_name', 'licensed_to_email', 'reassignable', 'maintained', 'notes',
    ];

    protected function casts(): array
    {
        return [
            'purchase_date' => 'date',
            'expiration_date' => 'date',
            'termination_date' => 'date',
            'purchase_cost' => 'decimal:2',
            'reassignable' => 'boolean',
            'maintained' => 'boolean',
        ];
    }

    public function manufacturer(): BelongsTo
    {
        return $this->belongsTo(Manufacturer::class);
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function licenseSeats(): HasMany
    {
        return $this->hasMany(LicenseSeat::class);
    }

    public function getUsedSeatsAttribute(): int
    {
        return $this->licenseSeats->filter(fn ($s) => $s->assigned_to !== null || $s->asset_id !== null)->count();
    }

    public function getAvailableSeatsAttribute(): int
    {
        return max(0, $this->seats - $this->used_seats);
    }

    /** Keep license_seats rows in sync with the total seat count. */
    public function syncSeats(): void
    {
        $current = $this->licenseSeats()->count();
        if ($current < $this->seats) {
            for ($i = $current; $i < $this->seats; $i++) {
                $this->licenseSeats()->create([]);
            }
        } elseif ($current > $this->seats) {
            $this->licenseSeats()->whereNull('assigned_to')->whereNull('asset_id')
                ->orderByDesc('id')->take($current - $this->seats)->delete();
        }
    }
}
