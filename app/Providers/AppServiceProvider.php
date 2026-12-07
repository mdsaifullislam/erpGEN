<?php

namespace App\Providers;

use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Super Admin bypass: grant access to all Gate abilities
        Gate::before(function ($user, $ability) {
            if (method_exists($user, 'isSuperAdmin') && $user->isSuperAdmin()) {
                return true;
            }
        });

        Gate::define('manage-assets', fn ($user) => $user->isAdmin() || $user->hasPermission('assets.edit'));
        Gate::define('manage-settings', fn ($user) => $user->isAdmin() || $user->hasPermission('admin'));
        Gate::define('manage-people', fn ($user) => $user->isAdmin() || $user->hasPermission('people.edit'));
    }
}
