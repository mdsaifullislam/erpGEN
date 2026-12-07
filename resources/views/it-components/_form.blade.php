<div class="grid md:grid-cols-2 gap-4">
    @include('partials.input', ['name' => 'name', 'label' => 'Component Name', 'value' => $component->name, 'required' => true])
    @include('partials.input', ['name' => 'serial', 'label' => 'Serial Number', 'value' => $component->serial])
    @include('partials.select', ['name' => 'category_id', 'label' => 'Category', 'options' => $categories->pluck('name', 'id'), 'selected' => $component->category_id])
    @include('partials.select', ['name' => 'location_id', 'label' => 'Location', 'options' => $locations->pluck('name', 'id'), 'selected' => $component->location_id])
    @include('partials.select', ['name' => 'company_id', 'label' => 'Company', 'options' => $companies->pluck('name', 'id'), 'selected' => $component->company_id])
    @include('partials.input', ['name' => 'order_number', 'label' => 'Order Number', 'value' => $component->order_number])
    @include('partials.input', ['name' => 'qty', 'label' => 'Quantity', 'type' => 'number', 'min' => '0', 'value' => $component->qty, 'required' => true])
    @include('partials.input', ['name' => 'min_amt', 'label' => 'Min Quantity (low stock alert)', 'type' => 'number', 'min' => '0', 'value' => $component->min_amt])
    @include('partials.input', ['name' => 'purchase_date', 'label' => 'Purchase Date', 'type' => 'date', 'value' => $component->purchase_date?->format('Y-m-d')])
    @include('partials.input', ['name' => 'purchase_cost', 'label' => 'Purchase Cost (each)', 'type' => 'number', 'step' => '0.01', 'min' => '0', 'value' => $component->purchase_cost])
    <div class="md:col-span-2">@include('partials.textarea', ['name' => 'notes', 'label' => 'Notes', 'value' => $component->notes])</div>
</div>
