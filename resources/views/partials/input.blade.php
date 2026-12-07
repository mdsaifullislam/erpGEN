@php $value = old($name, $value ?? ''); @endphp
<div>
    <label for="{{ $name }}" class="block text-sm font-medium text-gray-700 mb-1">{{ $label }}@if(!empty($required)) <span class="text-red-500">*</span>@endif</label>
    <input id="{{ $name }}" name="{{ $name }}" type="{{ $type ?? 'text' }}" value="{{ $value }}" @if(!empty($required)) required @endif
        @isset($step) step="{{ $step }}" @endisset @isset($min) min="{{ $min }}" @endisset
        class="w-full rounded border-gray-300 shadow-sm focus:border-[#3c8dbc] focus:ring-[#3c8dbc] text-sm" />
    @error($name)<p class="text-red-600 text-xs mt-1">{{ $message }}</p>@enderror
</div>
