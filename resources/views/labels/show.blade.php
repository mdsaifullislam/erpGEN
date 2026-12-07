<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>Asset Labels — {{ $settings['site_name'] }}</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
        @media print {
            .no-print { display: none !important; }
            body { background: #fff !important; }
            .label-card { box-shadow: none !important; page-break-inside: avoid; }
        }
    </style>
</head>
<body class="bg-gray-100 p-6">
    <div class="no-print mb-5 flex gap-3 items-center">
        <h1 class="text-xl font-semibold">Asset Labels</h1>
        <button onclick="window.print()" class="bg-[#3c8dbc] text-white text-sm px-4 py-2 rounded">Print Labels</button>
        <a href="{{ url()->previous() }}" class="text-sm text-gray-600 hover:underline">Back</a>
    </div>
    <div class="flex flex-wrap gap-4">
        @forelse ($assets as $asset)
            @php $label = $labels[$asset->id]; @endphp
            <div class="label-card bg-white border rounded shadow-sm p-3 flex items-center gap-3" style="width: {{ $settings['width'] * 3.78 }}px; min-height: {{ $settings['height'] * 3.78 }}px;">
                <div class="shrink-0">
                    @if ($label['qr'])
                        {!! $label['qr'] !!}
                    @else
                        <div class="w-[90px] h-[90px] border flex items-center justify-center text-[10px] text-gray-400 text-center">QR<br>unavailable</div>
                    @endif
                </div>
                <div class="min-w-0">
                    <div class="text-[11px] uppercase tracking-wide text-gray-400">{{ $settings['site_name'] }}</div>
                    @if ($settings['show_name'])
                        <div class="font-semibold text-sm truncate">{{ $asset->name ?: $asset->model?->name }}</div>
                        <div class="text-xs text-gray-500 truncate">{{ $asset->model?->name }} · {{ $asset->serial ?? '' }}</div>
                    @endif
                    @if ($label['barcode'])
                        <div class="my-1">{!! $label['barcode'] !!}</div>
                    @endif
                    @if ($settings['show_tag'])
                        <div class="font-mono font-bold tracking-widest">{{ $asset->asset_tag }}</div>
                    @endif
                </div>
            </div>
        @empty
            <p class="text-gray-500">No assets selected.</p>
        @endforelse
    </div>
</body>
</html>
