<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends Model
{
    protected $fillable = ['name', 'type', 'require_acceptance', 'eula_text'];

    protected function casts(): array
    {
        return ['require_acceptance' => 'boolean'];
    }

    public const TYPES = ['asset', 'license', 'accessory', 'component', 'consumable'];

    public function models(): HasMany
    {
        return $this->hasMany(AssetModel::class);
    }

    public function assetsCount(): int
    {
        return Asset::whereHas('model', fn ($q) => $q->where('category_id', $this->id))->count();
    }
}
