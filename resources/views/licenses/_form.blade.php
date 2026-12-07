<div class="grid md:grid-cols-2 gap-4">
    @include('partials.input', ['name' => 'name', 'label' => 'License Name', 'value' => $license->name, 'required' => true])
    @include('partials.input', ['name' => 'seats', 'label' => 'Total Seats', 'type' => 'number', 'min' => '0', 'value' => $license->seats, 'required' => true])
    @include('partials.select', ['name' => 'manufacturer_id', 'label' => 'Manufacturer', 'options' => $manufacturers->pluck('name', 'id'), 'selected' => $license->manufacturer_id])
    @include('partials.select', ['name' => 'category_id', 'label' => 'Category', 'options' => $categories->pluck('name', 'id'), 'selected' => $license->category_id])
    @include('partials.select', ['name' => 'supplier_id', 'label' => 'Supplier', 'options' => $suppliers->pluck('name', 'id'), 'selected' => $license->supplier_id])
    @include('partials.select', ['name' => 'company_id', 'label' => 'Company', 'options' => $companies->pluck('name', 'id'), 'selected' => $license->company_id])
    @include('partials.input', ['name' => 'licensed_to_name', 'label' => 'Licensed To (Name)', 'value' => $license->licensed_to_name])
    @include('partials.input', ['name' => 'licensed_to_email', 'label' => 'Licensed To (Email)', 'type' => 'email', 'value' => $license->licensed_to_email])
    @include('partials.input', ['name' => 'purchase_date', 'label' => 'Purchase Date', 'type' => 'date', 'value' => $license->purchase_date?->format('Y-m-d')])
    @include('partials.input', ['name' => 'purchase_cost', 'label' => 'Purchase Cost', 'type' => 'number', 'step' => '0.01', 'min' => '0', 'value' => $license->purchase_cost])
    @include('partials.input', ['name' => 'expiration_date', 'label' => 'Expiration Date', 'type' => 'date', 'value' => $license->expiration_date?->format('Y-m-d')])
    @include('partials.input', ['name' => 'termination_date', 'label' => 'Termination Date', 'type' => 'date', 'value' => $license->termination_date?->format('Y-m-d')])
    <div class="md:col-span-2">
        @include('partials.textarea', ['name' => 'product_key', 'label' => 'Product Key', 'value' => $license->product_key, 'rows' => 2])
    </div>
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" name="reassignable" value="1" @checked(old('reassignable', $license->reassignable)) class="rounded border-gray-300"> Reassignable</label>
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" name="maintained" value="1" @checked(old('maintained', $license->maintained)) class="rounded border-gray-300"> Maintained</label>
    <div class="md:col-span-2">
        @include('partials.textarea', ['name' => 'notes', 'label' => 'Notes', 'value' => $license->notes])
    </div>
</div>
