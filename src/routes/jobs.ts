import { Router } from "express";
import { Job, Company } from "../models";
import { requireAuth, requireSuperAdmin, isSuper } from "../middleware/auth";
import { parse, idParam, listQuery, searchRegex, notFound, forbidden, badRequest, objectId } from "../utils/http";
import { cleanHtml } from "../utils/sanitize";
import { jobBody } from "./shared";

const r = Router();
r.use(requireAuth);

const populate = [
  { path: "company", select: "name logo status" },
  { path: "jobTypes", select: "name" },
];

async function loadOwned(req: any, id: string, withDeleted = false) {
  const j = await Job.findById(id).setOptions(withDeleted ? { withDeleted: true } : {});
  if (!j) throw notFound("Job");
  if (!isSuper(req) && String(j.company) !== String(req.user.company)) throw notFound("Job"); // do not reveal other companies' jobs
  return j;
}

r.get("/", async (req, res) => {
  const q = listQuery(req.query, ["createdAt", "updatedAt", "title"]);
  const filter: any = {};
  if (isSuper(req)) {
    if (objectId.safeParse(req.query.company).success) filter.company = req.query.company;
    if (q.trash) filter.deletedAt = { $ne: null };
  } else {
    filter.company = req.user!.company;
  }
  if (q.search) filter.title = searchRegex(q.search);
  if (q.status) filter.status = q.status;
  if (objectId.safeParse(req.query.jobType).success) filter.jobTypes = req.query.jobType;
  const opts = q.trash && isSuper(req) ? { withDeleted: true } : {};
  const [items, total] = await Promise.all([
    Job.find(filter).setOptions(opts).populate(populate).sort(q.sort).skip(q.skip).limit(q.limit).lean(),
    Job.countDocuments(filter).setOptions(opts),
  ]);
  res.json({ items, total, page: q.page, limit: q.limit });
});

r.get("/:id", async (req, res) => {
  const j = await loadOwned(req, idParam(req));
  res.json(await j.populate(populate));
});

r.post("/", async (req, res) => {
  const b: any = parse(jobBody, req.body);
  if (isSuper(req)) {
    if (!b.company) throw badRequest("Please choose a company");
    if (!(await Company.exists({ _id: b.company }))) throw badRequest("Company not found");
  } else {
    b.company = req.user!.company; // company users always post for their own company
  }
  if (b.description !== undefined) b.description = cleanHtml(b.description);
  const j = await Job.create({ ...b, createdBy: req.user!._id });
  res.status(201).json(await j.populate(populate));
});

r.patch("/:id", async (req, res) => {
  const j = await loadOwned(req, idParam(req));
  const b: any = parse(jobBody.partial(), req.body);
  if (!isSuper(req)) delete b.company;
  else if (b.company && !(await Company.exists({ _id: b.company }))) throw badRequest("Company not found");
  if (b.description !== undefined) b.description = cleanHtml(b.description);
  j.set(b);
  await j.save();
  res.json(await j.populate(populate));
});

r.delete("/:id", async (req, res) => {
  const j = await loadOwned(req, idParam(req));
  j.deletedAt = new Date();
  await j.save();
  res.json({ message: "Job deleted" });
});

r.post("/:id/restore", requireSuperAdmin, async (req, res) => {
  const j = await loadOwned(req, idParam(req), true);
  if (!j.deletedAt) throw badRequest("Job is not deleted");
  if (!(await Company.exists({ _id: j.company }))) throw badRequest("Restore the company first");
  j.deletedAt = null;
  await j.save();
  res.json(j);
});

export default r;
