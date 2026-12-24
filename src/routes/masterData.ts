import { Router } from "express";
import { z } from "zod";
import type { Model } from "mongoose";
import { IMasterData, Company, Job } from "../models";
import { requireAuth, requireSuperAdmin } from "../middleware/auth";
import { parse, idParam, listQuery, searchRegex, notFound, badRequest } from "../utils/http";

const zipRule = z.string().trim().max(10, "ZIP code is too long").regex(/^[0-9A-Za-z -]*$/, "Invalid ZIP code");

/**
 * Job types, industries and cities share the same CRUD. `usage` says where the id is referenced.
 * `withZip` adds the ZIP code field (cities).
 */
export function masterDataRouter(M: Model<IMasterData>, label: string, usage: { model: "company" | "job"; field: string }, cfg: { withZip?: boolean } = {}) {
  const r = Router();
  r.use(requireAuth);
  const schema = z.object({
    name: z.string().trim().min(1, "Name is required").max(100),
    status: z.enum(["active", "inactive"]).optional(),
    zip: zipRule.optional(),
  });
  // only cities keep a ZIP code; other lists drop the field
  const body = cfg.withZip ? schema : schema.omit({ zip: true });

  async function countUsage(ids: unknown[]) {
    const Target: Model<any> = usage.model === "company" ? Company : Job;
    const rows = await Target.aggregate([
      { $match: { deletedAt: null, [usage.field]: { $in: ids } } },
      { $unwind: `$${usage.field}` },
      { $match: { [usage.field]: { $in: ids } } },
      { $group: { _id: `$${usage.field}`, n: { $sum: 1 } } },
    ]);
    return new Map(rows.map((x: any) => [String(x._id), x.n]));
  }

  // list – everybody logged in may read (dropdowns). `all=true` returns every active entry without paging.
  r.get("/", async (req, res) => {
    if (req.query.all === "true") {
      const items = await M.find({ status: "active" }).sort({ name: 1 }).collation({ locale: "de" }).lean();
      return res.json({ items });
    }
    const q = listQuery(req.query);
    if (q.trash && req.user!.role !== "superadmin") throw badRequest("Not allowed");
    const filter: any = {};
    if (q.search) filter.$or = [{ name: searchRegex(q.search) }, ...(cfg.withZip ? [{ zip: searchRegex(q.search) }] : [])];
    if (q.status) filter.status = q.status;
    if (q.trash) filter.deletedAt = { $ne: null };
    const opts = q.trash ? { withDeleted: true } : {};
    const [items, total] = await Promise.all([
      M.find(filter).setOptions(opts).sort(q.sort).collation({ locale: "de" }).skip(q.skip).limit(q.limit).lean(),
      M.countDocuments(filter).setOptions(opts),
    ]);
    const used = await countUsage(items.map(i => i._id));
    res.json({ items: items.map(i => ({ ...i, usage: used.get(String(i._id)) || 0 })), total, page: q.page, limit: q.limit });
  });

  r.post("/", requireSuperAdmin, async (req, res) => {
    const b = parse(body, req.body);
    res.status(201).json(await M.create(b));
  });

  r.patch("/:id", requireSuperAdmin, async (req, res) => {
    const b = parse(body.partial(), req.body);
    const doc = await M.findByIdAndUpdate(idParam(req), b, { returnDocument: "after", runValidators: true });
    if (!doc) throw notFound(label);
    res.json(doc);
  });

  r.delete("/:id", requireSuperAdmin, async (req, res) => {
    const doc = await M.findByIdAndUpdate(idParam(req), { deletedAt: new Date() }, { returnDocument: "after" });
    if (!doc) throw notFound(label);
    res.json({ message: `${label} deleted` });
  });

  r.post("/:id/restore", requireSuperAdmin, async (req, res) => {
    const doc = await M.findOneAndUpdate({ _id: idParam(req), deletedAt: { $ne: null } }, { deletedAt: null }, { returnDocument: "after" }).setOptions({ withDeleted: true });
    if (!doc) throw notFound(label);
    res.json(doc);
  });

  return r;
}
