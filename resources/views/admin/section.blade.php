<x-app-layout>
    @include('partials.page-header', ['title' => $cfg['title']])
    <div class="bg-white rounded shadow-sm p-6 max-w-3xl">
        <p class="text-sm text-gray-500 mb-5">{{ $cfg['description'] }}</p>
        <form method="POST" enctype="multipart/form-data" action="{{ route('admin.section.update', $section) }}" class="space-y-4">
            @csrf
            @foreach ($cfg['fields'] as $key => $field)
                @if ($field['type'] === 'checkbox')
                    <label class="flex items-center gap-2 text-sm"><input type="checkbox" name="{{ $key }}" value="1" @checked((string) ($values[$key] ?? '') === '1') class="rounded border-gray-300"> {{ $field['label'] }}</label>
                @elseif ($field['type'] === 'file')
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">{{ $field['label'] }}</label>
                        @if ($values[$key])<img src="{{ asset('storage/'.$values[$key]) }}" class="h-14 mb-2" alt="">@endif
                        <input type="file" name="{{ $key }}" accept="image/*" class="w-full text-sm">
                    </div>
                @elseif ($field['type'] === 'textarea')
                    @include('partials.textarea', ['name' => $key, 'label' => $field['label'], 'value' => $values[$key]])
                @else
                    @include('partials.input', ['name' => $key, 'label' => $field['label'], 'type' => $field['type'] === 'number' ? 'number' : ($field['type'] === 'email' ? 'email' : 'text'), 'value' => $values[$key]])
                @endif
            @endforeach
            <div class="pt-2 flex gap-3">
                <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white px-5 py-2 rounded text-sm">Save Settings</button>
                <a href="{{ route('admin.index') }}" class="px-3 py-2 text-sm text-gray-600 hover:underline">Back to Admin Settings</a>
            </div>
        </form>
    </div>
</x-app-layout>
