<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class StatusLabel extends Model
{
    protected $fillable = ['name', 'type', 'color', 'notes'];

    public const TYPES = ['deployable', 'pending', 'archived', 'undeployable'];

    public function assets(): HasMany
    {
        return $this->hasMany(Asset::class, 'status_id');
    }

    public function getDeployableAttribute(): bool
    {
        return $this->type === 'deployable';
    }
}
