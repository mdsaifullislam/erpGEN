<x-app-layout>
    @include('partials.page-header', ['title' => 'Create Accessory'])
    <div class="bg-white rounded shadow-sm p-6 max-w-4xl">
        <form method="POST" enctype="multipart/form-data" action="{{ route('accessories.store') }}">
            @csrf
            @include('accessories._form')
            <div class="mt-6 flex gap-3">
                <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white px-5 py-2 rounded text-sm">Create Accessory</button>
                <a href="{{ route('accessories.index') }}" class="px-3 py-2 text-sm text-gray-600 hover:underline">Cancel</a>
            </div>
        </form>
    </div>
</x-app-layout>
