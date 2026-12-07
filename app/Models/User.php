<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    protected $fillable = [
        'name', 'email', 'username', 'password', 'job_title', 'phone', 'employee_num',
        'role_id', 'department_id', 'location_id', 'company_id', 'manager_id', 'activated',
    ];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'activated' => 'boolean',
        ];
    }

    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class);
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function manager(): BelongsTo
    {
        return $this->belongsTo(User::class, 'manager_id');
    }

    public function checkedOutAssets(): HasMany
    {
        return $this->hasMany(Asset::class, 'assigned_to')->where('assigned_type', 'user');
    }

    public function licenseSeats(): HasMany
    {
        return $this->hasMany(LicenseSeat::class, 'assigned_to');
    }

    public function accessoryCheckouts(): HasMany
    {
        return $this->hasMany(AccessoryCheckout::class, 'assigned_to')->whereNull('checked_in_at');
    }

    public function consumableAssignments(): HasMany
    {
        return $this->hasMany(ConsumableAssignment::class, 'assigned_to');
    }

    public function actionLogs(): HasMany
    {
        return $this->hasMany(ActionLog::class);
    }

    public function isSuperAdmin(): bool
    {
        return $this->role?->slug === 'super-admin';
    }

    public function isAdmin(): bool
    {
        return $this->isSuperAdmin() || $this->role?->slug === 'admin';
    }

    public function hasRole(string|array $roles): bool
    {
        if ($this->isSuperAdmin()) {
            return true;
        }

        return in_array($this->role?->slug, (array) $roles, true);
    }
}
