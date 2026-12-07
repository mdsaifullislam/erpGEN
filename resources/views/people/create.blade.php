<x-app-layout>
    @include('partials.page-header', ['title' => 'Create User'])
    <div class="bg-white rounded shadow-sm p-6 max-w-4xl">
        <form method="POST" enctype="multipart/form-data" action="{{ route('people.store') }}">
            @csrf
            @include('people._form')
            <div class="mt-6 flex gap-3">
                <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white px-5 py-2 rounded text-sm">Create User</button>
                <a href="{{ route('people.index') }}" class="px-3 py-2 text-sm text-gray-600 hover:underline">Cancel</a>
            </div>
        </form>
    </div>
</x-app-layout>
