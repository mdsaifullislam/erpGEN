import { getCurrentUser } from '@/lib/auth';
import Link from 'next/link';
import { updateProfileAction, changePasswordAction } from '@/lib/actions/profile';
import { emailAssignedListAction } from '@/lib/actions/modules';
import PageHeader from '@/components/PageHeader';

export const dynamic = 'force-dynamic';

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ saved?: string; pw_saved?: string; pw_error?: string }> }) {
  const me = await getCurrentUser();
  if (!me) return null;
  const sp = await searchParams as { saved?: string; pw_saved?: string; pw_error?: string; emailed?: string };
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
            <div><label className="label">Language</label>
              <select name="language" className="input" defaultValue={me.language ?? 'en-US'}>
                {['en-US', 'en-GB', 'bn-BD', 'de-DE', 'es-ES', 'fr-FR', 'ar-SA', 'zh-CN', 'ja-JP', 'pt-BR'].map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
              <p className="text-xs text-gray-400 mt-1">Stored as your display-language preference.</p>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <input type="checkbox" name="darkMode" className="h-4 w-4" defaultChecked={!!me.darkMode} /> Dark Mode
            </label>
            <div className="text-sm text-gray-500">
              Role: <span className="font-medium capitalize">{me.role}</span>
              {me.department ? <> · Department: {me.department.name}</> : null}
              {me.location ? <> · Location: {me.location.name}</> : null}
              {me.company ? <> · Company: {me.company.name}</> : null}
            </div>
            <button className="btn btn-primary" type="submit">Save Profile</button>
          </div>
        </form>
        <div className="card">
          <div className="card-header">My Assigned Items</div>
          <div className="card-body space-y-3 text-sm">
            {sp.emailed && <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded px-3 py-2">Your assigned-items list was emailed to {me.email} (logged if SMTP is not configured).</div>}
            <p className="text-gray-500">Print or email yourself a list of every asset, license, accessory and consumable currently assigned to you.</p>
            <div className="flex gap-2">
              <Link href="/account/assigned" className="btn btn-default">🖨️ Print All Assigned</Link>
              <form action={emailAssignedListAction}><button className="btn btn-primary" type="submit">✉️ Email List of All Assigned</button></form>
            </div>
          </div>
        </div>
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
