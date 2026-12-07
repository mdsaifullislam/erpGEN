'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '../prisma';
import { getCurrentUser, hashPassword, verifyPassword } from '../auth';
import { logAction } from '../log';
import { getSettings, passwordPolicyError } from '../settings';
import { str } from '../utils';

export async function updateProfileAction(formData: FormData) {
  const me = await getCurrentUser();
  if (!me) throw new Error('Unauthorized');
  const email = str(formData.get('email'));
  if (email && email !== me.email) {
    const clash = await prisma.user.findFirst({ where: { email, id: { not: me.id } } });
    if (clash) throw new Error('That email is already in use');
  }
  await prisma.user.update({
    where: { id: me.id },
    data: {
      name: str(formData.get('name')) ?? me.name,
      email: email ?? me.email,
      jobTitle: str(formData.get('jobTitle')),
      phone: str(formData.get('phone')),
      avatarUrl: str(formData.get('avatarUrl')),
      language: str(formData.get('language')),
      darkMode: formData.get('darkMode') === 'on',
    },
  });
  await logAction({ userId: me.id, actionType: 'update', itemType: 'User', itemId: me.id, itemLabel: me.name, note: 'Profile updated' });
  revalidatePath('/account/profile');
  redirect('/account/profile?saved=1');
}

export async function changePasswordAction(formData: FormData) {
  const me = await getCurrentUser();
  if (!me) throw new Error('Unauthorized');
  const current = String(formData.get('currentPassword') ?? '');
  const next = String(formData.get('newPassword') ?? '');
  const confirm = String(formData.get('confirmPassword') ?? '');
  if (!(await verifyPassword(current, me.passwordHash))) {
    redirect('/account/profile?pw_error=current');
  }
  if (next !== confirm) redirect('/account/profile?pw_error=mismatch');
  const settings = await getSettings().catch(() => ({} as Record<string, string>));
  const policyError = passwordPolicyError(next, settings);
  if (policyError) redirect(`/account/profile?pw_error=${encodeURIComponent(policyError)}`);
  await prisma.user.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(next) } });
  await logAction({ userId: me.id, actionType: 'update', itemType: 'User', itemId: me.id, itemLabel: me.name, note: 'Password changed' });
  redirect('/account/profile?pw_saved=1');
}
