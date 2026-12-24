import { Router } from "express";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { Company, Job, City, JobType, ContactQuery, PricingPlan } from "../models";
import { idParam, listQuery, searchRegex, notFound, objectId, parse } from "../utils/http";
import { env } from "../config/env";
import { getContactPage } from "../utils/contactPage";
import { getAppConfig } from "../utils/appConfig";
import { getScreenTexts } from "../utils/screenTexts";
import { getPricingPage, getLegalPage, legalSlug } from "../utils/contentPages";
import { sendMail, contactQueryEmail } from "../utils/mail";

/** Read-only API for the mobile app. Only active, not deleted data. */
const r = Router();

const abs = (f: any) => (f && f.url ? { ...f, url: env.apiUrl + f.url } : f);
const activeOnly = { match: { status: "active", deletedAt: null }, select: "name zip" };

function companyOut(c: any) {
  const { createdBy, industry, deletedAt, __v, ...rest } = c;
  return { ...rest, logo: abs(c.logo), images: (c.images || []).map(abs), documents: (c.documents || []).map(abs) };
}
function jobOut(j: any) {
  const { createdBy, deletedAt, __v, ...rest } = j;
  return {
    ...rest,
    images: (j.images || []).map(abs),
    documents: (j.documents || []).map(abs),
    company: j.company && typeof j.company === "object" ? { ...j.company, logo: abs(j.company.logo) } : j.company,
  };
}
const activeCompanyIds = async (extra: any = {}) => (await Company.find({ status: "active", ...extra }).select("_id").lean()).map(c => c._id);

r.get("/cities", async (_req, res) => {
  res.json({ items: await City.find({ status: "active" }).select("name zip").sort({ name: 1 }).collation({ locale: "de" }).lean() });
});

r.get("/job-types", async (_req, res) => {
  res.json({ items: await JobType.find({ status: "active" }).select("name").sort({ name: 1 }).collation({ locale: "de" }).lean() });
});

// ?city=&search=&letter=&page=&limit=  (search also matches city name/zip)
r.get("/companies", async (req, res) => {
  const q = listQuery(req.query, ["createdAt", "name"]);
  const filter: any = { status: "active" };
  if (q.search) {
    // match the company name, its address city/zip, or one of its cities
    const rx = searchRegex(q.search);
    const cityIds = (await City.find({ status: "active", $or: [{ name: rx }, { zip: rx }] }).select("_id").lean()).map(c => c._id);
    filter.$or = [{ name: rx }, { "address.city": rx }, { "address.zip": rx }, { cities: { $in: cityIds } }];
  }
  const letter = String(req.query.letter ?? "");
  if (/^[A-Za-z]$/.test(letter)) filter.name = new RegExp(`^${letter}`, "i");
  if (objectId.safeParse(req.query.city).success) filter.cities = req.query.city;
  const [items, total] = await Promise.all([
    Company.find(filter).populate({ path: "cities", ...activeOnly }).sort(q.sort).skip(q.skip).limit(q.limit).lean(),
    Company.countDocuments(filter),
  ]);
  res.json({ items: items.map(companyOut), total, page: q.page, limit: q.limit });
});

// also used by the QR code (it contains the company id)
r.get("/companies/:id", async (req, res) => {
  const c = await Company.findOne({ _id: idParam(req), status: "active" }).populate({ path: "cities", ...activeOnly }).lean();
  if (!c) throw notFound("Company");
  const jobs = await Job.find({ company: c._id, status: "active" }).populate({ path: "jobTypes", ...activeOnly }).select("title jobTypes createdAt").sort({ createdAt: -1 }).lean();
  res.json({ ...companyOut(c), jobs });
});

// ?city=&jobType=&company=&search=&page=&limit=
r.get("/jobs", async (req, res) => {
  const q = listQuery(req.query, ["createdAt", "title"]);
  const cf: any = {};
  if (objectId.safeParse(req.query.city).success) cf.cities = req.query.city;
  if (objectId.safeParse(req.query.company).success) cf._id = req.query.company;
  const companyIds = await activeCompanyIds(cf);
  const filter: any = { status: "active", company: { $in: companyIds } };
  if (q.search) {
    // match the job title, or the name / city / zip of its company
    const rx = searchRegex(q.search);
    const cityIds = (await City.find({ status: "active", $or: [{ name: rx }, { zip: rx }] }).select("_id").lean()).map(c => c._id);
    const matching = await activeCompanyIds({
      _id: { $in: companyIds },
      $or: [{ name: rx }, { "address.city": rx }, { "address.zip": rx }, { cities: { $in: cityIds } }],
    });
    filter.$or = [{ title: rx }, { company: { $in: matching } }];
  }
  if (objectId.safeParse(req.query.jobType).success) filter.jobTypes = req.query.jobType;
  const [items, total] = await Promise.all([
    Job.find(filter)
      .populate({ path: "jobTypes", ...activeOnly })
      .populate({ path: "company", select: "name logo phone email address cities", populate: { path: "cities", ...activeOnly } })
      .select("-description")
      .sort(q.sort).skip(q.skip).limit(q.limit).lean(),
    Job.countDocuments(filter),
  ]);
  res.json({ items: items.map(jobOut), total, page: q.page, limit: q.limit });
});

r.get("/jobs/:id", async (req, res) => {
  const j = await Job.findOne({ _id: idParam(req), status: "active", company: { $in: await activeCompanyIds() } })
    .populate({ path: "jobTypes", ...activeOnly })
    .populate({ path: "company", select: "name logo email phone mobile website address cities", populate: { path: "cities", ...activeOnly } })
    .lean();
  if (!j) throw notFound("Job");
  res.json(jobOut(j));
});

/* ---------- app settings ---------- */

r.get("/app-config", async (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(await getAppConfig());
});

r.get("/screen-texts", async (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(await getScreenTexts());
});

/* ---------- pricing & legal pages ---------- */

r.get("/pricing", async (_req, res) => {
  const [page, plans] = await Promise.all([
    getPricingPage(),
    PricingPlan.find({ status: "active" }).select("-status -__v -createdAt -updatedAt").sort({ order: 1, createdAt: 1 }).lean(),
  ]);
  res.json({ ...page, plans });
});

r.get("/legal/:slug", async (req, res) => {
  const s = legalSlug.safeParse(req.params.slug);
  if (!s.success) throw notFound("Page");
  res.json(await getLegalPage(s.data));
});

/* ---------- contact page ---------- */

r.get("/contact-page", async (_req, res) => {
  res.json(await getContactPage());
});

const contactLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false, message: { message: "Too many requests, try again later" } });

const contactBody = z.object({
  company: z.string().trim().min(1, "Company is required").max(150),
  email: z.string().trim().max(200).email("Invalid e-mail"),
  phone: z.string().trim().min(3, "Phone number is required").max(40).regex(/^[0-9+()\/\-. ]+$/, "Invalid phone number"),
  description: z.string().trim().max(5000).optional().default(""),
  consent: z.literal(true, { message: "Please accept the privacy notice" }),
  website: z.string().max(0).optional(), // honeypot – must stay empty
});

r.post("/contact", contactLimiter, async (req, res) => {
  const b = parse(contactBody, req.body);
  const q = await ContactQuery.create({
    company: b.company, email: b.email, phone: b.phone, description: b.description, consent: true,
    ip: req.ip || "", userAgent: String(req.headers["user-agent"] || "").slice(0, 300),
  });
  // notify the address shown on the contact page – never fail the request because of e-mail
  const page = await getContactPage();
  if (page.email) {
    const m = contactQueryEmail({ ...b, link: `${env.adminUrl}/contact-queries?id=${q._id}` });
    sendMail(page.email, m.subject, m.html).catch(e => console.error("[mail] contact query notification failed:", e?.message || e));
  }
  res.status(201).json({ message: "Thank you! We will get back to you as soon as possible." });
});

export default r;
