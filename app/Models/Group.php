<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Group extends Model
{
    public const PERMISSIONS = [
        'assets.view', 'assets.create', 'assets.edit', 'assets.delete', 'assets.checkout',
        'licenses.view', 'licenses.create', 'licenses.edit', 'licenses.delete', 'licenses.checkout',
        'accessories.view', 'accessories.create', 'accessories.edit', 'accessories.delete', 'accessories.checkout',
        'components.view', 'components.create', 'components.edit', 'components.delete',
        'consumables.view', 'consumables.create', 'consumables.edit', 'consumables.delete', 'consumables.checkout',
        'people.view', 'people.create', 'people.edit', 'people.delete',
        'kits.view', 'kits.create', 'kits.edit', 'kits.delete', 'kits.checkout',
        'admin',
    ];

    protected $fillable = ['name', 'permissions'];

    protected function casts(): array
    {
        return ['permissions' => 'array'];
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class);
    }

    public function hasPermission(string $permission): bool
    {
        $perms = $this->permissions ?? [];

        return in_array('*', $perms, true) || in_array($permission, $perms, true);
    }
}
