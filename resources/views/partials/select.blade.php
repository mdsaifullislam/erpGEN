@php $selected = old($name, $selected ?? ''); @endphp
<div>
    <label for="{{ $name }}" class="block text-sm font-medium text-gray-700 mb-1">{{ $label }}@if(!empty($required)) <span class="text-red-500">*</span>@endif</label>
    <select id="{{ $name }}" name="{{ $name }}" @if(!empty($required)) required @endif
        class="w-full rounded border-gray-300 shadow-sm focus:border-[#3c8dbc] focus:ring-[#3c8dbc] text-sm">
        <option value="">— Select —</option>
        @foreach($options as $optValue => $optLabel)
            <option value="{{ $optValue }}" @selected((string) $selected === (string) $optValue)>{{ $optLabel }}</option>
        @endforeach
    </select>
    @error($name)<p class="text-red-600 text-xs mt-1">{{ $message }}</p>@enderror
</div>
