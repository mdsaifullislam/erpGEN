<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Manufacturer extends Model
{
    protected $fillable = ['name', 'url', 'support_url', 'support_email', 'support_phone'];

    public function models(): HasMany
    {
        return $this->hasMany(AssetModel::class);
    }

    public function licenses(): HasMany
    {
        return $this->hasMany(License::class);
    }

    public function accessories(): HasMany
    {
        return $this->hasMany(Accessory::class);
    }

    public function consumables(): HasMany
    {
        return $this->hasMany(Consumable::class);
    }
}
