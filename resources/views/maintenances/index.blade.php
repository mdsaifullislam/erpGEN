<x-app-layout>
    @include('partials.page-header', ['title' => 'Asset Maintenances', 'action' => route('maintenances.create'), 'actionLabel' => 'Create New Maintenance'])
    <div class="bg-white rounded shadow-sm">
        <div class="overflow-x-auto">
            <table class="min-w-full text-sm">
                <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                    <tr><th class="px-4 py-3">Title</th><th class="px-4 py-3">Asset</th><th class="px-4 py-3">Type</th><th class="px-4 py-3">Supplier</th><th class="px-4 py-3">Start</th><th class="px-4 py-3">Completed</th><th class="px-4 py-3 text-right">Cost</th><th class="px-4 py-3 text-right">Actions</th></tr>
                </thead>
                <tbody class="divide-y">
                    @forelse ($maintenances as $m)
                        <tr class="hover:bg-gray-50">
                            <td class="px-4 py-2 font-medium">{{ $m->title }}</td>
                            <td class="px-4 py-2">@if($m->asset)<a class="text-[#3c8dbc] hover:underline" href="{{ route('assets.show', $m->asset) }}">{{ $m->asset->asset_tag }}</a>@endif</td>
                            <td class="px-4 py-2">{{ $m->type }}</td>
                            <td class="px-4 py-2">{{ $m->supplier?->name ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $m->start_date?->format('M d, Y') ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $m->completion_date?->format('M d, Y') ?? 'In progress' }}</td>
                            <td class="px-4 py-2 text-right">{{ $m->cost !== null ? '$'.number_format((float) $m->cost, 2) : '—' }}</td>
                            <td class="px-4 py-2 text-right whitespace-nowrap">
                                <a href="{{ route('maintenances.edit', $m) }}" class="text-[#3c8dbc] hover:underline">Edit</a>
                                @include('partials.delete-form', ['action' => route('maintenances.destroy', $m)])
                            </td>
                        </tr>
                    @empty
                        <tr><td colspan="8" class="px-4 py-8 text-center text-gray-400">No maintenances recorded.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
        <div class="p-4">{{ $maintenances->links() }}</div>
    </div>
</x-app-layout>
