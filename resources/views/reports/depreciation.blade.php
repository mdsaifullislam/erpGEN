<x-app-layout>
    @include('partials.page-header', ['title' => 'Depreciation Report'])
    <div class="grid md:grid-cols-2 gap-4 mb-4">
        <div class="bg-white rounded shadow-sm p-4"><div class="text-sm text-gray-500">Total Purchase Cost</div><div class="text-2xl font-bold">${{ number_format($totalCost, 2) }}</div></div>
        <div class="bg-white rounded shadow-sm p-4"><div class="text-sm text-gray-500">Total Current Value</div><div class="text-2xl font-bold">${{ number_format($totalValue, 2) }}</div></div>
    </div>
    <div class="bg-white rounded shadow-sm overflow-x-auto">
        <table class="min-w-full text-sm">
            <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                <tr><th class="px-4 py-3">Asset Tag</th><th class="px-4 py-3">Name</th><th class="px-4 py-3">Model</th><th class="px-4 py-3">Purchase Date</th><th class="px-4 py-3">Depreciation</th><th class="px-4 py-3 text-right">Purchase Cost</th><th class="px-4 py-3 text-right">Depreciated</th><th class="px-4 py-3 text-right">Current Value</th></tr>
            </thead>
            <tbody class="divide-y">
                @forelse ($rows as $row)
                    <tr>
                        <td class="px-4 py-2"><a class="text-[#3c8dbc] hover:underline" href="{{ route('assets.show', $row['asset']) }}">{{ $row['asset']->asset_tag }}</a></td>
                        <td class="px-4 py-2">{{ $row['asset']->name }}</td>
                        <td class="px-4 py-2">{{ $row['asset']->model?->name ?? '—' }}</td>
                        <td class="px-4 py-2">{{ $row['asset']->purchase_date?->format('M d, Y') ?? '—' }}</td>
                        <td class="px-4 py-2">{{ $row['asset']->model?->depreciation?->name ?? '—' }}</td>
                        <td class="px-4 py-2 text-right">${{ number_format((float) $row['asset']->purchase_cost, 2) }}</td>
                        <td class="px-4 py-2 text-right text-red-600">-${{ number_format($row['depreciated'], 2) }}</td>
                        <td class="px-4 py-2 text-right font-semibold">${{ number_format($row['current_value'] ?? 0, 2) }}</td>
                    </tr>
                @empty
                    <tr><td colspan="8" class="px-4 py-8 text-center text-gray-400">No assets with purchase costs.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
</x-app-layout>
