import nodemailer from "nodemailer";
import { env } from "../config/env";
import { Setting } from "../models";

export interface SmtpConfig { host: string; port: number; secure: boolean; user: string; pass: string; from: string }

export async function getSmtpConfig(): Promise<SmtpConfig> {
  const s = await Setting.findOne({ key: "smtp" }).lean();
  const v = (s?.value || {}) as Partial<SmtpConfig>;
  if (v.host) return { host: v.host, port: v.port || 587, secure: !!v.secure, user: v.user || "", pass: v.pass || "", from: v.from || env.smtp.from };
  return env.smtp;
}

function transport(c: SmtpConfig) {
  if (!c.host) return nodemailer.createTransport({ jsonTransport: true });
  return nodemailer.createTransport({ host: c.host, port: c.port, secure: c.secure, auth: c.user ? { user: c.user, pass: c.pass } : undefined });
}

/** Returns true when the e-mail really went out (false = no SMTP configured, only logged). */
export async function sendMail(to: string, subject: string, html: string, override?: SmtpConfig): Promise<boolean> {
  const c = override || (await getSmtpConfig());
  if (!c.host) {
    console.log(`[mail] SMTP not configured – e-mail to ${to} not sent: "${subject}"`);
    return false;
  }
  await transport(c).sendMail({ from: c.from, to, subject, html });
  return true;
}

const esc = (s: string) => s.replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]!));

function layout(body: string) {
  return `<!doctype html><html><body style="margin:0;background:#F5F7FA;font-family:Poppins,Arial,sans-serif;color:#1A202C">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 12px">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden">
<tr><td style="background:linear-gradient(135deg,#0A7CA8,#00506F);padding:24px 28px;color:#fff;font-size:22px;font-weight:800">Uni<span style="color:#F1841D">Regional</span></td></tr>
<tr><td style="padding:28px;font-size:14px;line-height:1.6">${body}</td></tr>
<tr><td style="padding:16px 28px;background:#F7FAFC;color:#718096;font-size:12px">Uni was dann?</td></tr>
</table></td></tr></table></body></html>`;
}

const btn = (href: string, label: string) =>
  `<p style="margin:22px 0"><a href="${esc(href)}" style="background:#F1841D;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700;display:inline-block">${esc(label)}</a></p>`;

export function welcomeEmail(o: { companyName: string; email: string; password: string; loginUrl: string }) {
  const creds = `<table cellpadding="6" style="background:#F7FAFC;border-radius:10px;margin:12px 0;font-size:14px">
<tr><td style="color:#718096">Login URL</td><td><a href="${esc(o.loginUrl)}">${esc(o.loginUrl)}</a></td></tr>
<tr><td style="color:#718096">E-mail</td><td>${esc(o.email)}</td></tr>
<tr><td style="color:#718096">Password / Passwort</td><td style="font-family:monospace;font-size:15px">${esc(o.password)}</td></tr></table>`;
  return {
    subject: `Your Uni was dann? account – ${o.companyName}`,
    html: layout(`<h2 style="margin:0 0 12px">Welcome to Uni was dann?</h2>
<p>An account has been created for <b>${esc(o.companyName)}</b>. You can now log in and manage your company profile and jobs.</p>
${creds}${btn(o.loginUrl, "Log in")}
<p style="color:#718096">Please change your password after the first login (Settings).</p>
<hr style="border:0;border-top:1px solid #E2E8F0;margin:24px 0">
<h3 style="margin:0 0 8px">Willkommen bei Uni was dann?</h3>
<p>Für <b>${esc(o.companyName)}</b> wurde ein Zugang erstellt. Melde dich an, um Unternehmensprofil und Jobs zu verwalten. Bitte ändere dein Passwort nach der ersten Anmeldung (Einstellungen).</p>`),
  };
}

export function resetEmail(o: { link: string; minutes: number }) {
  return {
    subject: "Reset your Uni was dann? password",
    html: layout(`<h2 style="margin:0 0 12px">Reset your password</h2>
<p>We received a request to reset your password. The link is valid for ${o.minutes} minutes.</p>
${btn(o.link, "Set new password")}
<p style="color:#718096">If you did not request this, you can ignore this e-mail.</p>
<hr style="border:0;border-top:1px solid #E2E8F0;margin:24px 0">
<p>Du hast angefordert, dein Passwort zurückzusetzen. Der Link ist ${o.minutes} Minuten gültig. Falls du das nicht warst, ignoriere diese E-Mail.</p>`),
  };
}

export function contactQueryEmail(o: { company: string; email: string; phone: string; description?: string; link: string }) {
  const row = (k: string, v: string) => `<tr><td style="color:#718096;vertical-align:top">${k}</td><td>${v}</td></tr>`;
  return {
    subject: `Neue Kontaktanfrage – ${o.company}`,
    html: layout(`<h2 style="margin:0 0 12px">Neue Kontaktanfrage</h2>
<table cellpadding="6" style="background:#F7FAFC;border-radius:10px;margin:12px 0;font-size:14px">
${row("Unternehmen", esc(o.company))}
${row("E-Mail", `<a href="mailto:${esc(o.email)}">${esc(o.email)}</a>`)}
${row("Telefon", esc(o.phone))}
${o.description ? row("Beschreibung", esc(o.description).replace(/\n/g, "<br>")) : ""}
</table>${btn(o.link, "Im Admin-Panel öffnen")}`),
  };
}

export function testEmail() {
  return { subject: "Uni was dann? – SMTP test", html: layout(`<p>Your SMTP settings work. ✅</p>`) };
}
