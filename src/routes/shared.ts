import { z } from "zod";
import { objectId } from "../utils/http";

export const fileZ = z.object({
  url: z.string().regex(/^\/uploads\/[\w\-/.]+$/, "Invalid file"),
  name: z.string().trim().min(1).max(200),
  size: z.number().nonnegative().optional(),
  mimeType: z.string().max(120).optional(),
});

const youtube = z.string().trim().url("Invalid link").refine(v => /^(https?:\/\/)?(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(v), "Only YouTube links");
const optText = (max: number) => z.string().trim().max(max).optional();
const optEmail = z.union([z.literal(""), z.string().trim().email("Invalid e-mail")]).optional();
const optUrl = z.union([z.literal(""), z.string().trim().max(300)]).optional();

export const companyBody = z.object({
  name: z.string().trim().min(1, "Company name is required").max(150),
  logo: fileZ.nullable().optional(),
  industry: objectId.nullable().optional(),
  cities: z.array(objectId).max(50).optional(),
  status: z.enum(["active", "inactive"]).optional(),
  email: optEmail,
  phone: optText(40),
  mobile: optText(40),
  website: optUrl,
  address: z.object({ street: optText(150), zip: optText(20), city: optText(100) }).optional(),
  description: z.string().max(20000).optional(),
  images: z.array(fileZ).max(20).optional(),
  documents: z.array(fileZ).max(20).optional(),
  videos: z.array(youtube).max(10).optional(),
});

export const jobBody = z.object({
  company: objectId.optional(),
  title: z.string().trim().min(1, "Job title is required").max(150),
  jobTypes: z.array(objectId).max(20).optional(),
  status: z.enum(["active", "inactive"]).optional(),
  applicationEmail: optEmail,
  phone: optText(40),
  website: optUrl,
  description: z.string().max(20000).optional(),
  images: z.array(fileZ).max(20).optional(),
  documents: z.array(fileZ).max(20).optional(),
});
