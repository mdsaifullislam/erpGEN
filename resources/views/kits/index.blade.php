<x-app-layout>
    @include('partials.page-header', ['title' => 'Predefined Kits', 'action' => route('kits.create'), 'actionLabel' => 'Create New Kit'])
    <div class="bg-white rounded shadow-sm">
        <form method="GET" class="p-4 border-b flex gap-3">
            <input type="text" name="search" value="{{ request('search') }}" placeholder="Search kits..." class="flex-1 rounded border-gray-300 text-sm">
            <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded">Search</button>
        </form>
        <table class="min-w-full text-sm">
            <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                <tr><th class="px-4 py-3">Name</th><th class="px-4 py-3">Category</th><th class="px-4 py-3">Contents</th><th class="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody class="divide-y">
                @forelse ($kits as $kit)
                    <tr class="hover:bg-gray-50">
                        <td class="px-4 py-2 font-medium"><a class="text-[#3c8dbc] hover:underline" href="{{ route('kits.show', $kit) }}">{{ $kit->name }}</a></td>
                        <td class="px-4 py-2">{{ $kit->category?->name ?? '—' }}</td>
                        <td class="px-4 py-2 text-gray-500">{{ $kit->items->map(fn ($i) => $i->qty.' × '.$i->itemName())->implode(', ') ?: '—' }}</td>
                        <td class="px-4 py-2 text-right"><a href="{{ route('kits.edit', $kit) }}" class="text-[#3c8dbc] hover:underline">Edit</a></td>
                    </tr>
                @empty
                    <tr><td colspan="4" class="px-4 py-8 text-center text-gray-400">No kits yet.</td></tr>
                @endforelse
            </tbody>
        </table>
        <div class="p-4">{{ $kits->links() }}</div>
    </div>
</x-app-layout>
