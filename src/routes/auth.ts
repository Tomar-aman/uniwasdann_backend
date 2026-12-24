import { Router } from "express";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { User, Company } from "../models";
import { requireAuth } from "../middleware/auth";
import { HttpError, parse, badRequest } from "../utils/http";
import { checkPassword, hashPassword, randomToken, sha256 } from "../utils/password";
import { signToken } from "../utils/token";
import { sendMail, resetEmail } from "../utils/mail";
import { env } from "../config/env";

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { message: "Too many attempts, try again later" } });

export const passwordRule = z.string().min(8, "At least 8 characters").max(128);
const RESET_MINUTES = 60;

async function me(userId: string) {
  const u = await User.findById(userId).populate({ path: "company", select: "name logo status" }).lean();
  if (!u) return null;
  const { password, resetTokenHash, resetTokenExpires, ...safe } = u as any;
  return safe;
}

r.post("/login", limiter, async (req, res) => {
  const b = parse(z.object({ email: z.string().email(), password: z.string().min(1) }), req.body);
  const user = await User.findOne({ email: b.email.toLowerCase() }).select("+password");
  const ok = user && (await checkPassword(b.password, user.password));
  if (!user || !ok) throw new HttpError(401, "Wrong e-mail or password");
  if (user.status !== "active") throw new HttpError(403, "Your account is inactive");
  if (user.role === "company" && !(user.company && (await Company.exists({ _id: user.company })))) throw new HttpError(403, "No company linked to this account");
  user.lastLoginAt = new Date();
  await user.save();
  res.json({ token: signToken({ sub: String(user._id), role: user.role }), user: await me(String(user._id)) });
});

r.get("/me", requireAuth, async (req, res) => {
  res.json(await me(String(req.user!._id)));
});

r.patch("/me", requireAuth, async (req, res) => {
  const b = parse(z.object({ name: z.string().trim().max(100) }), req.body);
  req.user!.name = b.name;
  await req.user!.save();
  res.json(await me(String(req.user!._id)));
});

r.post("/change-password", requireAuth, async (req, res) => {
  const b = parse(z.object({ currentPassword: z.string().min(1), newPassword: passwordRule }), req.body);
  const u = await User.findById(req.user!._id).select("+password");
  if (!u || !(await checkPassword(b.currentPassword, u.password))) throw badRequest("Current password is wrong");
  u.password = await hashPassword(b.newPassword);
  u.passwordChangedAt = new Date();
  await u.save();
  res.json({ token: signToken({ sub: String(u._id), role: u.role }), message: "Password changed" });
});

r.post("/forgot-password", limiter, async (req, res) => {
  const b = parse(z.object({ email: z.string().email() }), req.body);
  const u = await User.findOne({ email: b.email.toLowerCase(), status: "active" });
  if (u) {
    const token = randomToken();
    await User.updateOne({ _id: u._id }, { resetTokenHash: sha256(token), resetTokenExpires: new Date(Date.now() + RESET_MINUTES * 60000) });
    const link = `${env.adminUrl}/reset-password?token=${token}`;
    const m = resetEmail({ link, minutes: RESET_MINUTES });
    try { await sendMail(u.email, m.subject, m.html); } catch (e) { console.error("[mail] reset", e); }
  }
  // same answer either way, so e-mails cannot be probed
  res.json({ message: "If the e-mail exists, a reset link has been sent" });
});

r.post("/reset-password", limiter, async (req, res) => {
  const b = parse(z.object({ token: z.string().min(10), password: passwordRule }), req.body);
  const u = await User.findOne({ resetTokenHash: sha256(b.token), resetTokenExpires: { $gt: new Date() } });
  if (!u) throw badRequest("The link is invalid or has expired");
  await User.updateOne(
    { _id: u._id },
    { password: await hashPassword(b.password), passwordChangedAt: new Date(), resetTokenHash: null, resetTokenExpires: null }
  );
  res.json({ message: "Password updated" });
});

export default r;
