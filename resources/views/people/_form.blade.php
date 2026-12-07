<div class="grid md:grid-cols-2 gap-4">
    @include('partials.input', ['name' => 'name', 'label' => 'Full Name', 'value' => $person->name, 'required' => true])
    @include('partials.input', ['name' => 'username', 'label' => 'Username', 'value' => $person->username])
    @include('partials.input', ['name' => 'email', 'label' => 'Email', 'type' => 'email', 'value' => $person->email, 'required' => true])
    @include('partials.input', ['name' => 'password', 'label' => $person->exists ? 'Password (leave blank to keep)' : 'Password', 'type' => 'password', 'required' => ! $person->exists])
    @include('partials.input', ['name' => 'job_title', 'label' => 'Job Title', 'value' => $person->job_title])
    @include('partials.input', ['name' => 'employee_num', 'label' => 'Employee Number', 'value' => $person->employee_num])
    @include('partials.input', ['name' => 'phone', 'label' => 'Phone', 'value' => $person->phone])
    @include('partials.select', ['name' => 'role_id', 'label' => 'Role', 'options' => $roles->pluck('name', 'id'), 'selected' => $person->role_id])
    @include('partials.select', ['name' => 'department_id', 'label' => 'Department', 'options' => $departments->pluck('name', 'id'), 'selected' => $person->department_id])
    @include('partials.select', ['name' => 'location_id', 'label' => 'Location', 'options' => $locations->pluck('name', 'id'), 'selected' => $person->location_id])
    @include('partials.select', ['name' => 'company_id', 'label' => 'Company', 'options' => $companies->pluck('name', 'id'), 'selected' => $person->company_id])
    @include('partials.select', ['name' => 'manager_id', 'label' => 'Manager', 'options' => $managers->pluck('name', 'id'), 'selected' => $person->manager_id])
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" name="activated" value="1" @checked(old('activated', $person->activated ?? true)) class="rounded border-gray-300"> Activated (can log in)</label>
</div>
