import { Router } from "express";
import { z } from "zod";
import { User, Company, Industry } from "../models";
import { requireAuth, requireSuperAdmin } from "../middleware/auth";
import { parse, idParam, listQuery, searchRegex, notFound, badRequest, objectId, HttpError } from "../utils/http";
import { generatePassword, hashPassword, randomToken, sha256 } from "../utils/password";
import { sendMail, welcomeEmail, resetEmail } from "../utils/mail";
import { env } from "../config/env";
import { passwordRule } from "./auth";

/** Company accounts = logins of company users. Super admin only. */
const r = Router();
r.use(requireAuth, requireSuperAdmin);

const loginUrl = () => `${env.adminUrl}/login`;
const populate = { path: "company", select: "name status industry logo", populate: { path: "industry", select: "name" } };

const createBody = z
  .object({
    email: z.string().trim().email("Invalid e-mail"),
    name: z.string().trim().max(100).optional(),
    password: passwordRule.optional(),
    generatePassword: z.boolean().optional(),
    status: z.enum(["active", "inactive"]).optional(),
    sendEmail: z.boolean().optional(),
    // either a new company …
    companyName: z.string().trim().min(1).max(150).optional(),
    industry: objectId.nullable().optional(),
    // … or an existing one without login
    companyId: objectId.optional(),
  })
  .refine(b => b.companyId || b.companyName, { message: "Company name is required", path: ["companyName"] })
  .refine(b => b.generatePassword || b.password, { message: "Enter a password or generate one", path: ["password"] });

async function sendWelcome(email: string, companyName: string, password: string) {
  const m = welcomeEmail({ companyName, email, password, loginUrl: loginUrl() });
  try {
    return await sendMail(email, m.subject, m.html);
  } catch (e) {
    console.error("[mail] welcome", e);
    return false;
  }
}

r.get("/", async (req, res) => {
  const q = listQuery(req.query, ["createdAt", "updatedAt", "email", "lastLoginAt"]);
  const filter: any = { role: "company" };
  if (q.status) filter.status = q.status;
  if (q.trash) filter.deletedAt = { $ne: null };
  if (q.search) {
    const rx = searchRegex(q.search);
    const companies = await Company.find({ name: rx }).setOptions({ withDeleted: q.trash }).select("_id").lean();
    filter.$or = [{ email: rx }, { name: rx }, { company: { $in: companies.map(c => c._id) } }];
  }
  const opts = q.trash ? { withDeleted: true } : {};
  const [items, total] = await Promise.all([
    User.find(filter).setOptions(opts).populate({ ...populate, options: { withDeleted: true } }).sort(q.sort).skip(q.skip).limit(q.limit).lean(),
    User.countDocuments(filter).setOptions(opts),
  ]);
  res.json({ items, total, page: q.page, limit: q.limit, loginUrl: loginUrl() });
});

r.get("/:id", async (req, res) => {
  const u = await User.findOne({ _id: idParam(req), role: "company" }).populate(populate).lean();
  if (!u) throw notFound("Account");
  res.json({ ...u, loginUrl: loginUrl() });
});

r.post("/", async (req, res) => {
  const b = parse(createBody, req.body);
  const email = b.email.toLowerCase();
  if (await User.exists({ email })) throw new HttpError(409, "This e-mail is already in use");
  if (b.industry && !(await Industry.exists({ _id: b.industry }))) throw badRequest("Industry not found");

  let company;
  if (b.companyId) {
    company = await Company.findById(b.companyId);
    if (!company) throw badRequest("Company not found");
    if (await User.exists({ company: company._id, role: "company" })) throw new HttpError(409, "This company already has a login");
    if (b.industry !== undefined) { company.industry = b.industry as any; await company.save(); }
  } else {
    company = await Company.create({ name: b.companyName, industry: b.industry || null, email, createdBy: req.user!._id });
  }

  const password = b.generatePassword ? generatePassword() : b.password!;
  let user;
  try {
    user = await User.create({
      name: b.name || "", email, password: await hashPassword(password), role: "company",
      company: company._id, status: b.status || "active", createdBy: req.user!._id,
    });
  } catch (e) {
    if (!b.companyId) await Company.deleteOne({ _id: company._id }); // undo the half-created company
    throw e;
  }
  const emailSent = b.sendEmail === false ? false : await sendWelcome(email, company.name, password);
  res.status(201).json({
    account: await User.findById(user._id).populate(populate).lean(),
    emailSent,
    // shown once so the super admin can pass it on if the e-mail did not arrive
    password: b.generatePassword ? password : undefined,
    loginUrl: loginUrl(),
  });
});

r.patch("/:id", async (req, res) => {
  const b = parse(
    z.object({
      email: z.string().trim().email().optional(),
      name: z.string().trim().max(100).optional(),
      status: z.enum(["active", "inactive"]).optional(),
      password: passwordRule.optional(),
      generatePassword: z.boolean().optional(),
      sendEmail: z.boolean().optional(),
    }),
    req.body
  );
  const u = await User.findOne({ _id: idParam(req), role: "company" }).populate("company", "name");
  if (!u) throw notFound("Account");
  if (b.email && b.email.toLowerCase() !== u.email) {
    if (await User.exists({ email: b.email.toLowerCase(), _id: { $ne: u._id } })) throw new HttpError(409, "This e-mail is already in use");
    u.email = b.email.toLowerCase();
  }
  if (b.name !== undefined) u.name = b.name;
  if (b.status) u.status = b.status;
  let newPassword: string | undefined;
  if (b.generatePassword || b.password) {
    newPassword = b.generatePassword ? generatePassword() : b.password!;
    u.password = await hashPassword(newPassword);
    u.passwordChangedAt = new Date();
  }
  await u.save();
  let emailSent = false;
  if (newPassword && b.sendEmail !== false) emailSent = await sendWelcome(u.email, (u.company as any)?.name || "", newPassword);
  res.json({
    account: await User.findById(u._id).populate(populate).lean(),
    emailSent,
    password: b.generatePassword ? newPassword : undefined,
  });
});

// e-mail a password-reset link to the company user
r.post("/:id/send-reset", async (req, res) => {
  const u = await User.findOne({ _id: idParam(req), role: "company" });
  if (!u) throw notFound("Account");
  const token = randomToken();
  await User.updateOne({ _id: u._id }, { resetTokenHash: sha256(token), resetTokenExpires: new Date(Date.now() + 24 * 3600000) });
  const m = resetEmail({ link: `${env.adminUrl}/reset-password?token=${token}`, minutes: 24 * 60 });
  if (!(await sendMail(u.email, m.subject, m.html))) throw badRequest("E-mail could not be sent: SMTP is not configured");
  res.json({ message: "Reset link sent" });
});

// deleting a login keeps the company (super admin still manages it)
r.delete("/:id", async (req, res) => {
  const u = await User.findOneAndUpdate({ _id: idParam(req), role: "company" }, { deletedAt: new Date() });
  if (!u) throw notFound("Account");
  res.json({ message: "Account deleted" });
});

r.post("/:id/restore", async (req, res) => {
  const u = await User.findOne({ _id: idParam(req), role: "company", deletedAt: { $ne: null } }).setOptions({ withDeleted: true });
  if (!u) throw notFound("Account");
  if (!(await Company.exists({ _id: u.company }))) throw badRequest("Restore the company first");
  if (await User.exists({ company: u.company, role: "company" })) throw new HttpError(409, "This company already has another login");
  if (await User.exists({ email: u.email })) throw new HttpError(409, "This e-mail is already in use");
  u.deletedAt = null;
  await u.save();
  res.json(u);
});

export default r;
