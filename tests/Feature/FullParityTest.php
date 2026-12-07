<?php

namespace Tests\Feature;

use App\Models\Accessory;
use App\Models\Asset;
use App\Models\AssetAcceptance;
use App\Models\CustomField;
use App\Models\ItemRequest;
use App\Models\Kit;
use App\Models\License;
use App\Models\Location;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class FullParityTest extends TestCase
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

    private function user(string $email): User
    {
        return User::where('email', $email)->firstOrFail();
    }

    public function test_kit_checkout_deploys_assets_seats_and_accessories(): void
    {
        $admin = $this->admin();
        $sara = $this->user('sara@erpgen.local');
        $kit = Kit::where('name', 'New Employee Starter Kit')->firstOrFail();

        // Ensure a deployable MacBook Air exists for the kit's model line.
        $model = \App\Models\AssetModel::where('name', 'MacBook Air 13"')->firstOrFail();
        $spare = Asset::create([
            'name' => 'Spare MacBook Air', 'asset_tag' => '900001', 'model_id' => $model->id,
            'status_id' => \App\Models\StatusLabel::where('type', 'deployable')->value('id'),
        ]);

        $this->actingAs($admin)->post(route('kits.checkout', $kit), ['assigned_to' => $sara->id])
            ->assertRedirect(route('kits.show', $kit));

        $spare->refresh();
        $this->assertSame($sara->id, $spare->assigned_to);
        $license = License::where('name', 'Microsoft Office 365')->firstOrFail();
        $this->assertTrue($license->licenseSeats()->where('assigned_to', $sara->id)->exists());
        $mouse = Accessory::where('name', 'Wireless Mouse')->firstOrFail();
        $this->assertTrue($mouse->activeCheckouts()->where('assigned_to', $sara->id)->exists());
        $this->assertDatabaseHas('action_logs', ['action_type' => 'checkout', 'item_type' => 'kit', 'item_id' => $kit->id]);
    }

    public function test_acceptance_flow_accept_and_decline(): void
    {
        $admin = $this->admin();
        $john = $this->user('john@erpgen.local');

        // MacBook Pro is in the Laptops category, which requires acceptance.
        $asset = Asset::where('name', 'Spare MacBook Pro')->firstOrFail();
        $this->actingAs($admin)->post(route('assets.checkout', $asset), [
            'checkout_to_type' => 'user', 'assigned_to' => $john->id,
        ])->assertRedirect();

        $acceptance = AssetAcceptance::where('asset_id', $asset->id)->where('status', 'pending')->first();
        $this->assertNotNull($acceptance, 'Checkout to a user in an acceptance category should create a pending acceptance');

        // John sees it on Unaccepted Items and accepts with a typed signature.
        $this->actingAs($john)->get(route('account.accept'))->assertOk()->assertSee($asset->asset_tag);
        $this->actingAs($john)->post(route('account.accept.store', $acceptance), ['signature' => 'John Karim'])->assertRedirect();
        $acceptance->refresh();
        $this->assertSame('accepted', $acceptance->status);
        $this->assertSame('John Karim', $acceptance->signature);

        // Declining a second laptop checks it back in.
        $asset2 = Asset::where('name', 'Latitude — Store')->firstOrFail();
        $this->actingAs($admin)->post(route('assets.checkout', $asset2), [
            'checkout_to_type' => 'user', 'assigned_to' => $john->id,
        ])->assertRedirect();
        $acceptance2 = AssetAcceptance::where('asset_id', $asset2->id)->where('status', 'pending')->firstOrFail();
        $this->actingAs($john)->post(route('account.accept.decline', $acceptance2), ['note' => 'Do not need it'])->assertRedirect();
        $this->assertSame('declined', $acceptance2->fresh()->status);
        $this->assertNull($asset2->fresh()->assigned_to);
    }

    public function test_request_create_fulfill_and_cancel(): void
    {
        $admin = $this->admin();
        $john = $this->user('john@erpgen.local');
        $model = \App\Models\AssetModel::where('name', 'MacBook Air 13"')->firstOrFail();
        $this->assertTrue($model->requestable);

        $this->actingAs($john)->get(route('account.requestable'))->assertOk()->assertSee('MacBook Air 13"');
        $this->actingAs($john)->post(route('account.requests.store'), [
            'item_type' => 'model', 'item_id' => $model->id, 'qty' => 1, 'note' => 'For field work',
        ])->assertRedirect(route('account.requests.mine'));

        $request = ItemRequest::where('user_id', $john->id)->firstOrFail();
        $this->assertSame('pending', $request->status);

        $this->actingAs($admin)->get(route('admin.requests'))->assertOk()->assertSee('MacBook Air 13"');
        $this->actingAs($admin)->post(route('admin.requests.fulfill', $request))->assertRedirect();
        $this->assertSame('fulfilled', $request->fresh()->status);

        $this->actingAs($john)->post(route('account.requests.store'), [
            'item_type' => 'model', 'item_id' => $model->id,
        ]);
        $request2 = ItemRequest::where('user_id', $john->id)->where('status', 'pending')->firstOrFail();
        $this->actingAs($admin)->post(route('admin.requests.cancel', $request2))->assertRedirect();
        $this->assertSame('cancelled', $request2->fresh()->status);
    }

    public function test_bulk_edit_and_bulk_checkout(): void
    {
        $admin = $this->admin();
        $jane = $this->user('jane@erpgen.local');
        $ctg = Location::where('name', 'Chattogram Branch')->firstOrFail();
        $assets = Asset::whereNull('assigned_to')->take(2)->get();
        $ids = $assets->pluck('id')->all();

        $this->actingAs($admin)->post(route('assets.bulk-update'), [
            'asset_ids' => $ids, 'location_id' => $ctg->id,
        ])->assertRedirect(route('assets.index'));
        foreach ($ids as $id) {
            $this->assertSame($ctg->id, Asset::find($id)->location_id);
        }

        // Bulk checkout only takes deployable ones; make both deployable first.
        $rtd = \App\Models\StatusLabel::where('type', 'deployable')->value('id');
        Asset::whereIn('id', $ids)->update(['status_id' => $rtd]);
        $this->actingAs($admin)->post(route('assets.bulk-checkout'), [
            'asset_ids' => $ids, 'assigned_to' => $jane->id,
        ])->assertRedirect(route('assets.index'));
        foreach ($ids as $id) {
            $this->assertSame($jane->id, Asset::find($id)->assigned_to);
        }
    }

    public function test_csv_import_assets_creates_rows_and_related_records(): void
    {
        $admin = $this->admin();
        $csv = "asset_tag,name,serial,model,status,category,manufacturer,location,purchase_cost,purchase_date\n"
            ."700001,Imported Laptop,IMP-1,Imported Ultrabook X1,Ready to Deploy,Laptops,ImportCorp,IT Store Room,1500,2025-02-01\n"
            ."700002,Imported Phone,IMP-2,Imported Ultrabook X1,Ready to Deploy,Phones,ImportCorp,IT Store Room,300,2025-02-02\n";
        $file = UploadedFile::fake()->createWithContent('assets.csv', $csv);

        $this->actingAs($admin)->post(route('import.assets'), ['csv' => $file])
            ->assertRedirect(route('import.index'))
            ->assertSessionHas('import_result');

        $this->assertDatabaseHas('assets', ['asset_tag' => '700001', 'name' => 'Imported Laptop']);
        $this->assertDatabaseHas('assets', ['asset_tag' => '700002']);
        $this->assertDatabaseHas('asset_models', ['name' => 'Imported Ultrabook X1']);
        $this->assertDatabaseHas('manufacturers', ['name' => 'ImportCorp']);
        $result = session('import_result');
        $this->assertSame(2, $result['created']);
    }

    public function test_custom_fields_render_and_save_on_assets(): void
    {
        $admin = $this->admin();
        $field = CustomField::where('name', 'Operating System')->firstOrFail();

        $this->actingAs($admin)->get(route('assets.create'))->assertOk()->assertSee('Operating System');

        $this->actingAs($admin)->post(route('assets.store'), [
            'name' => 'Custom Field Laptop', 'asset_tag' => '900100',
            'custom_fields' => [$field->id => 'Windows 11 Pro'],
        ])->assertRedirect();
        $asset = Asset::where('asset_tag', '900100')->firstOrFail();
        $this->assertDatabaseHas('custom_field_values', [
            'asset_id' => $asset->id, 'custom_field_id' => $field->id, 'value' => 'Windows 11 Pro',
        ]);
        $this->actingAs($admin)->get(route('assets.show', $asset))->assertOk()->assertSee('Windows 11 Pro');

        // Included in CSV export
        $response = $this->actingAs($admin)->get(route('assets.export'));
        $response->assertOk();
        $this->assertStringContainsString('Operating System', $response->streamedContent());
    }

    public function test_api_token_and_asset_endpoints(): void
    {
        $admin = $this->admin();
        $this->getJson('/api/v1/hardware')->assertUnauthorized();

        $token = $admin->createToken('test-token')->plainTextToken;
        $headers = ['Authorization' => 'Bearer '.$token];

        $this->getJson('/api/v1/hardware', $headers)->assertOk()->assertJsonStructure(['data', 'total']);
        $this->getJson('/api/v1/licenses', $headers)->assertOk();
        $this->getJson('/api/v1/accessories', $headers)->assertOk();
        $this->getJson('/api/v1/users', $headers)->assertOk();

        // Create + checkout via API
        $create = $this->postJson('/api/v1/hardware', ['name' => 'API Laptop', 'asset_tag' => 'API001'], $headers);
        $create->assertCreated();
        $asset = Asset::where('asset_tag', 'API001')->firstOrFail();
        $asset->update(['status_id' => \App\Models\StatusLabel::where('type', 'deployable')->value('id')]);
        $jane = $this->user('jane@erpgen.local');
        $this->postJson("/api/v1/hardware/{$asset->id}/checkout", [
            'checkout_to_type' => 'user', 'assigned_to' => $jane->id,
        ], $headers)->assertOk();
        $this->assertSame($jane->id, $asset->fresh()->assigned_to);
        $this->postJson("/api/v1/hardware/{$asset->id}/checkin", [], $headers)->assertOk();
        $this->assertNull($asset->fresh()->assigned_to);

        // Web token management page
        $this->actingAs($admin)->get(route('account.api-tokens'))->assertOk()->assertSee('API Tokens');
    }

    public function test_label_page_renders_with_barcode_and_qr(): void
    {
        $admin = $this->admin();
        $asset = Asset::firstOrFail();
        $this->actingAs($admin)->get(route('assets.label', $asset))
            ->assertOk()
            ->assertSee($asset->asset_tag)
            ->assertSee('<svg', false);
    }

    public function test_audit_action_sets_dates(): void
    {
        $admin = $this->admin();
        $asset = Asset::firstOrFail();
        $this->actingAs($admin)->post(route('assets.audit', $asset))->assertRedirect();
        $asset->refresh();
        $this->assertSame(now()->toDateString(), $asset->last_audit_date->toDateString());
        $this->assertSame(now()->addMonths(12)->toDateString(), $asset->next_audit_date->toDateString());
        $this->assertDatabaseHas('action_logs', ['action_type' => 'audit', 'item_type' => 'asset', 'item_id' => $asset->id]);
    }

    public function test_soft_delete_and_restore_for_assets_and_users(): void
    {
        $admin = $this->admin();
        $asset = Asset::firstOrFail();
        $this->actingAs($admin)->delete(route('assets.destroy', $asset))->assertRedirect();
        $this->assertSoftDeleted('assets', ['id' => $asset->id]);
        $this->actingAs($admin)->get(route('assets.index', ['deleted' => 1]))->assertOk()->assertSee($asset->asset_tag);
        $this->actingAs($admin)->post(route('assets.restore', $asset->id))->assertRedirect();
        $this->assertNotSoftDeleted('assets', ['id' => $asset->id]);

        $mike = $this->user('mike@erpgen.local');
        $this->actingAs($admin)->delete(route('people.destroy', $mike))->assertRedirect();
        $this->assertSoftDeleted('users', ['id' => $mike->id]);
        $this->actingAs($admin)->post(route('people.restore', $mike->id))->assertRedirect();
        $this->assertNotSoftDeleted('users', ['id' => $mike->id]);
    }

    public function test_group_permissions_are_enforced(): void
    {
        $john = $this->user('john@erpgen.local'); // no groups
        $jane = $this->user('jane@erpgen.local'); // Administrators group (*)

        $this->actingAs($john)->post(route('assets.store'), ['name' => 'Nope', 'asset_tag' => 'NOPE1'])
            ->assertForbidden();
        $this->assertDatabaseMissing('assets', ['asset_tag' => 'NOPE1']);
        $this->actingAs($john)->get(route('people.index'))->assertForbidden();
        $this->actingAs($john)->get(route('admin.index'))->assertForbidden();
        $this->actingAs($john)->get(route('account.accept'))->assertOk();

        $this->actingAs($jane)->post(route('assets.store'), ['name' => 'Jane Laptop', 'asset_tag' => 'JANE01'])
            ->assertRedirect();
        $this->assertDatabaseHas('assets', ['asset_tag' => 'JANE01']);
    }

    public function test_new_pages_load_and_asset_tag_settings_apply(): void
    {
        $admin = $this->admin();
        foreach ([
            route('kits.index'), route('calendar'), route('admin.index'), route('groups.index'),
            route('import.index'), route('account.requestable'), route('reports.custom-assets'),
            route('reports.accessories'), route('reports.maintenances'), route('reports.audit-log'),
            route('settings.index', 'fieldsets'), route('settings.index', 'custom-fields'),
            route('settings.index', 'maintenance-types'),
        ] as $url) {
            $this->actingAs($admin)->get($url)->assertOk();
        }

        $this->actingAs($admin)->get('/dashboard')->assertOk()
            ->assertSee('Assets by Company')->assertSee('Assets by Location')
            ->assertSee('Assets by Department')->assertSee('Asset Acquisition by Month')
            ->assertSee('Upcoming Audit Due');

        // Asset tag settings: prefix is applied to generated tags.
        $this->actingAs($admin)->post(route('admin.section.update', 'asset-tags'), [
            'asset_tag_prefix' => 'EG-', 'asset_tag_zerofill' => '4', 'asset_tag_auto_increment' => '1',
        ])->assertRedirect();
        $this->assertStringStartsWith('EG-', Asset::nextAssetTag());

        // Backup download works.
        $this->actingAs($admin)->get(route('admin.backup'))->assertOk();
    }

    public function test_component_pages_load_regression(): void
    {
        // $component is a reserved Blade variable inside <x-app-layout>; the
        // component form/show pages must use a different variable name.
        $admin = $this->admin();
        $component = \App\Models\Component::firstOrFail();
        $this->actingAs($admin)->get(route('components.create'))->assertOk();
        $this->actingAs($admin)->get(route('components.show', $component))->assertOk()->assertSee($component->name);
        $this->actingAs($admin)->get(route('components.edit', $component))->assertOk();
    }

    public function test_image_and_file_uploads(): void
    {
        $admin = $this->admin();
        \Illuminate\Support\Facades\Storage::fake('public');

        $this->actingAs($admin)->post(route('assets.store'), [
            'name' => 'Photo Laptop', 'asset_tag' => 'IMG001',
            'image' => UploadedFile::fake()->image('laptop.jpg'),
        ])->assertRedirect();
        $asset = Asset::where('asset_tag', 'IMG001')->firstOrFail();
        $this->assertNotNull($asset->image);
        \Illuminate\Support\Facades\Storage::disk('public')->assertExists($asset->image);

        // File attachment on the asset Files tab
        $this->actingAs($admin)->post(route('assets.files.store', $asset), [
            'attachment' => UploadedFile::fake()->createWithContent('invoice.pdf', 'fake-pdf-bytes'),
            'name' => 'Purchase Invoice',
        ])->assertRedirect();
        $file = $asset->files()->firstOrFail();
        $this->assertSame('Purchase Invoice', $file->name);
        $this->actingAs($admin)->get(route('assets.files.download', [$asset, $file]))->assertOk();
        $this->actingAs($admin)->delete(route('assets.files.destroy', [$asset, $file]))->assertRedirect();
        $this->assertSame(0, $asset->files()->count());

        // Avatar upload on people
        $this->actingAs($admin)->post(route('people.store'), [
            'name' => 'Avatar User', 'email' => 'avatar@erpgen.local', 'password' => 'password123',
            'avatar' => UploadedFile::fake()->image('me.png'),
        ])->assertRedirect();
        $person = User::where('email', 'avatar@erpgen.local')->firstOrFail();
        $this->assertNotNull($person->avatar);
        \Illuminate\Support\Facades\Storage::disk('public')->assertExists($person->avatar);
    }

    public function test_clone_creates_new_asset_with_new_tag(): void
    {
        $admin = $this->admin();
        $asset = Asset::where('name', 'Spare MacBook Pro')->firstOrFail();
        $count = Asset::count();
        $this->actingAs($admin)->post(route('assets.clone', $asset))->assertRedirect();
        $this->assertSame($count + 1, Asset::count());
        $clone = Asset::where('name', 'Spare MacBook Pro')->where('id', '!=', $asset->id)->firstOrFail();
        $this->assertNotSame($asset->asset_tag, $clone->asset_tag);
        $this->assertNull($clone->assigned_to);
    }
}
