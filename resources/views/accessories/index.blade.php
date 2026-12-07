<x-app-layout>
    @include('partials.page-header', ['title' => 'Accessories', 'action' => route('accessories.create'), 'actionLabel' => 'Create New Accessory'])
    <div class="bg-white rounded shadow-sm">
        <form method="GET" class="p-4 border-b flex gap-3">
            <input type="text" name="search" value="{{ request('search') }}" placeholder="Search accessories..." class="flex-1 rounded border-gray-300 text-sm">
            <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded">Search</button>
            <a href="{{ route('accessories.export', request()->query()) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Export CSV</a>
        </form>
        <div class="overflow-x-auto">
            <table class="min-w-full text-sm">
                <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                    <tr><th class="px-4 py-3">Name</th><th class="px-4 py-3">Category</th><th class="px-4 py-3">Manufacturer</th><th class="px-4 py-3">Location</th><th class="px-4 py-3">Total</th><th class="px-4 py-3">Checked Out</th><th class="px-4 py-3">Remaining</th><th class="px-4 py-3">Min</th><th class="px-4 py-3 text-right">Actions</th></tr>
                </thead>
                <tbody class="divide-y">
                    @forelse ($accessories as $accessory)
                        <tr class="hover:bg-gray-50">
                            <td class="px-4 py-2 font-medium"><a class="text-[#3c8dbc] hover:underline" href="{{ route('accessories.show', $accessory) }}">{{ $accessory->name }}</a></td>
                            <td class="px-4 py-2">{{ $accessory->category?->name ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $accessory->manufacturer?->name ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $accessory->location?->name ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $accessory->qty }}</td>
                            <td class="px-4 py-2">{{ $accessory->checked_out_count }}</td>
                            <td class="px-4 py-2">
                                <span class="font-semibold {{ ($accessory->qty - $accessory->checked_out_count) <= ($accessory->min_amt ?? -1) ? 'text-red-600' : '' }}">{{ $accessory->qty - $accessory->checked_out_count }}</span>
                            </td>
                            <td class="px-4 py-2">{{ $accessory->min_amt ?? '—' }}</td>
                            <td class="px-4 py-2 text-right"><a href="{{ route('accessories.edit', $accessory) }}" class="text-[#3c8dbc] hover:underline">Edit</a></td>
                        </tr>
                    @empty
                        <tr><td colspan="9" class="px-4 py-8 text-center text-gray-400">No accessories found.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
        <div class="p-4">{{ $accessories->links() }}</div>
    </div>
</x-app-layout>
