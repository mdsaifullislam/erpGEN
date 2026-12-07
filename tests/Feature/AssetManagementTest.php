<?php

namespace Tests\Feature;

use App\Models\Accessory;
use App\Models\Asset;
use App\Models\License;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AssetManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function admin(): User
    {
        return User::where('email', 'admin@erpgen.local')->firstOrFail();
    }

    public function test_guests_are_redirected_to_login(): void
    {
        $this->get('/dashboard')->assertRedirect('/login');
    }

    public function test_dashboard_loads_with_seeded_counts(): void
    {
        $this->actingAs($this->admin())
            ->get('/dashboard')
            ->assertOk()
            ->assertSee('Total Assets')
            ->assertSee('Recent Activity');
        $this->assertSame(25, Asset::count());
        $this->assertSame(4, License::count());
    }

    public function test_asset_crud_and_checkout_checkin_flow(): void
    {
        $admin = $this->admin();
        $jane = User::where('email', 'jane@erpgen.local')->firstOrFail();

        // Create
        $response = $this->actingAs($admin)->post('/assets', [
            'name' => 'Test Laptop',
            'asset_tag' => '999999',
            'serial' => 'TEST-SN-1',
        ]);
        $asset = Asset::where('asset_tag', '999999')->firstOrFail();
        $response->assertRedirect(route('assets.show', $asset));

        // Give it a deployable status, then checkout to Jane
        $asset->update(['status_id' => \App\Models\StatusLabel::where('type', 'deployable')->value('id')]);
        $this->actingAs($admin)->post(route('assets.checkout', $asset), [
            'checkout_to_type' => 'user',
            'assigned_to' => $jane->id,
        ])->assertRedirect(route('assets.show', $asset));

        $asset->refresh();
        $this->assertSame('user', $asset->assigned_type);
        $this->assertSame($jane->id, $asset->assigned_to);
        $this->assertSame(1, $asset->checkout_counter);
        $this->assertDatabaseHas('action_logs', ['action_type' => 'checkout', 'item_type' => 'asset', 'item_id' => $asset->id]);

        // Checkin clears the assignment
        $this->actingAs($admin)->post(route('assets.checkin', $asset), [])
            ->assertRedirect(route('assets.show', $asset));
        $asset->refresh();
        $this->assertNull($asset->assigned_to);
        $this->assertNotNull($asset->last_checkin);

        // Delete (soft delete — Snipe-IT style, restorable)
        $this->actingAs($admin)->delete(route('assets.destroy', $asset))->assertRedirect(route('assets.index'));
        $this->assertSoftDeleted('assets', ['id' => $asset->id]);
        $this->assertSame(25, Asset::count());
    }

    public function test_asset_tag_lookup(): void
    {
        $asset = Asset::firstOrFail();
        $this->actingAs($this->admin())
            ->get(route('assets.lookup', ['tag' => $asset->asset_tag]))
            ->assertRedirect(route('assets.show', $asset));
    }

    public function test_license_seat_checkout_and_checkin(): void
    {
        $admin = $this->admin();
        $license = License::where('name', 'Windows Server 2022')->firstOrFail();
        $seat = $license->licenseSeats()->whereNull('assigned_to')->whereNull('asset_id')->firstOrFail();
        $john = User::where('email', 'john@erpgen.local')->firstOrFail();

        $this->actingAs($admin)->post(route('licenses.seats.checkout', [$license, $seat]), [
            'target_type' => 'user', 'target_id' => $john->id,
        ])->assertRedirect();
        $this->assertSame($john->id, $seat->fresh()->assigned_to);

        $this->actingAs($admin)->post(route('licenses.seats.checkin', [$license, $seat]))->assertRedirect();
        $this->assertNull($seat->fresh()->assigned_to);
    }

    public function test_accessory_and_consumable_checkout(): void
    {
        $admin = $this->admin();
        $jane = User::where('email', 'jane@erpgen.local')->firstOrFail();

        $accessory = Accessory::where('name', 'Mechanical Keyboard')->firstOrFail();
        $this->actingAs($admin)->post(route('accessories.checkout', $accessory), ['assigned_to' => $jane->id])->assertRedirect();
        $this->assertSame(1, $accessory->activeCheckouts()->count());
        $this->assertSame($accessory->qty - 1, $accessory->remaining);

        $consumable = \App\Models\Consumable::where('name', 'A4 Printer Paper (Ream)')->firstOrFail();
        $before = $consumable->qty;
        $this->actingAs($admin)->post(route('consumables.checkout', $consumable), ['assigned_to' => $jane->id])->assertRedirect();
        $this->assertSame($before - 1, $consumable->fresh()->qty);
    }

    public function test_component_assignment_respects_stock(): void
    {
        $admin = $this->admin();
        $component = \App\Models\Component::where('name', '1TB SATA Hard Drive')->firstOrFail();
        $asset = Asset::firstOrFail();

        $this->actingAs($admin)->post(route('components.assign', $component), [
            'asset_id' => $asset->id, 'assigned_qty' => 2,
        ])->assertRedirect();
        $this->assertSame(2, $component->assigned_qty);

        // Over-assigning is rejected
        $this->actingAs($admin)->post(route('components.assign', $component), [
            'asset_id' => $asset->id, 'assigned_qty' => 99,
        ])->assertSessionHas('error');
    }

    public function test_settings_crud_and_reports_pages_load(): void
    {
        $admin = $this->admin();
        $this->actingAs($admin)->post(route('settings.store', 'companies'), ['name' => 'New Co'])->assertRedirect();
        $this->assertDatabaseHas('companies', ['name' => 'New Co']);

        foreach (['status-labels', 'asset-models', 'categories', 'manufacturers', 'suppliers', 'departments', 'locations', 'companies', 'depreciations'] as $entity) {
            $this->actingAs($admin)->get(route('settings.index', $entity))->assertOk();
        }
        $this->actingAs($admin)->get(route('reports.activity'))->assertOk();
        $this->actingAs($admin)->get(route('reports.depreciation'))->assertOk()->assertSee('Depreciation Report');
        $this->actingAs($admin)->get(route('reports.licenses'))->assertOk();
        $this->actingAs($admin)->get(route('people.index'))->assertOk()->assertSee('Jane Rahman');
        $this->actingAs($admin)->get(route('maintenances.index'))->assertOk();
    }

    public function test_all_main_pages_load(): void
    {
        $admin = $this->admin();
        foreach (['/assets', '/licenses', '/accessories', '/components', '/consumables'] as $url) {
            $this->actingAs($admin)->get($url)->assertOk();
        }
        $this->actingAs($admin)->get(route('assets.show', Asset::firstOrFail()))->assertOk();
        $this->actingAs($admin)->get(route('licenses.show', License::firstOrFail()))->assertOk();
    }
}
