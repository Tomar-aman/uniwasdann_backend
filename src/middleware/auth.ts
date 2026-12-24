import type { Request, Response, NextFunction } from "express";
import { User, IUser, Company } from "../models";
import { verifyToken } from "../utils/token";
import { HttpError, forbidden } from "../utils/http";
import type { HydratedDocument } from "mongoose";

declare global {
  namespace Express {
    interface Request { user?: HydratedDocument<IUser> }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!token) throw new HttpError(401, "Not logged in");
  let payload;
  try { payload = verifyToken(token); } catch { throw new HttpError(401, "Session expired"); }
  const user = await User.findById(payload.sub);
  if (!user || user.status !== "active") throw new HttpError(401, "Account not active");
  // token issued before the last password change is invalid
  if (user.passwordChangedAt && payload.iat * 1000 < user.passwordChangedAt.getTime() - 1000) throw new HttpError(401, "Session expired");
  if (user.role === "company") {
    if (!user.company) throw new HttpError(401, "No company linked to this account");
    const c = await Company.exists({ _id: user.company });
    if (!c) throw new HttpError(401, "Company no longer exists");
  }
  req.user = user;
  next();
}

export const requireSuperAdmin = (req: Request, _res: Response, next: NextFunction) => {
  if (req.user?.role !== "superadmin") throw forbidden("Super admin only");
  next();
};

export const isSuper = (req: Request) => req.user?.role === "superadmin";
