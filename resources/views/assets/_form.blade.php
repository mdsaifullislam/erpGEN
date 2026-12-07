<div class="grid md:grid-cols-2 gap-4">
    @include('partials.input', ['name' => 'name', 'label' => 'Asset Name', 'value' => $asset->name])
    @include('partials.input', ['name' => 'asset_tag', 'label' => 'Asset Tag', 'value' => $asset->asset_tag ?? $nextTag])
    @include('partials.input', ['name' => 'serial', 'label' => 'Serial Number', 'value' => $asset->serial])
    @include('partials.select', ['name' => 'model_id', 'label' => 'Asset Model', 'options' => $models->mapWithKeys(fn ($m) => [$m->id => $m->displayName()]), 'selected' => $asset->model_id])
    @include('partials.select', ['name' => 'status_id', 'label' => 'Status', 'options' => $statuses->pluck('name', 'id'), 'selected' => $asset->status_id])
    @include('partials.select', ['name' => 'location_id', 'label' => 'Default Location (Ready to Deploy)', 'options' => $locations->pluck('name', 'id'), 'selected' => $asset->location_id])
    @include('partials.select', ['name' => 'company_id', 'label' => 'Company', 'options' => $companies->pluck('name', 'id'), 'selected' => $asset->company_id])
    @include('partials.select', ['name' => 'supplier_id', 'label' => 'Supplier', 'options' => $suppliers->pluck('name', 'id'), 'selected' => $asset->supplier_id])
    @include('partials.input', ['name' => 'purchase_date', 'label' => 'Purchase Date', 'type' => 'date', 'value' => $asset->purchase_date?->format('Y-m-d')])
    @include('partials.input', ['name' => 'purchase_cost', 'label' => 'Purchase Cost', 'type' => 'number', 'step' => '0.01', 'min' => '0', 'value' => $asset->purchase_cost])
    @include('partials.input', ['name' => 'order_number', 'label' => 'Order Number', 'value' => $asset->order_number])
    @include('partials.input', ['name' => 'warranty_months', 'label' => 'Warranty (months)', 'type' => 'number', 'min' => '0', 'value' => $asset->warranty_months])
    @include('partials.input', ['name' => 'next_audit_date', 'label' => 'Next Audit Date', 'type' => 'date', 'value' => $asset->next_audit_date?->format('Y-m-d')])
    <div class="md:col-span-2">
        @include('partials.textarea', ['name' => 'notes', 'label' => 'Notes', 'value' => $asset->notes])
    </div>
</div>
