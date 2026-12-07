<x-app-layout>
    @include('partials.page-header', ['title' => 'Edit Consumable — '.$consumable->name])
    <div class="bg-white rounded shadow-sm p-6 max-w-4xl">
        <form method="POST" enctype="multipart/form-data" action="{{ route('consumables.update', $consumable) }}">
            @csrf
            @method('PUT')
            @include('consumables._form')
            <div class="mt-6 flex gap-3 items-center">
                <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white px-5 py-2 rounded text-sm">Save Changes</button>
                <a href="{{ route('consumables.show', $consumable) }}" class="px-3 py-2 text-sm text-gray-600 hover:underline">Cancel</a>
                @include('partials.delete-form', ['action' => route('consumables.destroy', $consumable)])
            </div>
        </form>
    </div>
</x-app-layout>
