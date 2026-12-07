import { getCurrentUser } from '@/lib/auth';
import { updateProfileAction, changePasswordAction } from '@/lib/actions/profile';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ saved?: string; pw_saved?: string; pw_error?: string }> }) {
  const me = await getCurrentUser();
  if (!me) return null;
  const sp = await searchParams;
  const pwErrors: Record<string, string> = {
    current: 'Current password is incorrect.',
    mismatch: 'New passwords do not match.',
    short: 'New password is too short.',
  };
  return (
    <div>
      <PageHeader title="My Profile" />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 max-w-5xl">
        <form action={updateProfileAction} className="card card-blue">
          <div className="card-header">Profile Details</div>
          <div className="card-body space-y-3">
            {sp.saved && <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2">Profile saved.</div>}
            <div><label className="label">Username</label><input className="input bg-gray-50" value={me.username} disabled /></div>
            <div><label className="label">Full Name</label><input name="name" className="input" defaultValue={me.name} required /></div>
            <div><label className="label">Email</label><input name="email" type="email" className="input" defaultValue={me.email} required /></div>
            <div><label className="label">Job Title</label><input name="jobTitle" className="input" defaultValue={me.jobTitle ?? ''} /></div>
            <div><label className="label">Phone</label><input name="phone" className="input" defaultValue={me.phone ?? ''} /></div>
            <div><label className="label">Avatar URL</label><input name="avatarUrl" type="url" className="input" defaultValue={me.avatarUrl ?? ''} /></div>
            <div className="text-sm text-gray-500">
              Role: <span className="font-medium capitalize">{me.role}</span>
              {me.department ? <> · Department: {me.department.name}</> : null}
              {me.location ? <> · Location: {me.location.name}</> : null}
              {me.company ? <> · Company: {me.company.name}</> : null}
            </div>
            <button className="btn btn-primary" type="submit">Save Profile</button>
          </div>
        </form>
        <form action={changePasswordAction} className="card">
          <div className="card-header">Change Password</div>
          <div className="card-body space-y-3">
            {sp.pw_saved && <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2">Password changed.</div>}
            {sp.pw_error && <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2">{pwErrors[sp.pw_error] ?? sp.pw_error}</div>}
            <div><label className="label">Current Password</label><input name="currentPassword" type="password" className="input" autoComplete="current-password" required /></div>
            <div><label className="label">New Password</label><input name="newPassword" type="password" className="input" autoComplete="new-password" required /></div>
            <div><label className="label">Confirm New Password</label><input name="confirmPassword" type="password" className="input" autoComplete="new-password" required /></div>
            <button className="btn btn-primary" type="submit">Change Password</button>
          </div>
        </form>
      </div>
    </div>
  );
}
