<x-app-layout>
    @include('partials.page-header', ['title' => ($item->exists ? 'Edit ' : 'Create ').rtrim($cfg['label'], 's')])
    <div class="bg-white rounded shadow-sm p-6 max-w-3xl">
        <form method="POST" action="{{ $item->exists ? route('settings.update', [$entity, $item->id]) : route('settings.store', $entity) }}">
            @csrf
            @if ($item->exists) @method('PUT') @endif
            <div class="grid md:grid-cols-2 gap-4">
                @foreach ($cfg['fields'] as $name => $field)
                    @if ($field['type'] === 'select')
                        @include('partials.select', ['name' => $name, 'label' => $field['label'], 'options' => $options[$name] ?? [], 'selected' => $item->{$name}, 'required' => $field['required'] ?? false])
                    @elseif ($field['type'] === 'textarea')
                        <div class="md:col-span-2">@include('partials.textarea', ['name' => $name, 'label' => $field['label'], 'value' => $item->{$name}])</div>
                    @elseif ($field['type'] === 'color')
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">{{ $field['label'] }}</label>
                            <input type="color" name="{{ $name }}" value="{{ old($name, $item->{$name} ?? '#3c8dbc') }}" class="h-10 w-20 rounded border-gray-300">
                        </div>
                    @elseif ($field['type'] === 'number')
                        @include('partials.input', ['name' => $name, 'label' => $field['label'], 'type' => 'number', 'min' => '0', 'value' => $item->{$name}, 'required' => $field['required'] ?? false])
                    @else
                        @include('partials.input', ['name' => $name, 'label' => $field['label'], 'type' => $field['type'] === 'email' ? 'email' : 'text', 'value' => $item->{$name}, 'required' => $field['required'] ?? false])
                    @endif
                @endforeach
            </div>
            <div class="mt-6 flex gap-3">
                <button class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white px-5 py-2 rounded text-sm">{{ $item->exists ? 'Save Changes' : 'Create' }}</button>
                <a href="{{ route('settings.index', $entity) }}" class="px-3 py-2 text-sm text-gray-600 hover:underline">Cancel</a>
            </div>
        </form>
    </div>
</x-app-layout>
