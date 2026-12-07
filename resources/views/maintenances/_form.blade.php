<div class="grid md:grid-cols-2 gap-4">
    @include('partials.select', ['name' => 'asset_id', 'label' => 'Asset', 'options' => $assets->mapWithKeys(fn ($a) => [$a->id => $a->asset_tag.' — '.($a->name ?? $a->model?->name)]), 'selected' => $maintenance->asset_id, 'required' => true])
    @include('partials.select', ['name' => 'maintenance_type_id', 'label' => 'Maintenance Type', 'options' => $maintenanceTypes->pluck('name', 'id'), 'selected' => $maintenance->maintenance_type_id, 'required' => true])
    @include('partials.input', ['name' => 'title', 'label' => 'Title', 'value' => $maintenance->title, 'required' => true])
    @include('partials.select', ['name' => 'supplier_id', 'label' => 'Supplier', 'options' => $suppliers->pluck('name', 'id'), 'selected' => $maintenance->supplier_id])
    @include('partials.input', ['name' => 'start_date', 'label' => 'Start Date', 'type' => 'date', 'value' => $maintenance->start_date?->format('Y-m-d')])
    @include('partials.input', ['name' => 'completion_date', 'label' => 'Completion Date', 'type' => 'date', 'value' => $maintenance->completion_date?->format('Y-m-d')])
    @include('partials.input', ['name' => 'cost', 'label' => 'Cost', 'type' => 'number', 'step' => '0.01', 'min' => '0', 'value' => $maintenance->cost])
    <div class="md:col-span-2">@include('partials.textarea', ['name' => 'notes', 'label' => 'Notes', 'value' => $maintenance->notes])</div>
</div>
