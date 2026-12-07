<x-app-layout>
    @include('partials.page-header', ['title' => 'People', 'action' => route('people.create'), 'actionLabel' => 'Create New User'])
    <div class="bg-white rounded shadow-sm">
        <form method="GET" class="p-4 border-b flex gap-3">
            <input type="text" name="search" value="{{ request('search') }}" placeholder="Search people..." class="flex-1 rounded border-gray-300 text-sm">
            <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded">Search</button>
        </form>
        <div class="overflow-x-auto">
            <table class="min-w-full text-sm">
                <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                    <tr><th class="px-4 py-3">Username</th><th class="px-4 py-3">Name</th><th class="px-4 py-3">Title</th><th class="px-4 py-3">Email</th><th class="px-4 py-3">Department</th><th class="px-4 py-3">Location</th><th class="px-4 py-3">Assets</th><th class="px-4 py-3">Status</th><th class="px-4 py-3 text-right">Actions</th></tr>
                </thead>
                <tbody class="divide-y">
                    @forelse ($people as $person)
                        <tr class="hover:bg-gray-50">
                            <td class="px-4 py-2">{{ $person->username ?? '—' }}</td>
                            <td class="px-4 py-2 font-medium"><a class="text-[#3c8dbc] hover:underline" href="{{ route('people.show', $person) }}">{{ $person->name }}</a></td>
                            <td class="px-4 py-2">{{ $person->job_title ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $person->email }}</td>
                            <td class="px-4 py-2">{{ $person->department?->name ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $person->location?->name ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $person->checked_out_assets_count }}</td>
                            <td class="px-4 py-2">{{ $person->activated ? 'Active' : 'Inactive' }}</td>
                            <td class="px-4 py-2 text-right"><a href="{{ route('people.edit', $person) }}" class="text-[#3c8dbc] hover:underline">Edit</a></td>
                        </tr>
                    @empty
                        <tr><td colspan="9" class="px-4 py-8 text-center text-gray-400">No people found.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
        <div class="p-4">{{ $people->links() }}</div>
    </div>
</x-app-layout>
