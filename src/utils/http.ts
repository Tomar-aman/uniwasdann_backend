import type { Request } from "express";
import { z, ZodType } from "zod";
import { isValidObjectId } from "mongoose";

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

export const badRequest = (msg: string, details?: unknown) => new HttpError(400, msg, details);
export const notFound = (what = "Resource") => new HttpError(404, `${what} not found`);
export const forbidden = (msg = "Not allowed") => new HttpError(403, msg);

export function parse<T extends ZodType>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw badRequest("Validation failed", r.error.issues.map(i => ({ path: i.path.join("."), message: i.message })));
  }
  return r.data;
}

export function idParam(req: Request, name = "id"): string {
  const v = String(req.params[name] ?? "");
  if (!isValidObjectId(v)) throw notFound();
  return v;
}

export const objectId = z.string().refine(v => isValidObjectId(v), "Invalid id");

export interface ListQuery { page: number; limit: number; skip: number; search: string; status?: "active" | "inactive"; trash: boolean; sort: Record<string, 1 | -1> }

export function listQuery(q: Request["query"], sortable: string[] = ["createdAt", "updatedAt", "name"]): ListQuery {
  const page = Math.max(1, parseInt(String(q.page ?? "1"), 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(String(q.limit ?? "20"), 10) || 20));
  const search = String(q.search ?? "").trim().slice(0, 100);
  const status = q.status === "active" || q.status === "inactive" ? q.status : undefined;
  const trash = q.trash === "true" || q.trash === "1";
  const sortBy = sortable.includes(String(q.sortBy)) ? String(q.sortBy) : "createdAt";
  const dir = q.sortDir === "asc" ? 1 : -1;
  return { page, limit, skip: (page - 1) * limit, search, status, trash, sort: { [sortBy]: dir } };
}

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const searchRegex = (s: string) => new RegExp(escapeRegex(s), "i");
