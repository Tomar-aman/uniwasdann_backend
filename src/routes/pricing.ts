import { Router } from "express";
import { z } from "zod";
import { PricingPlan, Setting } from "../models";
import { requireAuth, requireSuperAdmin } from "../middleware/auth";
import { parse, idParam, notFound } from "../utils/http";
import { cleanHtml } from "../utils/sanitize";
import { getPricingPage, pricingPageBody, PRICING_PAGE_KEY } from "../utils/contentPages";

/** Pricing page texts + plans. Super admin only. */
const r = Router();
r.use(requireAuth, requireSuperAdmin);

const planBody = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  description: z.string().trim().max(300).optional(),
  price: z.number({ message: "Price is required" }).min(0, "Invalid price").max(1_000_000, "Invalid price"),
  period: z.string().trim().max(40).optional(),
  features: z.array(z.string().trim().min(1).max(200)).max(30, "At most 30 features").optional(),
  buttonText: z.string().trim().max(80).optional(),
  buttonUrl: z.union([z.literal(""), z.string().trim().url("Invalid link").max(300)]).optional(),
  highlighted: z.boolean().optional(),
  order: z.number().int().min(0).max(9999).optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

r.get("/page", async (_req, res) => {
  res.json(await getPricingPage());
});

r.put("/page", async (req, res) => {
  const b = parse(pricingPageBody, req.body);
  const value = { heading: b.heading, description: cleanHtml(b.description) };
  await Setting.findOneAndUpdate({ key: PRICING_PAGE_KEY }, { value }, { upsert: true });
  res.json(value);
});

r.get("/plans", async (_req, res) => {
  res.json({ items: await PricingPlan.find().sort({ order: 1, createdAt: 1 }).lean() });
});

r.post("/plans", async (req, res) => {
  const b = parse(planBody, req.body);
  if (b.order === undefined) {
    const last = await PricingPlan.findOne().sort({ order: -1 }).select("order").lean();
    b.order = (last?.order ?? 0) + 1;
  }
  res.status(201).json(await PricingPlan.create(b));
});

r.patch("/plans/:id", async (req, res) => {
  const b = parse(planBody.partial(), req.body);
  const doc = await PricingPlan.findByIdAndUpdate(idParam(req), b, { returnDocument: "after", runValidators: true });
  if (!doc) throw notFound("Plan");
  res.json(doc);
});

r.delete("/plans/:id", async (req, res) => {
  const doc = await PricingPlan.findByIdAndDelete(idParam(req));
  if (!doc) throw notFound("Plan");
  res.json({ message: "Plan deleted" });
});

export default r;
