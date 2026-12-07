<div class="flex flex-wrap items-center justify-between gap-3 mb-4">
    <h1 class="text-2xl font-semibold text-gray-800">{{ $title }}</h1>
    @isset($action)
        <a href="{{ $action }}" class="bg-[#3c8dbc] hover:bg-[#367fa9] text-white text-sm px-4 py-2 rounded shadow-sm">{{ $actionLabel ?? 'Create New' }}</a>
    @endisset
</div>
