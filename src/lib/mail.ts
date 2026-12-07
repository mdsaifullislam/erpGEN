import nodemailer from 'nodemailer';
import { headers } from 'next/headers';
import { getSettings } from './settings';

/**
 * Email + webhook notifications.
 *
 * SMTP config resolution order: SMTP_* environment variables win, then the
 * values saved on the Admin → Notifications settings page. When no SMTP host
 * is configured anywhere, sendMail() is a silent no-op (logs to the server
 * console) so the app works exactly as before.
 */

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
  secure: boolean;
}

export async function getSmtpConfig(): Promise<SmtpConfig | null> {
  const s = await getSettings().catch(() => ({} as Record<string, string>));
  const host = process.env.SMTP_HOST || s.smtp_host || '';
  if (!host) return null;
  const portRaw = process.env.SMTP_PORT || s.smtp_port || '587';
  const secureRaw = process.env.SMTP_SECURE ?? s.smtp_secure ?? '0';
  return {
    host,
    port: parseInt(portRaw, 10) || 587,
    user: process.env.SMTP_USER || s.smtp_user || '',
    pass: process.env.SMTP_PASS || s.smtp_pass || '',
    from: process.env.SMTP_FROM || s.smtp_from || process.env.SMTP_USER || s.smtp_user || 'no-reply@localhost',
    secure: secureRaw === '1' || secureRaw === 'true',
  };
}

export async function isMailConfigured(): Promise<boolean> {
  return (await getSmtpConfig()) !== null;
}

export async function sendMail(opts: { to: string | string[]; subject: string; text: string }): Promise<boolean> {
  const cfg = await getSmtpConfig();
  const recipients = (Array.isArray(opts.to) ? opts.to : [opts.to]).filter(Boolean);
  if (recipients.length === 0) return false;
  if (!cfg) {
    console.log(`[mail:disabled] to=${recipients.join(',')} subject="${opts.subject}" (SMTP not configured — not sent)\n${opts.text}`);
    return false;
  }
  try {
    const transport = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
    });
    await transport.sendMail({ from: cfg.from, to: recipients, subject: opts.subject, text: opts.text });
    return true;
  } catch (e) {
    console.error('[mail:error] failed to send:', e instanceof Error ? e.message : e);
    return false;
  }
}

/** Absolute base URL of the app for links in emails (APP_URL env wins). */
export async function getBaseUrl(): Promise<string> {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  try {
    const h = await headers();
    const host = h.get('x-forwarded-host') ?? h.get('host');
    if (host) {
      const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
      return `${proto}://${host}`;
    }
  } catch {
    // not in a request context
  }
  return '';
}

/* ---------------- Notification helpers (respect settings toggles) ---------------- */

async function flagEnabled(key: string): Promise<boolean> {
  const s = await getSettings().catch(() => ({} as Record<string, string>));
  return s[key] !== '0';
}

export async function notifyCheckout(opts: {
  toEmail?: string | null;
  itemLabel: string;
  targetName?: string | null;
  needsAcceptance?: boolean;
  note?: string | null;
  extraLines?: string[];
}) {
  if (!opts.toEmail) return;
  if (!(await flagEnabled('checkout_notification'))) return;
  const base = await getBaseUrl();
  const lines = [
    `Hello ${opts.targetName ?? ''},`,
    '',
    `The following item has been checked out to you: ${opts.itemLabel}.`,
  ];
  if (opts.needsAcceptance) {
    lines.push('', 'This item requires your acceptance. Please sign in and review it under "Unaccepted Items":');
    lines.push(base ? `${base}/account/accept` : '/account/accept');
  }
  if (opts.note) lines.push('', `Note: ${opts.note}`);
  if (opts.extraLines?.length) lines.push('', ...opts.extraLines);
  await sendMail({ to: opts.toEmail, subject: `Checkout: ${opts.itemLabel}`, text: lines.join('\n') });
}

export async function notifyCheckin(opts: { toEmail?: string | null; itemLabel: string; targetName?: string | null }) {
  if (!opts.toEmail) return;
  if (!(await flagEnabled('checkin_notification'))) return;
  await sendMail({
    to: opts.toEmail,
    subject: `Checkin: ${opts.itemLabel}`,
    text: `Hello ${opts.targetName ?? ''},\n\nThe following item has been checked in: ${opts.itemLabel}.\nThank you.`,
  });
}

export async function notifyAcceptanceResult(opts: { assetLabel: string; userName: string; accepted: boolean }) {
  const s = await getSettings().catch(() => ({} as Record<string, string>));
  const recipients: string[] = [];
  if (s.alert_email) recipients.push(s.alert_email);
  // Admin CC: copy acceptance results to the configured admin address.
  if (s.admin_cc_email && (s.admin_cc_mode === 'acceptance' || s.admin_cc_mode === 'all')) recipients.push(s.admin_cc_email);
  if (recipients.length === 0) return;
  await sendMail({
    to: recipients,
    subject: `Item ${opts.accepted ? 'accepted' : 'declined'}: ${opts.assetLabel}`,
    text: `${opts.userName} has ${opts.accepted ? 'accepted' : 'declined'} the checkout of ${opts.assetLabel}.`,
  });
}

/* ---------------- Generic webhook (Slack-compatible JSON) ---------------- */

export async function fireWebhook(event: string, payload: Record<string, unknown>) {
  try {
    const s = await getSettings().catch(() => ({} as Record<string, string>));
    if (s.webhook_enabled !== '1' || !s.webhook_url) return;
    const body = {
      event,
      text: `${event}: ${String(payload.itemLabel ?? '')}${payload.targetLabel ? ` → ${payload.targetLabel}` : ''}`,
      ...payload,
      timestamp: new Date().toISOString(),
    };
    await fetch(s.webhook_url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // webhooks must never break a mutation
  }
}
