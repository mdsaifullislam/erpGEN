<?php

use App\Http\Controllers\AccessoryController;
use App\Http\Controllers\AssetController;
use App\Http\Controllers\ComponentController;
use App\Http\Controllers\ConsumableController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\LicenseController;
use App\Http\Controllers\MaintenanceController;
use App\Http\Controllers\PeopleController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\SettingsController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/dashboard');

Route::middleware(['auth'])->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

    // Top-bar asset tag lookup
    Route::get('/lookup', [AssetController::class, 'lookup'])->name('assets.lookup');

    // Assets (Snipe-IT style alias: /hardware -> /assets)
    Route::redirect('/hardware', '/assets');
    Route::resource('assets', AssetController::class);
    Route::get('/assets/{asset}/checkout', [AssetController::class, 'checkoutForm'])->name('assets.checkout.form');
    Route::post('/assets/{asset}/checkout', [AssetController::class, 'checkout'])->name('assets.checkout');
    Route::get('/assets/{asset}/checkin', [AssetController::class, 'checkinForm'])->name('assets.checkin.form');
    Route::post('/assets/{asset}/checkin', [AssetController::class, 'checkin'])->name('assets.checkin');

    // Licenses + seats
    Route::resource('licenses', LicenseController::class);
    Route::post('/licenses/{license}/seats/{seat}/checkout', [LicenseController::class, 'checkoutSeat'])->name('licenses.seats.checkout');
    Route::post('/licenses/{license}/seats/{seat}/checkin', [LicenseController::class, 'checkinSeat'])->name('licenses.seats.checkin');

    // Accessories
    Route::resource('accessories', AccessoryController::class);
    Route::post('/accessories/{accessory}/checkout', [AccessoryController::class, 'checkout'])->name('accessories.checkout');
    Route::post('/accessories/{accessory}/checkin/{checkout}', [AccessoryController::class, 'checkin'])->name('accessories.checkin');

    // Components
    Route::resource('components', ComponentController::class);
    Route::post('/components/{component}/assign', [ComponentController::class, 'assign'])->name('components.assign');
    Route::delete('/components/{component}/unassign/{asset}', [ComponentController::class, 'unassign'])->name('components.unassign');

    // Consumables
    Route::resource('consumables', ConsumableController::class);
    Route::post('/consumables/{consumable}/checkout', [ConsumableController::class, 'checkout'])->name('consumables.checkout');

    // Maintenances
    Route::resource('maintenances', MaintenanceController::class)->except(['show']);

    // People
    Route::resource('people', PeopleController::class)->parameters(['people' => 'person']);

    // Settings (generic CRUD)
    Route::get('/settings/{entity}', [SettingsController::class, 'index'])->name('settings.index');
    Route::get('/settings/{entity}/create', [SettingsController::class, 'create'])->name('settings.create');
    Route::post('/settings/{entity}', [SettingsController::class, 'store'])->name('settings.store');
    Route::get('/settings/{entity}/{id}/edit', [SettingsController::class, 'edit'])->name('settings.edit');
    Route::put('/settings/{entity}/{id}', [SettingsController::class, 'update'])->name('settings.update');
    Route::delete('/settings/{entity}/{id}', [SettingsController::class, 'destroy'])->name('settings.destroy');

    // Reports
    Route::get('/reports/activity', [ReportController::class, 'activity'])->name('reports.activity');
    Route::get('/reports/depreciation', [ReportController::class, 'depreciation'])->name('reports.depreciation');
    Route::get('/reports/licenses', [ReportController::class, 'licenses'])->name('reports.licenses');

    // Profile
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
