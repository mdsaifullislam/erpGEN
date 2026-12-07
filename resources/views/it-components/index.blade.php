<x-app-layout>
    @include('partials.page-header', ['title' => 'Components', 'action' => route('components.create'), 'actionLabel' => 'Create New Component'])
    <div class="bg-white rounded shadow-sm">
        <form method="GET" class="p-4 border-b flex gap-3">
            <input type="text" name="search" value="{{ request('search') }}" placeholder="Search components..." class="flex-1 rounded border-gray-300 text-sm">
            <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded">Search</button>
            <a href="{{ route('components.export', request()->query()) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Export CSV</a>
        </form>
        <div class="overflow-x-auto">
            <table class="min-w-full text-sm">
                <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                    <tr><th class="px-4 py-3">Name</th><th class="px-4 py-3">Serial</th><th class="px-4 py-3">Category</th><th class="px-4 py-3">Location</th><th class="px-4 py-3">Total</th><th class="px-4 py-3">Assigned</th><th class="px-4 py-3">Remaining</th><th class="px-4 py-3 text-right">Actions</th></tr>
                </thead>
                <tbody class="divide-y">
                    @forelse ($components as $component)
                        <tr class="hover:bg-gray-50">
                            <td class="px-4 py-2 font-medium"><a class="text-[#3c8dbc] hover:underline" href="{{ route('components.show', $component) }}">{{ $component->name }}</a></td>
                            <td class="px-4 py-2">{{ $component->serial ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $component->category?->name ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $component->location?->name ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $component->qty }}</td>
                            <td class="px-4 py-2">{{ $component->assigned_qty }}</td>
                            <td class="px-4 py-2 font-semibold">{{ $component->remaining }}</td>
                            <td class="px-4 py-2 text-right"><a href="{{ route('components.edit', $component) }}" class="text-[#3c8dbc] hover:underline">Edit</a></td>
                        </tr>
                    @empty
                        <tr><td colspan="8" class="px-4 py-8 text-center text-gray-400">No components found.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
        <div class="p-4">{{ $components->links() }}</div>
    </div>
</x-app-layout>
