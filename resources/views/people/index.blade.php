<x-app-layout>
    @include('partials.page-header', ['title' => 'People', 'action' => route('people.create'), 'actionLabel' => 'Create New User'])
    <div class="bg-white rounded shadow-sm">
        <form method="GET" class="p-4 border-b flex gap-3">
            <input type="text" name="search" value="{{ request('search') }}" placeholder="Search people..." class="flex-1 rounded border-gray-300 text-sm">
            <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded">Search</button>
            <a href="{{ route('people.export', request()->query()) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Export CSV</a>
            @if (request('deleted'))
                <a href="{{ route('people.index') }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50">Back to People</a>
            @else
                <a href="{{ route('people.index', ['deleted' => 1]) }}" class="bg-white border text-sm px-4 py-2 rounded hover:bg-gray-50 text-red-600">Deleted People</a>
            @endif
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
                            <td class="px-4 py-2 font-medium">@if($person->avatar)<img src="{{ asset('storage/'.$person->avatar) }}" class="inline h-7 w-7 rounded-full object-cover mr-1" alt="">@endif<a class="text-[#3c8dbc] hover:underline" href="{{ route('people.show', $person) }}">{{ $person->name }}</a></td>
                            <td class="px-4 py-2">{{ $person->job_title ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $person->email }}</td>
                            <td class="px-4 py-2">{{ $person->department?->name ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $person->location?->name ?? '—' }}</td>
                            <td class="px-4 py-2">{{ $person->checked_out_assets_count }}</td>
                            <td class="px-4 py-2">{{ $person->activated ? 'Active' : 'Inactive' }}</td>
                            <td class="px-4 py-2 text-right whitespace-nowrap">
                                @if ($person->trashed())
                                    <form method="POST" action="{{ route('people.restore', $person->id) }}" class="inline">@csrf<button class="text-green-600 hover:underline">Restore</button></form>
                                    <form method="POST" action="{{ route('people.force-delete', $person->id) }}" class="inline" onsubmit="return confirm('Permanently delete this person?')">@csrf @method('DELETE')<button class="text-red-600 hover:underline ml-2">Delete Forever</button></form>
                                @else
                                    <a href="{{ route('people.edit', $person) }}" class="text-[#3c8dbc] hover:underline">Edit</a>
                                @endif
                            </td>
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
