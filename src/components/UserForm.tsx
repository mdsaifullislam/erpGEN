import { fmtDate } from '@/lib/utils';
import DuplicateHint from './DuplicateHint';

export interface SimpleOpt { value: string; label: string }

export default function UserForm({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  user, departments, locations, companies, managers, groups, action, cancelHref,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  user?: any;
  departments: SimpleOpt[]; locations: SimpleOpt[]; companies: SimpleOpt[]; managers: SimpleOpt[];
  groups: { id: number; name: string }[];
  action: (formData: FormData) => Promise<void>;
  cancelHref: string;
}) {
  const userGroupIds: number[] = (user?.groups ?? []).map((g: { groupId: number }) => g.groupId);
  return (
    <form action={action} className="card card-blue">
      <div className="card-body grid grid-cols-1 md:grid-cols-2 gap-4">
        <div><label className="label">Full Name *</label><input name="name" className="input" required defaultValue={user?.name ?? ''} /></div>
        <div><label className="label">Username *</label><input name="username" className="input" required defaultValue={user?.username ?? ''} /><DuplicateHint kind="username" fieldName="username" excludeId={user?.id} label="This username" level="error" /></div>
        <div><label className="label">Email *</label><input name="email" type="email" className="input" required defaultValue={user?.email ?? ''} /><DuplicateHint kind="email" fieldName="email" excludeId={user?.id} label="This email" level="error" /></div>
        <div><label className="label">{user ? 'Password (blank = keep)' : 'Password *'}</label><input name="password" type="password" className="input" required={!user} /></div>
        <div><label className="label">Role</label>
          <select name="role" className="input" defaultValue={user?.role ?? 'user'}>
            <option value="user">User</option>
            <option value="admin">Admin</option>
            <option value="superadmin">Superadmin</option>
          </select></div>
        <div><label className="label">Job Title</label><input name="jobTitle" className="input" defaultValue={user?.jobTitle ?? ''} /></div>
        <div><label className="label">Phone</label><input name="phone" className="input" defaultValue={user?.phone ?? ''} /></div>
        <div><label className="label">Employee No.</label><input name="employeeNum" className="input" defaultValue={user?.employeeNum ?? ''} /></div>
        <div><label className="label">Display Name</label><input name="displayName" className="input" defaultValue={user?.displayName ?? ''} /></div>
        <div><label className="label">Start Date</label><input name="startDate" type="date" className="input" defaultValue={user?.startDate ? fmtDate(user.startDate) : ''} /></div>
        <div><label className="label">End Date (offboarding)</label><input name="endDate" type="date" className="input" defaultValue={user?.endDate ? fmtDate(user.endDate) : ''} /></div>
        <div><label className="label">Department</label>
          <select name="departmentId" className="input" defaultValue={user?.departmentId ? String(user.departmentId) : ''}>
            <option value="">— None —</option>
            {departments.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select></div>
        <div><label className="label">Location</label>
          <select name="locationId" className="input" defaultValue={user?.locationId ? String(user.locationId) : ''}>
            <option value="">— None —</option>
            {locations.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select></div>
        <div><label className="label">Company</label>
          <select name="companyId" className="input" defaultValue={user?.companyId ? String(user.companyId) : ''}>
            <option value="">— None —</option>
            {companies.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select></div>
        <div><label className="label">Manager</label>
          <select name="managerId" className="input" defaultValue={user?.managerId ? String(user.managerId) : ''}>
            <option value="">— None —</option>
            {managers.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select></div>
        <div><label className="label">Avatar URL</label><input name="avatarUrl" type="url" className="input" defaultValue={user?.avatarUrl ?? ''} /></div>
        <label className="flex items-center gap-2 text-sm font-medium text-gray-700 pt-6">
          <input type="checkbox" name="activated" className="h-4 w-4" defaultChecked={user ? !!user.activated : true} /> Activated (login enabled)
        </label>
        <label className="flex items-center gap-2 text-sm font-medium text-gray-700 pt-6">
          <input type="checkbox" name="vip" className="h-4 w-4" defaultChecked={!!user?.vip} /> VIP
        </label>
        <label className="flex items-center gap-2 text-sm font-medium text-gray-700 pt-6">
          <input type="checkbox" name="remote" className="h-4 w-4" defaultChecked={!!user?.remote} /> Remote worker
        </label>
        <label className="flex items-center gap-2 text-sm font-medium text-gray-700 pt-6">
          <input type="checkbox" name="autoAssignLicenses" className="h-4 w-4" defaultChecked={!!user?.autoAssignLicenses} /> Auto-assign licenses
        </label>
        <div className="md:col-span-2">
          <span className="label">Groups</span>
          <div className="flex flex-wrap gap-3 border rounded p-3">
            {groups.map((g) => (
              <label key={g.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="groupIds" value={g.id} defaultChecked={userGroupIds.includes(g.id)} className="h-4 w-4" />
                {g.name}
              </label>
            ))}
            {groups.length === 0 && <span className="text-sm text-gray-400">No groups defined yet.</span>}
          </div>
        </div>
        <div className="md:col-span-2"><label className="label">Notes</label><textarea name="notes" className="input" rows={2} defaultValue={user?.notes ?? ''} /></div>
      </div>
      <div className="px-4 py-3 border-t flex gap-2">
        <button type="submit" className="btn btn-primary">Save</button>
        <a href={cancelHref} className="btn btn-default">Cancel</a>
      </div>
    </form>
  );
}
