<div class="grid md:grid-cols-2 gap-4">
    @include('partials.input', ['name' => 'name', 'label' => 'Consumable Name', 'value' => $consumable->name, 'required' => true])
    @include('partials.input', ['name' => 'item_no', 'label' => 'Item No / SKU', 'value' => $consumable->item_no])
    @include('partials.input', ['name' => 'model_number', 'label' => 'Model Number', 'value' => $consumable->model_number])
    @include('partials.select', ['name' => 'category_id', 'label' => 'Category', 'options' => $categories->pluck('name', 'id'), 'selected' => $consumable->category_id])
    @include('partials.select', ['name' => 'manufacturer_id', 'label' => 'Manufacturer', 'options' => $manufacturers->pluck('name', 'id'), 'selected' => $consumable->manufacturer_id])
    @include('partials.select', ['name' => 'location_id', 'label' => 'Location', 'options' => $locations->pluck('name', 'id'), 'selected' => $consumable->location_id])
    @include('partials.select', ['name' => 'company_id', 'label' => 'Company', 'options' => $companies->pluck('name', 'id'), 'selected' => $consumable->company_id])
    @include('partials.input', ['name' => 'order_number', 'label' => 'Order Number', 'value' => $consumable->order_number])
    @include('partials.input', ['name' => 'qty', 'label' => 'Quantity Remaining', 'type' => 'number', 'min' => '0', 'value' => $consumable->qty, 'required' => true])
    @include('partials.input', ['name' => 'min_amt', 'label' => 'Min Quantity (low stock alert)', 'type' => 'number', 'min' => '0', 'value' => $consumable->min_amt])
    @include('partials.input', ['name' => 'purchase_date', 'label' => 'Purchase Date', 'type' => 'date', 'value' => $consumable->purchase_date?->format('Y-m-d')])
    @include('partials.input', ['name' => 'purchase_cost', 'label' => 'Purchase Cost (each)', 'type' => 'number', 'step' => '0.01', 'min' => '0', 'value' => $consumable->purchase_cost])
    <div class="md:col-span-2">@include('partials.textarea', ['name' => 'notes', 'label' => 'Notes', 'value' => $consumable->notes])</div>
    <div class="md:col-span-2">
        <label class="block text-sm font-medium text-gray-700 mb-1">Image</label>
        @if ($consumable->image)<img src="{{ asset('storage/'.$consumable->image) }}" class="h-16 rounded mb-2" alt="">@endif
        <input type="file" name="image" accept="image/*" class="w-full text-sm">
    </div>
</div>
