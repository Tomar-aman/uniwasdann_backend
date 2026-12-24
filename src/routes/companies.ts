import { Router } from "express";
import QRCode from "qrcode";
import { Types } from "mongoose";
import { Company, Job, User } from "../models";
import { requireAuth, requireSuperAdmin, isSuper } from "../middleware/auth";
import { parse, idParam, listQuery, searchRegex, notFound, forbidden, objectId } from "../utils/http";
import { cleanHtml } from "../utils/sanitize";
import { companyBody } from "./shared";

const r = Router();
r.use(requireAuth);

const populate = [
  { path: "industry", select: "name" },
  { path: "cities", select: "name zip" },
];

/** A company user may only touch its own company. */
function assertAccess(req: any, companyId: string) {
  if (!isSuper(req) && String(req.user.company) !== companyId) throw forbidden();
}

function clean(b: any, superAdmin: boolean) {
  if (b.description !== undefined) b.description = cleanHtml(b.description);
  if (!superAdmin) delete b.industry; // industry is set by the super admin only
  return b;
}

r.get("/", async (req, res) => {
  const q = listQuery(req.query);
  const filter: any = {};
  if (!isSuper(req)) {
    filter._id = req.user!.company;
  } else {
    if (q.search) filter.name = searchRegex(q.search);
    if (q.status) filter.status = q.status;
    if (objectId.safeParse(req.query.industry).success) filter.industry = req.query.industry;
    if (objectId.safeParse(req.query.city).success) filter.cities = req.query.city;
    if (q.trash) filter.deletedAt = { $ne: null };
  }
  const opts = q.trash && isSuper(req) ? { withDeleted: true } : {};
  const [items, total] = await Promise.all([
    Company.find(filter).setOptions(opts).populate(populate).sort(q.sort).skip(q.skip).limit(q.limit).lean(),
    Company.countDocuments(filter).setOptions(opts),
  ]);
  const ids = items.map(i => i._id);
  const [jobs, accounts] = await Promise.all([
    Job.aggregate([{ $match: { company: { $in: ids }, deletedAt: null } }, { $group: { _id: "$company", n: { $sum: 1 } } }]),
    User.find({ company: { $in: ids }, role: "company" }).select("email status company").lean(),
  ]);
  const jobMap = new Map(jobs.map((j: any) => [String(j._id), j.n]));
  const accMap = new Map(accounts.map(a => [String(a.company), { _id: a._id, email: a.email, status: a.status }]));
  res.json({
    items: items.map(i => ({ ...i, jobCount: jobMap.get(String(i._id)) || 0, account: accMap.get(String(i._id)) || null })),
    total, page: q.page, limit: q.limit,
  });
});

r.get("/me", async (req, res) => {
  if (!req.user!.company) throw notFound("Company");
  const c = await Company.findById(req.user!.company).populate(populate);
  if (!c) throw notFound("Company");
  res.json(c);
});

r.get("/:id", async (req, res) => {
  const id = idParam(req);
  assertAccess(req, id);
  const c = await Company.findById(id).populate(populate).lean();
  if (!c) throw notFound("Company");
  const account = isSuper(req) ? await User.findOne({ company: id, role: "company" }).select("email status lastLoginAt").lean() : null;
  res.json({ ...c, account });
});

// super admin creates a company directly (no login needed)
r.post("/", requireSuperAdmin, async (req, res) => {
  const b = clean(parse(companyBody, req.body), true);
  const c = await Company.create({ ...b, createdBy: req.user!._id });
  res.status(201).json(await c.populate(populate));
});

r.patch("/:id", async (req, res) => {
  const id = idParam(req);
  assertAccess(req, id);
  const b = clean(parse(companyBody.partial(), req.body), isSuper(req));
  const c = await Company.findByIdAndUpdate(id, b, { returnDocument: "after", runValidators: true }).populate(populate);
  if (!c) throw notFound("Company");
  res.json(c);
});

// soft delete cascades to the company's jobs and login
r.delete("/:id", requireSuperAdmin, async (req, res) => {
  const id = idParam(req);
  const at = new Date();
  const c = await Company.findByIdAndUpdate(id, { deletedAt: at });
  if (!c) throw notFound("Company");
  await Job.updateMany({ company: id }, { deletedAt: at });
  await User.updateMany({ company: id, role: "company" }, { deletedAt: at });
  res.json({ message: "Company deleted" });
});

r.post("/:id/restore", requireSuperAdmin, async (req, res) => {
  const id = idParam(req);
  const c = await Company.findOne({ _id: id, deletedAt: { $ne: null } }).setOptions({ withDeleted: true });
  if (!c) throw notFound("Company");
  const at = c.deletedAt;
  c.deletedAt = null;
  await c.save();
  // bring back what was deleted together with the company
  await Job.updateMany({ company: id, deletedAt: at }, { deletedAt: null }).setOptions({ withDeleted: true });
  await User.updateMany({ company: id, role: "company", deletedAt: at }, { deletedAt: null }).setOptions({ withDeleted: true }).catch(() => undefined);
  res.json(c);
});

// QR code with the company id (PNG). ?download=1 → attachment
r.get("/:id/qr.png", async (req, res) => {
  const id = idParam(req);
  assertAccess(req, id);
  const c = await Company.findById(id).select("name").lean();
  if (!c) throw notFound("Company");
  const size = Math.min(1024, Math.max(128, Number(req.query.size) || 512));
  const png = await QRCode.toBuffer(String(new Types.ObjectId(id)), { type: "png", width: size, margin: 2, color: { dark: "#1A202C", light: "#FFFFFF" } });
  res.setHeader("Content-Type", "image/png");
  if (req.query.download) res.setHeader("Content-Disposition", `attachment; filename="qr-${c.name.replace(/[^\w-]+/g, "_")}.png"`);
  res.send(png);
});

export default r;
