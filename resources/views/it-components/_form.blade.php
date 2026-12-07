<div class="grid md:grid-cols-2 gap-4">
    @include('partials.input', ['name' => 'name', 'label' => 'Component Name', 'value' => $item->name, 'required' => true])
    @include('partials.input', ['name' => 'serial', 'label' => 'Serial Number', 'value' => $item->serial])
    @include('partials.select', ['name' => 'category_id', 'label' => 'Category', 'options' => $categories->pluck('name', 'id'), 'selected' => $item->category_id])
    @include('partials.select', ['name' => 'location_id', 'label' => 'Location', 'options' => $locations->pluck('name', 'id'), 'selected' => $item->location_id])
    @include('partials.select', ['name' => 'company_id', 'label' => 'Company', 'options' => $companies->pluck('name', 'id'), 'selected' => $item->company_id])
    @include('partials.input', ['name' => 'order_number', 'label' => 'Order Number', 'value' => $item->order_number])
    @include('partials.input', ['name' => 'qty', 'label' => 'Quantity', 'type' => 'number', 'min' => '0', 'value' => $item->qty, 'required' => true])
    @include('partials.input', ['name' => 'min_amt', 'label' => 'Min Quantity (low stock alert)', 'type' => 'number', 'min' => '0', 'value' => $item->min_amt])
    @include('partials.input', ['name' => 'purchase_date', 'label' => 'Purchase Date', 'type' => 'date', 'value' => $item->purchase_date?->format('Y-m-d')])
    @include('partials.input', ['name' => 'purchase_cost', 'label' => 'Purchase Cost (each)', 'type' => 'number', 'step' => '0.01', 'min' => '0', 'value' => $item->purchase_cost])
    <div class="md:col-span-2">@include('partials.textarea', ['name' => 'notes', 'label' => 'Notes', 'value' => $item->notes])</div>
</div>
