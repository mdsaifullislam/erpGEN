<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Asset extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'name', 'asset_tag', 'serial', 'model_id', 'status_id', 'company_id', 'supplier_id',
        'location_id', 'purchase_date', 'purchase_cost', 'order_number', 'warranty_months',
        'assigned_type', 'assigned_to', 'checkout_counter', 'last_checkout', 'last_checkin',
        'expected_checkin', 'next_audit_date', 'last_audit_date', 'requestable', 'archived', 'notes', 'image',
    ];

    protected function casts(): array
    {
        return [
            'purchase_date' => 'date',
            'expected_checkin' => 'date',
            'next_audit_date' => 'date',
            'last_audit_date' => 'date',
            'requestable' => 'boolean',
            'last_checkout' => 'datetime',
            'last_checkin' => 'datetime',
            'purchase_cost' => 'decimal:2',
            'archived' => 'boolean',
        ];
    }

    public function model(): BelongsTo
    {
        return $this->belongsTo(AssetModel::class, 'model_id');
    }

    public function status(): BelongsTo
    {
        return $this->belongsTo(StatusLabel::class, 'status_id');
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    /** Ready-to-deploy (default) location. */
    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function assignedUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function assignedLocation(): BelongsTo
    {
        return $this->belongsTo(Location::class, 'assigned_to');
    }

    public function assignedAsset(): BelongsTo
    {
        return $this->belongsTo(Asset::class, 'assigned_to');
    }

    /** The user/location/asset this asset is currently checked out to. */
    public function assignee()
    {
        return match ($this->assigned_type) {
            'user' => $this->assignedUser,
            'location' => $this->assignedLocation,
            'asset' => $this->assignedAsset,
            default => null,
        };
    }

    public function maintenances(): HasMany
    {
        return $this->hasMany(Maintenance::class);
    }

    public function components(): BelongsToMany
    {
        return $this->belongsToMany(Component::class, 'component_assets')
            ->withPivot(['id', 'assigned_qty'])
            ->withTimestamps();
    }

    public function licenseSeats(): HasMany
    {
        return $this->hasMany(LicenseSeat::class);
    }

    public function actionLogs(): HasMany
    {
        return $this->hasMany(ActionLog::class, 'item_id')->where('item_type', 'asset');
    }

    public function customFieldValues(): HasMany
    {
        return $this->hasMany(CustomFieldValue::class);
    }

    public function customFieldValue(CustomField $field): ?string
    {
        return $this->customFieldValues->firstWhere('custom_field_id', $field->id)?->value;
    }

    /** Custom fields that apply to this asset (via its model's fieldset, else all). */
    public function applicableCustomFields()
    {
        if ($this->model?->fieldset_id) {
            return CustomField::where('fieldset_id', $this->model->fieldset_id)->orderBy('name')->get();
        }

        return CustomField::orderBy('name')->get();
    }

    public function files(): HasMany
    {
        return $this->hasMany(AssetFile::class);
    }

    public function acceptances(): HasMany
    {
        return $this->hasMany(AssetAcceptance::class);
    }

    public function pendingAcceptance(): ?AssetAcceptance
    {
        return $this->acceptances()->where('status', 'pending')->latest()->first();
    }

    public function warrantyExpires(): ?\Illuminate\Support\Carbon
    {
        if (! $this->purchase_date || ! $this->warranty_months) {
            return null;
        }

        return $this->purchase_date->copy()->addMonths($this->warranty_months);
    }

    public function getAvailableForCheckoutAttribute(): bool
    {
        return $this->assigned_to === null
            && ! $this->archived
            && $this->status?->type === 'deployable';
    }

    /** Straight-line depreciated current value based on the model's depreciation schedule. */
    public function depreciatedValue(): ?float
    {
        if ($this->purchase_cost === null || ! $this->purchase_date) {
            return $this->purchase_cost !== null ? (float) $this->purchase_cost : null;
        }
        $months = $this->model?->depreciation?->months;
        if (! $months) {
            return (float) $this->purchase_cost;
        }
        $ageMonths = $this->purchase_date->diffInMonths(now());
        if ($ageMonths >= $months) {
            return 0.0;
        }

        return round((float) $this->purchase_cost * (1 - ($ageMonths / $months)), 2);
    }

    public static function nextAssetTag(): string
    {
        if (! \App\Support\Settings::bool('asset_tag_auto_increment', true)) {
            return '';
        }
        $prefix = \App\Support\Settings::get('asset_tag_prefix', '') ?? '';
        $zerofill = max(1, \App\Support\Settings::int('asset_tag_zerofill', 6));
        $last = static::withTrashed()->max('id') ?? 0;

        return $prefix.str_pad((string) ($last + 1), $zerofill, '0', STR_PAD_LEFT);
    }
}
