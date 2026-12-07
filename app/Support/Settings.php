<?php

namespace App\Support;

use App\Models\AppSetting;
use Illuminate\Support\Carbon;

/**
 * Key-value application settings stored in the app_settings table,
 * with sane defaults so the app works before anything is configured.
 */
class Settings
{
    public static function defaults(): array
    {
        return [
            'site_name' => 'erpGEN Asset Management',
            'login_text' => '',
            'per_page' => '25',
            'default_eula' => 'I agree to take care of this equipment and return it when requested.',
            'audit_interval_months' => '12',
            'alert_email' => '',
            'low_stock_threshold' => '0',
            'email_on_checkout' => '0',
            'email_on_checkin' => '0',
            'password_min_length' => '8',
            'locale' => 'en',
            'date_format' => 'M d, Y',
            'asset_tag_auto_increment' => '1',
            'asset_tag_prefix' => '',
            'asset_tag_zerofill' => '6',
            'label_width' => '100',
            'label_height' => '30',
            'label_show_name' => '1',
            'label_show_tag' => '1',
        ];
    }

    public static function get(string $key, ?string $default = null): ?string
    {
        try {
            $row = AppSetting::where('key', $key)->first();
            if ($row) {
                return $row->value;
            }
        } catch (\Throwable $e) {
            // Table may not exist yet (early boot / pre-migration).
        }

        return $default ?? (static::defaults()[$key] ?? null);
    }

    public static function set(string $key, $value): void
    {
        AppSetting::updateOrCreate(['key' => $key], ['value' => $value === null ? null : (string) $value]);
    }

    public static function bool(string $key, bool $default = false): bool
    {
        $value = static::get($key);

        return $value === null ? $default : in_array($value, ['1', 'true', 'yes', 'on'], true);
    }

    public static function int(string $key, int $default = 0): int
    {
        $value = static::get($key);

        return $value === null || $value === '' ? $default : (int) $value;
    }

    public static function perPage(): int
    {
        return max(5, min(200, static::int('per_page', 25)));
    }

    public static function formatDate($date): string
    {
        if (! $date) {
            return '—';
        }
        $carbon = $date instanceof Carbon ? $date : Carbon::parse($date);

        return $carbon->format(static::get('date_format', 'M d, Y'));
    }
}
