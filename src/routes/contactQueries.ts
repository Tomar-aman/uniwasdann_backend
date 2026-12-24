import { Router } from "express";
import { z } from "zod";
import { ContactQuery } from "../models";
import { requireAuth, requireSuperAdmin } from "../middleware/auth";
import { parse, idParam, listQuery, searchRegex, notFound, badRequest } from "../utils/http";

/** Queries sent through the public contact form. Super admin only. */
const r = Router();
r.use(requireAuth, requireSuperAdmin);

// ?search=&status=new|read&trash=&page=&limit=
r.get("/", async (req, res) => {
  const q = listQuery(req.query, ["createdAt", "company", "email"]);
  const filter: any = {};
  if (q.search) {
    const rx = searchRegex(q.search);
    filter.$or = [{ company: rx }, { email: rx }, { phone: rx }];
  }
  if (req.query.status === "new" || req.query.status === "read") filter.status = req.query.status;
  if (q.trash) filter.deletedAt = { $ne: null };
  const opts = q.trash ? { withDeleted: true } : {};
  const [items, total, unread] = await Promise.all([
    ContactQuery.find(filter).setOptions(opts).select("-userAgent").sort(q.sort).skip(q.skip).limit(q.limit).lean(),
    ContactQuery.countDocuments(filter).setOptions(opts),
    ContactQuery.countDocuments({ status: "new" }),
  ]);
  res.json({ items, total, unread, page: q.page, limit: q.limit });
});

r.get("/unread-count", async (_req, res) => {
  res.json({ count: await ContactQuery.countDocuments({ status: "new" }) });
});

r.get("/:id", async (req, res) => {
  const doc = await ContactQuery.findById(idParam(req)).setOptions({ withDeleted: true }).lean();
  if (!doc) throw notFound("Query");
  res.json(doc);
});

// mark as read / unread
r.patch("/:id", async (req, res) => {
  const b = parse(z.object({ status: z.enum(["new", "read"]) }), req.body);
  const doc = await ContactQuery.findByIdAndUpdate(
    idParam(req),
    { status: b.status, readAt: b.status === "read" ? new Date() : null },
    { returnDocument: "after" }
  );
  if (!doc) throw notFound("Query");
  res.json(doc);
});

r.delete("/:id", async (req, res) => {
  const doc = await ContactQuery.findByIdAndUpdate(idParam(req), { deletedAt: new Date() }, { returnDocument: "after" });
  if (!doc) throw notFound("Query");
  res.json({ message: "Query deleted" });
});

r.post("/:id/restore", async (req, res) => {
  const doc = await ContactQuery.findOneAndUpdate({ _id: idParam(req), deletedAt: { $ne: null } }, { deletedAt: null }, { returnDocument: "after" }).setOptions({ withDeleted: true });
  if (!doc) throw badRequest("Query is not deleted");
  res.json(doc);
});

export default r;
