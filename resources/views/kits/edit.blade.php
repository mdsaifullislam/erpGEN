<x-app-layout>
    @include('partials.page-header', ['title' => 'Edit Kit — '.$kit->name])
    <div class="bg-white rounded shadow-sm p-6 max-w-5xl">
        <form method="POST" action="{{ route('kits.update', $kit) }}">
            @csrf
            @method('PUT')
            @include('kits._form')
            <div class="mt-6 flex gap-3 items-center">
                <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white px-5 py-2 rounded text-sm">Save Changes</button>
                <a href="{{ route('kits.show', $kit) }}" class="px-3 py-2 text-sm text-gray-600 hover:underline">Cancel</a>
                @include('partials.delete-form', ['action' => route('kits.destroy', $kit)])
            </div>
        </form>
    </div>
</x-app-layout>
