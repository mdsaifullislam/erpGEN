<div>
    <label for="{{ $name }}" class="block text-sm font-medium text-gray-700 mb-1">{{ $label }}</label>
    <textarea id="{{ $name }}" name="{{ $name }}" rows="{{ $rows ?? 3 }}"
        class="w-full rounded border-gray-300 shadow-sm focus:border-[#3c8dbc] focus:ring-[#3c8dbc] text-sm">{{ old($name, $value ?? '') }}</textarea>
    @error($name)<p class="text-red-600 text-xs mt-1">{{ $message }}</p>@enderror
</div>
