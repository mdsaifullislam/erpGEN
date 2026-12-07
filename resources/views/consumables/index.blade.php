<x-app-layout>
    @include('partials.page-header', ['title' => 'Consumables', 'action' => route('consumables.create'), 'actionLabel' => 'Create New Consumable'])
    <div class="bg-white rounded shadow-sm">
        <form method="GET" class="p-4 border-b flex gap-3">
            <input type="text" name="search" value="{{ request('search') }}" placeholder="Search consumables..." class="flex-1 rounded border-gray-300 text-sm">
            <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded">Search</button>
            <a href="{{ route('consumables.export', request()->query()) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Export CSV</a>
        </form>
        <div class="overflow-x-auto">
            <table class="min-w-full text-sm">
                <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                    <tr><th class="px-4 py-3">Name</th><th class="px-4 py-3">Item No</th><th class="px-4 py-3">Category</th><th class="px-4 py-3">Manufacturer</th><th class="px-4 py-3">Location</th><th class="px-4 py-3">Remaining</th><th class="px-4 py-3">Min</th><th class="px-4 py-3 text-right">Actions</th></tr>
                </thead>
                <tbody class="divide-y">
                    @forelse ($consumables as $consumable)
                        <tr class="hover:bg-gray-50">
                            <td class="px-4 py-2 font-medium"><a class="text-[#3c8dbc] hover:underline" href="{{ route('consumables.show', $consumable) }}">{{ $consumable->name }}</a></td>
                            <td class="px-4 py-2">{{ $consumable->item_no ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $consumable->category?->name ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $consumable->manufacturer?->name ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $consumable->location?->name ?? '—' }}</td>
                            <td class="px-4 py-2 font-semibold {{ $consumable->qty <= ($consumable->min_amt ?? -1) ? 'text-red-600' : '' }}">{{ $consumable->qty }}</td>
                            <td class="px-4 py-2">{{ $consumable->min_amt ?? '—' }}</td>
                            <td class="px-4 py-2 text-right"><a href="{{ route('consumables.edit', $consumable) }}" class="text-[#3c8dbc] hover:underline">Edit</a></td>
                        </tr>
                    @empty
                        <tr><td colspan="8" class="px-4 py-8 text-center text-gray-400">No consumables found.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
        <div class="p-4">{{ $consumables->links() }}</div>
    </div>
</x-app-layout>
