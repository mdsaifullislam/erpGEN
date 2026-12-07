<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Supplier extends Model
{
    protected $fillable = ['name', 'contact_name', 'email', 'phone', 'address', 'city', 'country', 'notes'];

    public function assets(): HasMany
    {
        return $this->hasMany(Asset::class);
    }

    public function licenses(): HasMany
    {
        return $this->hasMany(License::class);
    }

    public function maintenances(): HasMany
    {
        return $this->hasMany(Maintenance::class);
    }
}
