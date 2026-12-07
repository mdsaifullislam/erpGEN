<x-app-layout>
    @include('partials.page-header', ['title' => 'Permission Groups', 'action' => route('groups.create'), 'actionLabel' => 'Create New Group'])
    <div class="bg-white rounded shadow-sm">
        <table class="min-w-full text-sm">
            <thead class="bg-gray-50 text-left text-gray-500 uppercase text-xs">
                <tr><th class="px-4 py-3">Name</th><th class="px-4 py-3">Permissions</th><th class="px-4 py-3">Users</th><th class="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody class="divide-y">
                @forelse ($groups as $group)
                    <tr>
                        <td class="px-4 py-2 font-medium">{{ $group->name }}</td>
                        <td class="px-4 py-2 text-gray-500">{{ in_array('*', $group->permissions ?? []) ? 'All permissions' : count($group->permissions ?? []).' permissions' }}</td>
                        <td class="px-4 py-2">{{ $group->users_count }}</td>
                        <td class="px-4 py-2 text-right whitespace-nowrap">
                            <a href="{{ route('groups.edit', $group) }}" class="text-[#3c8dbc] hover:underline">Edit</a>
                            @include('partials.delete-form', ['action' => route('groups.destroy', $group)])
                        </td>
                    </tr>
                @empty
                    <tr><td colspan="4" class="px-4 py-8 text-center text-gray-400">No groups yet.</td></tr>
                @endforelse
            </tbody>
        </table>
        <div class="p-4">{{ $groups->links() }}</div>
    </div>
</x-app-layout>
