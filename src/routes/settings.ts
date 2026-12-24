import { Router } from "express";
import { z } from "zod";
import { Setting } from "../models";
import { requireAuth, requireSuperAdmin } from "../middleware/auth";
import { parse, badRequest, notFound } from "../utils/http";
import { getSmtpConfig, sendMail, testEmail, SmtpConfig } from "../utils/mail";
import { cleanHtml } from "../utils/sanitize";
import { getContactPage, contactPageBody, CONTACT_PAGE_KEY } from "../utils/contactPage";
import { getLegalPage, legalPageBody, legalSlug, legalKey } from "../utils/contentPages";
import { getAppConfig, appConfigBody, APP_CONFIG_KEY } from "../utils/appConfig";
import { getScreenTexts, screenTextsBody, SCREEN_TEXTS_KEY } from "../utils/screenTexts";

const r = Router();
r.use(requireAuth, requireSuperAdmin);

const smtpBody = z.object({
  host: z.string().trim().max(200),
  port: z.number().int().min(1).max(65535),
  secure: z.boolean(),
  user: z.string().trim().max(200),
  pass: z.string().max(500).optional(), // empty / missing = keep current
  from: z.string().trim().min(3).max(200),
});

r.get("/smtp", async (_req, res) => {
  const c = await getSmtpConfig();
  const { pass, ...rest } = c;
  res.json({ ...rest, hasPassword: !!pass });
});

r.put("/smtp", async (req, res) => {
  const b = parse(smtpBody, req.body);
  const cur = await getSmtpConfig();
  const value: SmtpConfig = { ...b, pass: b.pass ? b.pass : cur.pass };
  await Setting.findOneAndUpdate({ key: "smtp" }, { value }, { upsert: true });
  const { pass, ...rest } = value;
  res.json({ ...rest, hasPassword: !!pass });
});

r.post("/smtp/test", async (req, res) => {
  const b = parse(z.object({ to: z.string().email(), smtp: smtpBody.optional() }), req.body);
  let cfg: SmtpConfig | undefined;
  if (b.smtp) {
    const cur = await getSmtpConfig();
    cfg = { ...b.smtp, pass: b.smtp.pass || cur.pass };
  }
  const c = cfg || (await getSmtpConfig());
  if (!c.host) throw badRequest("SMTP host is not set");
  const m = testEmail();
  try {
    await sendMail(b.to, m.subject, m.html, c);
  } catch (e: any) {
    throw badRequest(`Sending failed: ${e?.message || e}`);
  }
  res.json({ message: "Test e-mail sent" });
});

/* ---------- contact page ("Kontakt") ---------- */

r.get("/contact-page", async (_req, res) => {
  res.json(await getContactPage());
});

r.put("/contact-page", async (req, res) => {
  const b = parse(contactPageBody, req.body);
  const value = { ...b, description: cleanHtml(b.description), formText: cleanHtml(b.formText) };
  await Setting.findOneAndUpdate({ key: CONTACT_PAGE_KEY }, { value }, { upsert: true });
  res.json(value);
});

/* ---------- texts of the app's main screens ---------- */

r.get("/screen-texts", async (_req, res) => {
  res.json(await getScreenTexts());
});

r.put("/screen-texts", async (req, res) => {
  const value = parse(screenTextsBody, req.body);
  await Setting.findOneAndUpdate({ key: SCREEN_TEXTS_KEY }, { value }, { upsert: true });
  res.json(value);
});

/* ---------- app settings (language) ---------- */

r.get("/app", async (_req, res) => {
  res.json(await getAppConfig());
});

r.put("/app", async (req, res) => {
  const b = parse(appConfigBody, req.body);
  await Setting.findOneAndUpdate({ key: APP_CONFIG_KEY }, { value: { ...(await getAppConfig()), ...b } }, { upsert: true });
  res.json(await getAppConfig());
});

/* ---------- legal pages: /legal/privacy, /legal/imprint ---------- */

const slugOf = (req: any) => {
  const s = legalSlug.safeParse(req.params.slug);
  if (!s.success) throw notFound("Page");
  return s.data;
};

r.get("/legal/:slug", async (req, res) => {
  res.json(await getLegalPage(slugOf(req)));
});

r.put("/legal/:slug", async (req, res) => {
  const slug = slugOf(req);
  const b = parse(legalPageBody, req.body);
  await Setting.findOneAndUpdate({ key: legalKey(slug) }, { value: { title: b.title, content: cleanHtml(b.content) } }, { upsert: true });
  res.json(await getLegalPage(slug));
});

export default r;
