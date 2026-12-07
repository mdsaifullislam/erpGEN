@if($status)
    <span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold text-white" style="background-color: {{ $status->color }}">{{ $status->name }}</span>
@else
    <span class="text-gray-400 text-xs">—</span>
@endif
