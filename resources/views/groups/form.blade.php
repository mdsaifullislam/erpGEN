<x-app-layout>
    @include('partials.page-header', ['title' => ($group->exists ? 'Edit Group' : 'Create Group')])
    <div class="bg-white rounded shadow-sm p-6 max-w-4xl">
        <form method="POST" action="{{ $group->exists ? route('groups.update', $group) : route('groups.store') }}">
            @csrf
            @if ($group->exists) @method('PUT') @endif
            @include('partials.input', ['name' => 'name', 'label' => 'Group Name', 'value' => $group->name, 'required' => true])
            <label class="flex items-center gap-2 text-sm mt-4 font-medium"><input type="checkbox" name="permissions[]" value="*" @checked(in_array('*', $group->permissions ?? [])) class="rounded border-gray-300"> All permissions (super group)</label>
            <h3 class="font-semibold text-gray-700 mt-6 mb-2">Permissions</h3>
            <div class="grid md:grid-cols-3 gap-2">
                @foreach ($permissions as $perm)
                    <label class="flex items-center gap-2 text-sm"><input type="checkbox" name="permissions[]" value="{{ $perm }}" @checked(in_array($perm, $group->permissions ?? [])) class="rounded border-gray-300"> {{ $perm }}</label>
                @endforeach
            </div>
            <div class="mt-6 flex gap-3">
                <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white px-5 py-2 rounded text-sm">{{ $group->exists ? 'Save Changes' : 'Create Group' }}</button>
                <a href="{{ route('groups.index') }}" class="px-3 py-2 text-sm text-gray-600 hover:underline">Cancel</a>
            </div>
        </form>
    </div>
</x-app-layout>
