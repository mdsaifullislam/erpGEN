<x-app-layout>
    @include('partials.page-header', ['title' => 'Asset Maintenance Report'])
    <div class="flex gap-4 mb-4 text-sm">
        <div class="bg-white rounded shadow-sm px-4 py-3">Total maintenance cost: <strong>${{ number_format((float) $totalCost, 2) }}</strong></div>
        <div class="bg-white rounded shadow-sm px-4 py-3">Open maintenances: <strong>{{ $openCount }}</strong></div>
    </div>
    <div class="bg-white rounded shadow-sm">
        <table class="min-w-full text-sm">
            <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                <tr><th class="px-4 py-3">Asset</th><th class="px-4 py-3">Title</th><th class="px-4 py-3">Type</th><th class="px-4 py-3">Supplier</th><th class="px-4 py-3">Start</th><th class="px-4 py-3">Completed</th><th class="px-4 py-3 text-right">Cost</th></tr>
            </thead>
            <tbody class="divide-y">
                @forelse ($maintenances as $m)
                    <tr>
                        <td class="px-4 py-2"><a class="text-[#3c8dbc] hover:underline" href="{{ route('assets.show', $m->asset) }}">{{ $m->asset->asset_tag }}</a></td>
                        <td class="px-4 py-2 font-medium">{{ $m->title }}</td>
                        <td class="px-4 py-2">{{ $m->maintenanceType?->name ?? $m->type }}</td>
                        <td class="px-4 py-2">{{ $m->supplier?->name ?? '—' }}</td>
                        <td class="px-4 py-2">{{ $m->start_date?->format('M d, Y') ?? '—' }}</td>
                        <td class="px-4 py-2">{{ $m->completion_date?->format('M d, Y') ?? 'In progress' }}</td>
                        <td class="px-4 py-2 text-right">{{ $m->cost !== null ? '$'.number_format((float) $m->cost, 2) : '—' }}</td>
                    </tr>
                @empty
                    <tr><td colspan="7" class="px-4 py-8 text-center text-gray-400">No maintenances recorded.</td></tr>
                @endforelse
            </tbody>
        </table>
        <div class="p-4">{{ $maintenances->links() }}</div>
    </div>
</x-app-layout>
