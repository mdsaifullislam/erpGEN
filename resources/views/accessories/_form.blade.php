<div class="grid md:grid-cols-2 gap-4">
    @include('partials.input', ['name' => 'name', 'label' => 'Accessory Name', 'value' => $accessory->name, 'required' => true])
    @include('partials.input', ['name' => 'model_number', 'label' => 'Model Number', 'value' => $accessory->model_number])
    @include('partials.select', ['name' => 'category_id', 'label' => 'Category', 'options' => $categories->pluck('name', 'id'), 'selected' => $accessory->category_id])
    @include('partials.select', ['name' => 'manufacturer_id', 'label' => 'Manufacturer', 'options' => $manufacturers->pluck('name', 'id'), 'selected' => $accessory->manufacturer_id])
    @include('partials.select', ['name' => 'supplier_id', 'label' => 'Supplier', 'options' => $suppliers->pluck('name', 'id'), 'selected' => $accessory->supplier_id])
    @include('partials.select', ['name' => 'location_id', 'label' => 'Location', 'options' => $locations->pluck('name', 'id'), 'selected' => $accessory->location_id])
    @include('partials.select', ['name' => 'company_id', 'label' => 'Company', 'options' => $companies->pluck('name', 'id'), 'selected' => $accessory->company_id])
    @include('partials.input', ['name' => 'order_number', 'label' => 'Order Number', 'value' => $accessory->order_number])
    @include('partials.input', ['name' => 'qty', 'label' => 'Quantity', 'type' => 'number', 'min' => '0', 'value' => $accessory->qty, 'required' => true])
    @include('partials.input', ['name' => 'min_amt', 'label' => 'Min Quantity (low stock alert)', 'type' => 'number', 'min' => '0', 'value' => $accessory->min_amt])
    @include('partials.input', ['name' => 'purchase_date', 'label' => 'Purchase Date', 'type' => 'date', 'value' => $accessory->purchase_date?->format('Y-m-d')])
    @include('partials.input', ['name' => 'purchase_cost', 'label' => 'Purchase Cost (each)', 'type' => 'number', 'step' => '0.01', 'min' => '0', 'value' => $accessory->purchase_cost])
    <div class="md:col-span-2">@include('partials.textarea', ['name' => 'notes', 'label' => 'Notes', 'value' => $accessory->notes])</div>
    <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Image</label>
        @if ($accessory->image)<img src="{{ asset('storage/'.$accessory->image) }}" class="h-16 rounded mb-2" alt="">@endif
        <input type="file" name="image" accept="image/*" class="w-full text-sm">
    </div>
    <label class="flex items-center gap-2 text-sm self-end"><input type="checkbox" name="requestable" value="1" @checked(old('requestable', $accessory->requestable)) class="rounded border-gray-300"> Requestable</label>
</div>
