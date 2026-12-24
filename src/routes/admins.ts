import { Router } from "express";
import { z } from "zod";
import { User } from "../models";
import { requireAuth, requireSuperAdmin } from "../middleware/auth";
import { parse, idParam, listQuery, searchRegex, notFound, badRequest, HttpError } from "../utils/http";
import { generatePassword, hashPassword } from "../utils/password";
import { sendMail, welcomeEmail } from "../utils/mail";
import { env } from "../config/env";
import { passwordRule } from "./auth";

const r = Router();
r.use(requireAuth, requireSuperAdmin);

const activeAdmins = (exceptId?: unknown) => User.countDocuments({ role: "superadmin", status: "active", ...(exceptId ? { _id: { $ne: exceptId } } : {}) });

r.get("/", async (req, res) => {
  const q = listQuery(req.query, ["createdAt", "updatedAt", "email", "name", "lastLoginAt"]);
  const filter: any = { role: "superadmin" };
  if (q.status) filter.status = q.status;
  if (q.trash) filter.deletedAt = { $ne: null };
  if (q.search) filter.$or = [{ email: searchRegex(q.search) }, { name: searchRegex(q.search) }];
  const opts = q.trash ? { withDeleted: true } : {};
  const [items, total] = await Promise.all([
    User.find(filter).setOptions(opts).sort(q.sort).skip(q.skip).limit(q.limit).lean(),
    User.countDocuments(filter).setOptions(opts),
  ]);
  res.json({ items, total, page: q.page, limit: q.limit });
});

r.post("/", async (req, res) => {
  const b = parse(
    z.object({
      name: z.string().trim().min(1, "Name is required").max(100),
      email: z.string().trim().email(),
      password: passwordRule.optional(),
      generatePassword: z.boolean().optional(),
      sendEmail: z.boolean().optional(),
    }).refine(x => x.password || x.generatePassword, { message: "Enter a password or generate one", path: ["password"] }),
    req.body
  );
  const email = b.email.toLowerCase();
  if (await User.exists({ email })) throw new HttpError(409, "This e-mail is already in use");
  const password = b.generatePassword ? generatePassword() : b.password!;
  const u = await User.create({ name: b.name, email, password: await hashPassword(password), role: "superadmin", createdBy: req.user!._id });
  let emailSent = false;
  if (b.sendEmail !== false) {
    const m = welcomeEmail({ companyName: "Uni was dann? Admin", email, password, loginUrl: `${env.adminUrl}/login` });
    try { emailSent = await sendMail(email, m.subject, m.html); } catch (e) { console.error("[mail] admin welcome", e); }
  }
  res.status(201).json({ admin: u, emailSent, password: b.generatePassword ? password : undefined });
});

r.patch("/:id", async (req, res) => {
  const b = parse(z.object({ name: z.string().trim().min(1).max(100).optional(), email: z.string().trim().email().optional(), status: z.enum(["active", "inactive"]).optional() }), req.body);
  const u = await User.findOne({ _id: idParam(req), role: "superadmin" });
  if (!u) throw notFound("Admin");
  if (b.status === "inactive" && u.status === "active") {
    if (String(u._id) === String(req.user!._id)) throw badRequest("You cannot deactivate yourself");
    if ((await activeAdmins(u._id)) === 0) throw badRequest("At least one active super admin is required");
  }
  if (b.email && b.email.toLowerCase() !== u.email) {
    if (await User.exists({ email: b.email.toLowerCase(), _id: { $ne: u._id } })) throw new HttpError(409, "This e-mail is already in use");
    u.email = b.email.toLowerCase();
  }
  if (b.name !== undefined) u.name = b.name;
  if (b.status) u.status = b.status;
  await u.save();
  res.json(u);
});

r.delete("/:id", async (req, res) => {
  const id = idParam(req);
  if (id === String(req.user!._id)) throw badRequest("You cannot delete yourself");
  const u = await User.findOne({ _id: id, role: "superadmin" });
  if (!u) throw notFound("Admin");
  if (u.status === "active" && (await activeAdmins(u._id)) === 0) throw badRequest("At least one active super admin is required");
  u.deletedAt = new Date();
  await u.save();
  res.json({ message: "Admin deleted" });
});

r.post("/:id/restore", async (req, res) => {
  const u = await User.findOne({ _id: idParam(req), role: "superadmin", deletedAt: { $ne: null } }).setOptions({ withDeleted: true });
  if (!u) throw notFound("Admin");
  if (await User.exists({ email: u.email })) throw new HttpError(409, "This e-mail is already in use");
  u.deletedAt = null;
  await u.save();
  res.json(u);
});

export default r;
