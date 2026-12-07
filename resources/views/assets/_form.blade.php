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
    <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Asset Image</label>
        @if ($asset->image)<img src="{{ asset('storage/'.$asset->image) }}" class="h-16 rounded mb-2" alt="">@endif
        <input type="file" name="image" accept="image/*" class="w-full text-sm">
    </div>
    <label class="flex items-center gap-2 text-sm self-end"><input type="checkbox" name="requestable" value="1" @checked(old('requestable', $asset->requestable)) class="rounded border-gray-300"> Requestable (users can request this asset)</label>
</div>

@if (isset($customFields) && $customFields->count())
    <h3 class="font-semibold text-gray-700 mt-6 mb-3">Custom Fields</h3>
    <div class="grid md:grid-cols-2 gap-4">
        @foreach ($customFields as $field)
            @php $cfValue = $asset->exists ? $asset->customFieldValue($field) : null; @endphp
            <div @if($field->element === 'textarea') class="md:col-span-2" @endif>
                <label class="block text-sm font-medium text-gray-700 mb-1">{{ $field->name }} @if($field->fieldset)<span class="text-gray-400 text-xs">({{ $field->fieldset->name }})</span>@endif</label>
                @if ($field->element === 'select')
                    <select name="custom_fields[{{ $field->id }}]" class="w-full rounded border-gray-300 shadow-sm text-sm">
                        <option value="">— Select —</option>
                        @foreach ($field->options() as $opt)<option value="{{ $opt }}" @selected($cfValue === $opt)>{{ $opt }}</option>@endforeach
                    </select>
                @elseif ($field->element === 'textarea')
                    <textarea name="custom_fields[{{ $field->id }}]" rows="3" class="w-full rounded border-gray-300 shadow-sm text-sm">{{ old('custom_fields.'.$field->id, $cfValue) }}</textarea>
                @elseif ($field->element === 'checkbox')
                    <input type="checkbox" name="custom_fields[{{ $field->id }}]" value="1" @checked($cfValue) class="rounded border-gray-300">
                @elseif ($field->element === 'date')
                    <input type="date" name="custom_fields[{{ $field->id }}]" value="{{ old('custom_fields.'.$field->id, $cfValue) }}" class="w-full rounded border-gray-300 shadow-sm text-sm">
                @else
                    <input type="text" name="custom_fields[{{ $field->id }}]" value="{{ old('custom_fields.'.$field->id, $cfValue) }}" class="w-full rounded border-gray-300 shadow-sm text-sm">
                @endif
                @if ($field->help_text)<p class="text-xs text-gray-400 mt-1">{{ $field->help_text }}</p>@endif
            </div>
        @endforeach
    </div>
@endif
