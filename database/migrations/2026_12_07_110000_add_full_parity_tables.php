<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ---------- App settings (key-value) ----------
        Schema::create('app_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->text('value')->nullable();
            $table->timestamps();
        });

        // ---------- Custom fields & fieldsets ----------
        Schema::create('fieldsets', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('custom_fields', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('db_column')->nullable();
            $table->string('element')->default('text'); // text|textarea|select|checkbox|date
            $table->string('format')->nullable(); // regex or comma list for select options
            $table->string('help_text')->nullable();
            $table->boolean('encrypted')->default(false);
            $table->foreignId('fieldset_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('custom_field_values', function (Blueprint $table) {
            $table->id();
            $table->foreignId('asset_id')->constrained()->cascadeOnDelete();
            $table->foreignId('custom_field_id')->constrained()->cascadeOnDelete();
            $table->text('value')->nullable();
            $table->timestamps();
            $table->unique(['asset_id', 'custom_field_id']);
        });

        Schema::table('asset_models', function (Blueprint $table) {
            $table->foreignId('fieldset_id')->nullable()->constrained()->nullOnDelete();
            $table->boolean('requestable')->default(false);
        });

        // ---------- Categories: acceptance ----------
        Schema::table('categories', function (Blueprint $table) {
            $table->boolean('require_acceptance')->default(false);
            $table->text('eula_text')->nullable();
        });

        // ---------- Assets: audits, requestable, image already exists, soft deletes ----------
        Schema::table('assets', function (Blueprint $table) {
            $table->date('last_audit_date')->nullable();
            $table->boolean('requestable')->default(false);
            $table->softDeletes();
        });

        // ---------- Accessories / consumables: image + requestable ----------
        Schema::table('accessories', function (Blueprint $table) {
            $table->string('image')->nullable();
            $table->boolean('requestable')->default(false);
        });
        Schema::table('consumables', function (Blueprint $table) {
            $table->string('image')->nullable();
        });

        // ---------- Users: avatar, groups, soft deletes ----------
        Schema::table('users', function (Blueprint $table) {
            $table->string('avatar')->nullable();
            $table->softDeletes();
        });

        Schema::create('groups', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->text('permissions')->nullable(); // JSON array of permission strings
            $table->timestamps();
        });

        Schema::create('group_user', function (Blueprint $table) {
            $table->id();
            $table->foreignId('group_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unique(['group_id', 'user_id']);
        });

        // ---------- Predefined kits ----------
        Schema::create('kits', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('kit_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('kit_id')->constrained()->cascadeOnDelete();
            $table->string('item_type'); // model|license|accessory|consumable|component
            $table->unsignedBigInteger('item_id');
            $table->unsignedInteger('qty')->default(1);
            $table->timestamps();
        });

        // ---------- Asset acceptance ----------
        Schema::create('asset_acceptances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('asset_id')->constrained()->cascadeOnDelete();
            $table->foreignId('assigned_to')->constrained('users')->cascadeOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status')->default('pending'); // pending|accepted|declined
            $table->string('signature')->nullable();
            $table->text('note')->nullable();
            $table->timestamp('accepted_at')->nullable();
            $table->timestamps();
        });

        // ---------- Item requests ----------
        Schema::create('item_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('item_type'); // model|asset|accessory
            $table->unsignedBigInteger('item_id');
            $table->unsignedInteger('qty')->default(1);
            $table->text('note')->nullable();
            $table->string('status')->default('pending'); // pending|fulfilled|cancelled
            $table->foreignId('fulfilled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        // ---------- Asset files ----------
        Schema::create('asset_files', function (Blueprint $table) {
            $table->id();
            $table->foreignId('asset_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('file_path');
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        // ---------- Maintenance types ----------
        Schema::create('maintenance_types', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('color')->nullable();
            $table->timestamps();
        });

        Schema::table('maintenances', function (Blueprint $table) {
            $table->foreignId('maintenance_type_id')->nullable()->constrained()->nullOnDelete();
        });

        // Seed maintenance types from the legacy free-text values and backfill.
        $now = now();
        foreach (['Maintenance', 'Repair', 'Upgrade', 'PAT Test', 'Software Support', 'Calibration', 'Inspection'] as $name) {
            $id = DB::table('maintenance_types')->where('name', $name)->value('id');
            if (! $id) {
                $id = DB::table('maintenance_types')->insertGetId(['name' => $name, 'created_at' => $now, 'updated_at' => $now]);
            }
            DB::table('maintenances')->where('type', $name)->whereNull('maintenance_type_id')
                ->update(['maintenance_type_id' => $id]);
        }
    }

    public function down(): void
    {
        Schema::table('maintenances', fn (Blueprint $t) => $t->dropConstrainedForeignId('maintenance_type_id'));
        Schema::dropIfExists('maintenance_types');
        Schema::dropIfExists('asset_files');
        Schema::dropIfExists('item_requests');
        Schema::dropIfExists('asset_acceptances');
        Schema::dropIfExists('kit_items');
        Schema::dropIfExists('kits');
        Schema::dropIfExists('group_user');
        Schema::dropIfExists('groups');
        Schema::table('users', function (Blueprint $t) {
            $t->dropColumn(['avatar', 'deleted_at']);
        });
        Schema::table('consumables', fn (Blueprint $t) => $t->dropColumn('image'));
        Schema::table('accessories', fn (Blueprint $t) => $t->dropColumn(['image', 'requestable']));
        Schema::table('assets', fn (Blueprint $t) => $t->dropColumn(['last_audit_date', 'requestable', 'deleted_at']));
        Schema::table('categories', fn (Blueprint $t) => $t->dropColumn(['require_acceptance', 'eula_text']));
        Schema::table('asset_models', function (Blueprint $t) {
            $t->dropConstrainedForeignId('fieldset_id');
            $t->dropColumn('requestable');
        });
        Schema::dropIfExists('custom_field_values');
        Schema::dropIfExists('custom_fields');
        Schema::dropIfExists('fieldsets');
        Schema::dropIfExists('app_settings');
    }
};
