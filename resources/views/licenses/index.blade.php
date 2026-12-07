<x-app-layout>
    @include('partials.page-header', ['title' => 'Licenses', 'action' => route('licenses.create'), 'actionLabel' => 'Create New License'])
    <div class="bg-white rounded shadow-sm">
        <form method="GET" class="p-4 border-b flex gap-3">
            <input type="text" name="search" value="{{ request('search') }}" placeholder="Search licenses..." class="flex-1 rounded border-gray-300 text-sm">
            <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded">Search</button>
            <a href="{{ route('licenses.export', request()->query()) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Export CSV</a>
        </form>
        <div class="overflow-x-auto">
            <table class="min-w-full text-sm">
                <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                    <tr><th class="px-4 py-3">Name</th><th class="px-4 py-3">Product Key</th><th class="px-4 py-3">Manufacturer</th><th class="px-4 py-3">Category</th><th class="px-4 py-3">Seats</th><th class="px-4 py-3">Available</th><th class="px-4 py-3">Expires</th><th class="px-4 py-3 text-right">Actions</th></tr>
                </thead>
                <tbody class="divide-y">
                    @forelse ($licenses as $license)
                        <tr class="hover:bg-gray-50">
                            <td class="px-4 py-2 font-medium"><a class="text-[#3c8dbc] hover:underline" href="{{ route('licenses.show', $license) }}">{{ $license->name }}</a></td>
                            <td class="px-4 py-2 font-mono text-xs">{{ $license->product_key ? Str::limit($license->product_key, 24) : '—' }}</td>
                            <td class="px-4 py-2">{{ $license->manufacturer?->name ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $license->category?->name ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $license->seats }}</td>
                            <td class="px-4 py-2"><span class="{{ $license->available_seats > 0 ? 'text-green-600' : 'text-red-600' }} font-semibold">{{ $license->available_seats }}</span></td>
                            <td class="px-4 py-2">{{ $license->expiration_date?->format('M d, Y') ?? '—' }}</td>
                            <td class="px-4 py-2 text-right"><a href="{{ route('licenses.edit', $license) }}" class="text-[#3c8dbc] hover:underline">Edit</a></td>
                        </tr>
                    @empty
                        <tr><td colspan="8" class="px-4 py-8 text-center text-gray-400">No licenses found.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
        <div class="p-4">{{ $licenses->links() }}</div>
    </div>
</x-app-layout>
