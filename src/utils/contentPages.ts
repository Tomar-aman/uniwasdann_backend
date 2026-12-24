import { z } from "zod";
import { Setting } from "../models";

/* ---------- pricing page texts ---------- */

export interface PricingPage { heading: string; description: string }
export const PRICING_PAGE_KEY = "pricingPage";
export const PRICING_PAGE_DEFAULTS: PricingPage = {
  heading: "Preise & Tarife",
  description: "<p>Der passende Tarif für jeden Bedarf – jederzeit anpassbar und ohne versteckte Kosten.</p>",
};
export const pricingPageBody = z.object({
  heading: z.string().trim().min(1, "Page heading is required").max(150),
  description: z.string().max(5000),
});
export async function getPricingPage(): Promise<PricingPage> {
  const s = await Setting.findOne({ key: PRICING_PAGE_KEY }).lean();
  return { ...PRICING_PAGE_DEFAULTS, ...((s?.value || {}) as Partial<PricingPage>) };
}

/* ---------- legal pages (privacy & terms, imprint) ---------- */

export const LEGAL_SLUGS = ["privacy", "imprint"] as const;
export type LegalSlug = (typeof LEGAL_SLUGS)[number];
export interface LegalPage { title: string; content: string; updatedAt?: string }
const LEGAL_DEFAULTS: Record<LegalSlug, LegalPage> = {
  privacy: { title: "Datenschutz & AGB", content: "" },
  imprint: { title: "Impressum", content: "" },
};
export const legalSlug = z.enum(LEGAL_SLUGS);
export const legalPageBody = z.object({
  title: z.string().trim().min(1, "Title is required").max(150),
  content: z.string().max(200000),
});
export const legalKey = (slug: LegalSlug) => `legal:${slug}`;
export async function getLegalPage(slug: LegalSlug): Promise<LegalPage> {
  const s = await Setting.findOne({ key: legalKey(slug) }).lean();
  return { ...LEGAL_DEFAULTS[slug], ...((s?.value || {}) as Partial<LegalPage>), ...(s ? { updatedAt: s.updatedAt.toISOString() } : {}) };
}
