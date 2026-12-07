<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AssetModel extends Model
{
    protected $table = 'asset_models';

    protected $fillable = ['name', 'model_number', 'category_id', 'manufacturer_id', 'depreciation_id', 'fieldset_id', 'requestable', 'notes'];

    protected function casts(): array
    {
        return ['requestable' => 'boolean'];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function manufacturer(): BelongsTo
    {
        return $this->belongsTo(Manufacturer::class);
    }

    public function depreciation(): BelongsTo
    {
        return $this->belongsTo(Depreciation::class);
    }

    public function fieldset(): BelongsTo
    {
        return $this->belongsTo(Fieldset::class);
    }

    public function assets(): HasMany
    {
        return $this->hasMany(Asset::class, 'model_id');
    }

    public function displayName(): string
    {
        $parts = array_filter([$this->manufacturer?->name, $this->name]);

        return implode(' ', $parts);
    }
}
