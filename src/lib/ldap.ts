import { Client } from 'ldapts';
import { prisma } from './prisma';
import { getSettings } from './settings';
import { hashPassword } from './auth';
import { randomBytes } from 'crypto';

/**
 * LDAP login path (Snipe-IT style), feature-flagged OFF by default
 * (Admin → LDAP, ldap_enabled=1). Flow: service bind with the configured
 * bind DN → search for the user by the username field → re-bind as the
 * found entry with the supplied password. On success the local user is
 * found (or auto-created from the mapped attributes) and returned.
 * Any failure returns null so the caller falls back to local auth.
 */
export async function ldapAuthenticate(username: string, password: string) {
  const s = await getSettings().catch(() => ({} as Record<string, string>));
  if (s.ldap_enabled !== '1' || !s.ldap_server || !s.ldap_base_dn) return null;
  const url = `ldap://${s.ldap_server}:${parseInt(s.ldap_port || '389', 10) || 389}`;
  const client = new Client({ url, timeout: 5000, connectTimeout: 5000 });
  try {
    if (s.ldap_bind_dn) await client.bind(s.ldap_bind_dn, s.ldap_bind_pw || '');
    const userField = s.ldap_username_field || 'sAMAccountName';
    const filter = s.ldap_filter
      ? `(&(${userField}=${escapeFilter(username)})${s.ldap_filter})`
      : `(${userField}=${escapeFilter(username)})`;
    const { searchEntries } = await client.search(s.ldap_base_dn, { scope: 'sub', filter });
    if (!searchEntries.length) return null;
    const entry = searchEntries[0] as unknown as Record<string, unknown>;
    const dn = String(entry.dn ?? '');
    if (!dn) return null;
    // Verify the user's own credentials by binding as them.
    const userClient = new Client({ url, timeout: 5000, connectTimeout: 5000 });
    try {
      await userClient.bind(dn, password);
    } finally {
      await userClient.unbind().catch(() => undefined);
    }
    const str = (k: string) => {
      const v = entry[k];
      return Array.isArray(v) ? String(v[0] ?? '') : v != null ? String(v) : '';
    };
    const email = str(s.ldap_email_field || 'mail') || `${username}@ldap.local`;
    const first = str(s.ldap_firstname_field || 'givenName');
    const last = str(s.ldap_lastname_field || 'sn');
    const name = `${first} ${last}`.trim() || username;
    let user = await prisma.user.findFirst({ where: { deletedAt: null, OR: [{ username }, { email }] } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          username, email, name,
          passwordHash: await hashPassword(randomBytes(24).toString('hex')),
          role: 'user', activated: true,
          jobTitle: str(s.ldap_title_field || 'title') || null,
          phone: str(s.ldap_phone_field || 'telephoneNumber') || null,
          employeeNum: str(s.ldap_empno_field || 'employeeNumber') || null,
        },
      });
    }
    return user;
  } catch (e) {
    console.error('[ldap] authentication failed:', e instanceof Error ? e.message : e);
    return null;
  } finally {
    await client.unbind().catch(() => undefined);
  }
}

function escapeFilter(v: string): string {
  return v.replace(/[\\*()]/g, (c) => `\\${c.charCodeAt(0).toString(16)}`);
}

/** Admin "Test LDAP Login" — binds with the service account and searches for a username. */
export async function ldapTestSearch(username: string): Promise<{ ok: boolean; message: string }> {
  const s = await getSettings().catch(() => ({} as Record<string, string>));
  if (!s.ldap_server || !s.ldap_base_dn) return { ok: false, message: 'LDAP server / base DN not configured.' };
  const url = `ldap://${s.ldap_server}:${parseInt(s.ldap_port || '389', 10) || 389}`;
  const client = new Client({ url, timeout: 5000, connectTimeout: 5000 });
  try {
    if (s.ldap_bind_dn) await client.bind(s.ldap_bind_dn, s.ldap_bind_pw || '');
    else await client.bind('', '');
    const userField = s.ldap_username_field || 'sAMAccountName';
    const { searchEntries } = await client.search(s.ldap_base_dn, {
      scope: 'sub', filter: `(${userField}=${escapeFilter(username)})`,
    });
    return searchEntries.length
      ? { ok: true, message: `Found ${searchEntries.length} entr${searchEntries.length === 1 ? 'y' : 'ies'} for ${username}.` }
      : { ok: false, message: `No entry found for ${username}.` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  } finally {
    await client.unbind().catch(() => undefined);
  }
}
