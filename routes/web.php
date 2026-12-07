<?php

use App\Http\Controllers\AcceptanceController;
use App\Http\Controllers\AccessoryController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\ApiTokenController;
use App\Http\Controllers\AssetController;
use App\Http\Controllers\CalendarController;
use App\Http\Controllers\ComponentController;
use App\Http\Controllers\ConsumableController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\GroupController;
use App\Http\Controllers\ImportController;
use App\Http\Controllers\ItemRequestController;
use App\Http\Controllers\KitController;
use App\Http\Controllers\LabelController;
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

    // ---------- Assets ----------
    Route::redirect('/hardware', '/assets');
    Route::get('/assets/export', [AssetController::class, 'export'])->name('assets.export');
    Route::get('/assets/bulk-edit', [AssetController::class, 'bulkEdit'])->name('assets.bulk-edit');
    Route::post('/assets/bulk-update', [AssetController::class, 'bulkUpdate'])->middleware('permission:assets.edit')->name('assets.bulk-update');
    Route::get('/assets/bulk-checkout', [AssetController::class, 'bulkCheckoutForm'])->name('assets.bulk-checkout.form');
    Route::post('/assets/bulk-checkout', [AssetController::class, 'bulkCheckout'])->middleware('permission:assets.checkout')->name('assets.bulk-checkout');
    Route::post('/assets/bulk-delete', [AssetController::class, 'bulkDelete'])->middleware('permission:assets.delete')->name('assets.bulk-delete');
    Route::post('/assets/{id}/restore', [AssetController::class, 'restore'])->middleware('permission:assets.delete')->name('assets.restore');
    Route::delete('/assets/{id}/force-delete', [AssetController::class, 'forceDelete'])->middleware('permission:assets.delete')->name('assets.force-delete');
Route::resource('assets', AssetController::class)
        ->middlewareFor('create', 'permission:assets.create')
        ->middlewareFor('store', 'permission:assets.create')
        ->middlewareFor('edit', 'permission:assets.edit')
        ->middlewareFor('update', 'permission:assets.edit')
        ->middlewareFor('destroy', 'permission:assets.delete');
    Route::get('/assets/{asset}/checkout', [AssetController::class, 'checkoutForm'])->name('assets.checkout.form');
    Route::post('/assets/{asset}/checkout', [AssetController::class, 'checkout'])->middleware('permission:assets.checkout')->name('assets.checkout');
    Route::get('/assets/{asset}/checkin', [AssetController::class, 'checkinForm'])->name('assets.checkin.form');
    Route::post('/assets/{asset}/checkin', [AssetController::class, 'checkin'])->middleware('permission:assets.checkout')->name('assets.checkin');
    Route::post('/assets/{asset}/clone', [AssetController::class, 'clone'])->middleware('permission:assets.create')->name('assets.clone');
    Route::post('/assets/{asset}/audit', [AssetController::class, 'audit'])->middleware('permission:assets.edit')->name('assets.audit');
    Route::get('/assets/{asset}/label', [LabelController::class, 'show'])->name('assets.label');
    Route::post('/assets/{asset}/files', [AssetController::class, 'uploadFile'])->middleware('permission:assets.edit')->name('assets.files.store');
    Route::get('/assets/{asset}/files/{file}/download', [AssetController::class, 'downloadFile'])->name('assets.files.download');
    Route::delete('/assets/{asset}/files/{file}', [AssetController::class, 'deleteFile'])->middleware('permission:assets.edit')->name('assets.files.destroy');

    // Labels (bulk print)
    Route::get('/labels/print', [LabelController::class, 'print'])->name('labels.print');

    // ---------- Licenses + seats ----------
    Route::get('/licenses/export', [LicenseController::class, 'export'])->name('licenses.export');
Route::resource('licenses', LicenseController::class)
        ->middlewareFor('create', 'permission:licenses.create')
        ->middlewareFor('store', 'permission:licenses.create')
        ->middlewareFor('edit', 'permission:licenses.edit')
        ->middlewareFor('update', 'permission:licenses.edit')
        ->middlewareFor('destroy', 'permission:licenses.delete');
    Route::post('/licenses/{license}/seats/{seat}/checkout', [LicenseController::class, 'checkoutSeat'])->middleware('permission:licenses.checkout')->name('licenses.seats.checkout');
    Route::post('/licenses/{license}/seats/{seat}/checkin', [LicenseController::class, 'checkinSeat'])->middleware('permission:licenses.checkout')->name('licenses.seats.checkin');

    // ---------- Accessories ----------
    Route::get('/accessories/export', [AccessoryController::class, 'export'])->name('accessories.export');
Route::resource('accessories', AccessoryController::class)
        ->middlewareFor('create', 'permission:accessories.create')
        ->middlewareFor('store', 'permission:accessories.create')
        ->middlewareFor('edit', 'permission:accessories.edit')
        ->middlewareFor('update', 'permission:accessories.edit')
        ->middlewareFor('destroy', 'permission:accessories.delete');
    Route::post('/accessories/{accessory}/checkout', [AccessoryController::class, 'checkout'])->middleware('permission:accessories.checkout')->name('accessories.checkout');
    Route::post('/accessories/{accessory}/checkin/{checkout}', [AccessoryController::class, 'checkin'])->middleware('permission:accessories.checkout')->name('accessories.checkin');

    // ---------- Components ----------
    Route::get('/components/export', [ComponentController::class, 'export'])->name('components.export');
Route::resource('components', ComponentController::class)
        ->middlewareFor('create', 'permission:components.create')
        ->middlewareFor('store', 'permission:components.create')
        ->middlewareFor('edit', 'permission:components.edit')
        ->middlewareFor('update', 'permission:components.edit')
        ->middlewareFor('destroy', 'permission:components.delete');
    Route::post('/components/{component}/assign', [ComponentController::class, 'assign'])->middleware('permission:components.edit')->name('components.assign');
    Route::delete('/components/{component}/unassign/{asset}', [ComponentController::class, 'unassign'])->middleware('permission:components.edit')->name('components.unassign');

    // ---------- Consumables ----------
    Route::get('/consumables/export', [ConsumableController::class, 'export'])->name('consumables.export');
Route::resource('consumables', ConsumableController::class)
        ->middlewareFor('create', 'permission:consumables.create')
        ->middlewareFor('store', 'permission:consumables.create')
        ->middlewareFor('edit', 'permission:consumables.edit')
        ->middlewareFor('update', 'permission:consumables.edit')
        ->middlewareFor('destroy', 'permission:consumables.delete');
    Route::post('/consumables/{consumable}/checkout', [ConsumableController::class, 'checkout'])->middleware('permission:consumables.checkout')->name('consumables.checkout');

    // ---------- Predefined kits ----------
Route::resource('kits', KitController::class)
        ->middlewareFor('create', 'permission:kits.create')
        ->middlewareFor('store', 'permission:kits.create')
        ->middlewareFor('edit', 'permission:kits.edit')
        ->middlewareFor('update', 'permission:kits.edit')
        ->middlewareFor('destroy', 'permission:kits.delete');
    Route::post('/kits/{kit}/checkout', [KitController::class, 'checkout'])->middleware('permission:kits.checkout')->name('kits.checkout');

    // ---------- Maintenances ----------
    Route::resource('maintenances', MaintenanceController::class)->except(['show']);

    // ---------- People ----------
    Route::get('/people/export', [PeopleController::class, 'export'])->name('people.export');
    Route::post('/people/{id}/restore', [PeopleController::class, 'restore'])->middleware('permission:people.delete')->name('people.restore');
    Route::delete('/people/{id}/force-delete', [PeopleController::class, 'forceDelete'])->middleware('permission:people.delete')->name('people.force-delete');
Route::resource('people', PeopleController::class)->parameters(['people' => 'person'])
        ->middlewareFor('index', 'permission:people.view')
        ->middlewareFor('show', 'permission:people.view')
        ->middlewareFor('create', 'permission:people.create')
        ->middlewareFor('store', 'permission:people.create')
        ->middlewareFor('edit', 'permission:people.edit')
        ->middlewareFor('update', 'permission:people.edit')
        ->middlewareFor('destroy', 'permission:people.delete');

    // ---------- Account: acceptances, requests, API tokens ----------
    Route::get('/account/accept', [AcceptanceController::class, 'index'])->name('account.accept');
    Route::post('/account/accept/{acceptance}/accept', [AcceptanceController::class, 'accept'])->name('account.accept.store');
    Route::post('/account/accept/{acceptance}/decline', [AcceptanceController::class, 'decline'])->name('account.accept.decline');
    Route::get('/account/requestable', [ItemRequestController::class, 'requestable'])->name('account.requestable');
    Route::post('/account/requests', [ItemRequestController::class, 'store'])->name('account.requests.store');
    Route::get('/account/requests/mine', [ItemRequestController::class, 'mine'])->name('account.requests.mine');
    Route::get('/account/api-tokens', [ApiTokenController::class, 'index'])->name('account.api-tokens');
    Route::post('/account/api-tokens', [ApiTokenController::class, 'store'])->name('account.api-tokens.store');
    Route::delete('/account/api-tokens/{id}', [ApiTokenController::class, 'destroy'])->name('account.api-tokens.destroy');

    // Admin request management
    Route::get('/admin/requests', [ItemRequestController::class, 'adminIndex'])->middleware('permission:admin')->name('admin.requests');
    Route::post('/admin/requests/{itemRequest}/fulfill', [ItemRequestController::class, 'fulfill'])->middleware('permission:admin')->name('admin.requests.fulfill');
    Route::post('/admin/requests/{itemRequest}/cancel', [ItemRequestController::class, 'cancel'])->middleware('permission:admin')->name('admin.requests.cancel');

    // ---------- Calendar & import ----------
    Route::get('/calendar', [CalendarController::class, 'index'])->name('calendar');
    Route::get('/import', [ImportController::class, 'index'])->middleware('permission:admin')->name('import.index');
    Route::post('/import/assets', [ImportController::class, 'importAssets'])->middleware('permission:admin')->name('import.assets');
    Route::post('/import/users', [ImportController::class, 'importUsers'])->middleware('permission:admin')->name('import.users');
    Route::get('/import/sample/{type}', [ImportController::class, 'sample'])->middleware('permission:admin')->name('import.sample');

    // ---------- Admin settings hub ----------
    Route::get('/admin', [AdminController::class, 'index'])->middleware('permission:admin')->name('admin.index');
    Route::get('/admin/backup', [AdminController::class, 'backup'])->middleware('permission:admin')->name('admin.backup');
    Route::get('/admin/settings/{section}', [AdminController::class, 'section'])->middleware('permission:admin')->name('admin.section');
    Route::post('/admin/settings/{section}', [AdminController::class, 'updateSection'])->middleware('permission:admin')->name('admin.section.update');
    Route::resource('groups', GroupController::class)->except(['show'])->middleware('permission:admin');

    // ---------- Settings (generic CRUD) ----------
    Route::middleware('permission:admin')->group(function () {
        Route::get('/settings/{entity}', [SettingsController::class, 'index'])->name('settings.index');
        Route::get('/settings/{entity}/create', [SettingsController::class, 'create'])->name('settings.create');
        Route::post('/settings/{entity}', [SettingsController::class, 'store'])->name('settings.store');
        Route::get('/settings/{entity}/{id}/edit', [SettingsController::class, 'edit'])->name('settings.edit');
        Route::put('/settings/{entity}/{id}', [SettingsController::class, 'update'])->name('settings.update');
        Route::delete('/settings/{entity}/{id}', [SettingsController::class, 'destroy'])->name('settings.destroy');
    });

    // ---------- Reports ----------
    Route::get('/reports/activity', [ReportController::class, 'activity'])->name('reports.activity');
    Route::get('/reports/audit-log', [ReportController::class, 'auditLog'])->name('reports.audit-log');
    Route::get('/reports/depreciation', [ReportController::class, 'depreciation'])->name('reports.depreciation');
    Route::get('/reports/licenses', [ReportController::class, 'licenses'])->name('reports.licenses');
    Route::get('/reports/custom-assets', [ReportController::class, 'customAssets'])->name('reports.custom-assets');
    Route::get('/reports/accessories', [ReportController::class, 'accessoriesReport'])->name('reports.accessories');
    Route::get('/reports/maintenances', [ReportController::class, 'maintenancesReport'])->name('reports.maintenances');

    // ---------- Profile ----------
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
