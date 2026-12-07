<?php

namespace App\Http\Controllers;

use App\Models\ActionLog;
use App\Models\Asset;
use App\Models\AssetModel;
use App\Models\Category;
use App\Models\Department;
use App\Models\Location;
use App\Models\Manufacturer;
use App\Models\StatusLabel;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ImportController extends Controller
{
    public function index(): View
    {
        return view('import.index');
    }

    public function sample(string $type): StreamedResponse
    {
        if ($type === 'users') {
            $rows = [['Jane Rahman', 'jane2@erpgen.local', 'jane2', 'Sales Manager', 'Sales', 'Head Office — Dhaka']];
            $headers = ['name', 'email', 'username', 'job_title', 'department', 'location'];

            return \App\Support\CsvExport::download('users-sample.csv', $headers, $rows);
        }
        $rows = [['000101', 'Field Laptop', 'SN-EXAMPLE-1', 'Latitude 5540', 'Ready to Deploy', 'Laptops', 'Dell', 'IT Store Room', '1050.00', '2025-01-15']];
        $headers = ['asset_tag', 'name', 'serial', 'model', 'status', 'category', 'manufacturer', 'location', 'purchase_cost', 'purchase_date'];

        return \App\Support\CsvExport::download('assets-sample.csv', $headers, $rows);
    }

    public function importAssets(Request $request): RedirectResponse
    {
        $request->validate(['csv' => ['required', 'file', 'mimes:csv,txt', 'max:5120']]);
        $rows = $this->readCsv($request->file('csv')->getRealPath());
        $created = 0;
        $skipped = 0;
        $errors = [];

        foreach ($rows as $i => $row) {
            $line = $i + 2;
            $tag = trim($row['asset_tag'] ?? '');
            if ($tag === '') {
                $tag = Asset::nextAssetTag();
            }
            if (Asset::withTrashed()->where('asset_tag', $tag)->exists()) {
                $skipped++;
                $errors[] = "Line {$line}: asset tag {$tag} already exists — skipped.";

                continue;
            }
            try {
                $category = ! empty($row['category'])
                    ? Category::firstOrCreate(['name' => trim($row['category']), 'type' => 'asset'])
                    : null;
                $manufacturer = ! empty($row['manufacturer'])
                    ? Manufacturer::firstOrCreate(['name' => trim($row['manufacturer'])])
                    : null;
                $model = null;
                if (! empty($row['model'])) {
                    $model = AssetModel::firstOrCreate(['name' => trim($row['model'])], [
                        'category_id' => $category?->id,
                        'manufacturer_id' => $manufacturer?->id,
                    ]);
                }
                $status = ! empty($row['status'])
                    ? StatusLabel::firstOrCreate(['name' => trim($row['status'])], ['type' => 'deployable', 'color' => '#00a65a'])
                    : StatusLabel::where('type', 'deployable')->first();
                $location = ! empty($row['location'])
                    ? Location::firstOrCreate(['name' => trim($row['location'])])
                    : null;

                $asset = Asset::create([
                    'asset_tag' => $tag,
                    'name' => $row['name'] ?? null,
                    'serial' => $row['serial'] ?? null,
                    'model_id' => $model?->id,
                    'status_id' => $status?->id,
                    'location_id' => $location?->id,
                    'purchase_cost' => is_numeric($row['purchase_cost'] ?? null) ? $row['purchase_cost'] : null,
                    'purchase_date' => ! empty($row['purchase_date']) ? date('Y-m-d', strtotime($row['purchase_date'])) : null,
                ]);
                ActionLog::record('create', 'asset', $asset);
                $created++;
            } catch (\Throwable $e) {
                $skipped++;
                $errors[] = "Line {$line}: ".$e->getMessage();
            }
        }

        return redirect()->route('import.index')->with('import_result', [
            'type' => 'Assets', 'created' => $created, 'skipped' => $skipped, 'errors' => $errors,
        ]);
    }

    public function importUsers(Request $request): RedirectResponse
    {
        $request->validate(['csv' => ['required', 'file', 'mimes:csv,txt', 'max:5120']]);
        $rows = $this->readCsv($request->file('csv')->getRealPath());
        $created = 0;
        $skipped = 0;
        $errors = [];

        foreach ($rows as $i => $row) {
            $line = $i + 2;
            $email = trim($row['email'] ?? '');
            if ($email === '' || empty($row['name'])) {
                $skipped++;
                $errors[] = "Line {$line}: name and email are required — skipped.";

                continue;
            }
            if (User::withTrashed()->where('email', $email)->exists()) {
                $skipped++;
                $errors[] = "Line {$line}: user {$email} already exists — skipped.";

                continue;
            }
            try {
                $department = ! empty($row['department']) ? Department::firstOrCreate(['name' => trim($row['department'])]) : null;
                $location = ! empty($row['location']) ? Location::firstOrCreate(['name' => trim($row['location'])]) : null;
                $user = User::create([
                    'name' => trim($row['name']),
                    'email' => $email,
                    'username' => ! empty($row['username']) ? trim($row['username']) : null,
                    'password' => Hash::make($row['password'] ?? 'password'),
                    'job_title' => $row['job_title'] ?? null,
                    'phone' => $row['phone'] ?? null,
                    'employee_num' => $row['employee_num'] ?? null,
                    'department_id' => $department?->id,
                    'location_id' => $location?->id,
                    'activated' => true,
                    'email_verified_at' => now(),
                ]);
                ActionLog::record('create', 'user', $user);
                $created++;
            } catch (\Throwable $e) {
                $skipped++;
                $errors[] = "Line {$line}: ".$e->getMessage();
            }
        }

        return redirect()->route('import.index')->with('import_result', [
            'type' => 'Users', 'created' => $created, 'skipped' => $skipped, 'errors' => $errors,
        ]);
    }

    /** Parse a CSV file into rows keyed by (lowercased, trimmed) header names. */
    private function readCsv(string $path): array
    {
        $rows = [];
        if (($handle = fopen($path, 'r')) === false) {
            return $rows;
        }
        $headers = null;
        while (($data = fgetcsv($handle)) !== false) {
            if ($headers === null) {
                $headers = array_map(fn ($h) => strtolower(trim((string) $h)), $data);

                continue;
            }
            if (count(array_filter($data, fn ($v) => trim((string) $v) !== '')) === 0) {
                continue;
            }
            $row = [];
            foreach ($headers as $idx => $header) {
                $row[$header] = isset($data[$idx]) ? trim((string) $data[$idx]) : null;
            }
            $rows[] = $row;
        }
        fclose($handle);

        return $rows;
    }
}
