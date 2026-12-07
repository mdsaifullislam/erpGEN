<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Fieldset extends Model
{
    protected $fillable = ['name', 'notes'];

    public function customFields(): HasMany
    {
        return $this->hasMany(CustomField::class)->orderBy('name');
    }

    public function models(): HasMany
    {
        return $this->hasMany(AssetModel::class);
    }
}
