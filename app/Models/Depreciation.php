<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Depreciation extends Model
{
    protected $fillable = ['name', 'months'];

    public function models(): HasMany
    {
        return $this->hasMany(AssetModel::class);
    }
}
