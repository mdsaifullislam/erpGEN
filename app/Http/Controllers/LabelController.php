<?php

namespace App\Http\Controllers;

use App\Models\Asset;
use App\Support\Settings;
use Illuminate\Http\Request;
use Illuminate\View\View;
use Milon\Barcode\DNS1D;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class LabelController extends Controller
{
    /** Single asset label page (screen + print friendly). */
    public function show(Asset $asset): View
    {
        return view('labels.show', [
            'assets' => collect([$asset]),
            'labels' => [$asset->id => $this->labelData($asset)],
            'settings' => $this->labelSettings(),
        ]);
    }

    /** Bulk label print sheet for selected assets (?ids=1,2,3 or asset_ids[]). */
    public function print(Request $request): View
    {
        $ids = $request->input('asset_ids', $request->input('ids', []));
        if (is_string($ids)) {
            $ids = explode(',', $ids);
        }
        $assets = Asset::whereIn('id', $ids)->orderBy('asset_tag')->get();
        $labels = [];
        foreach ($assets as $asset) {
            $labels[$asset->id] = $this->labelData($asset);
        }

        return view('labels.show', [
            'assets' => $assets,
            'labels' => $labels,
            'settings' => $this->labelSettings(),
        ]);
    }

    private function labelSettings(): array
    {
        return [
            'width' => Settings::int('label_width', 100),
            'height' => Settings::int('label_height', 30),
            'show_name' => Settings::bool('label_show_name', true),
            'show_tag' => Settings::bool('label_show_tag', true),
            'site_name' => Settings::get('site_name'),
        ];
    }

    private function labelData(Asset $asset): array
    {
        $url = route('assets.show', $asset);
        $qr = null;
        try {
            $qr = (string) QrCode::format('svg')->size(90)->margin(0)->generate($url);
        } catch (\Throwable $e) {
            $qr = null;
        }
        $barcode = null;
        try {
            $barcode = (new DNS1D)->getBarcodeSVG($asset->asset_tag, 'C128', 1.4, 40, 'black', false);
        } catch (\Throwable $e) {
            $barcode = null;
        }

        return ['qr' => $qr, 'barcode' => $barcode, 'url' => $url];
    }
}
