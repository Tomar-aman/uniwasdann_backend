import { env } from "../config/env";
import { connectDb } from "../db";
import { User } from "../models";
import { hashPassword } from "../utils/password";
import mongoose from "mongoose";

/** Creates the first super admin from SEED_ADMIN_* (does nothing if the e-mail exists). */
(async () => {
  const email = (process.env.SEED_ADMIN_EMAIL || "").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || "";
  if (!email || password.length < 8) throw new Error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (min 8 chars) in .env");
  await connectDb(env.mongoUri);
  if (await User.exists({ email })) console.log(`[seed] ${email} already exists`);
  else {
    await User.create({ name: process.env.SEED_ADMIN_NAME || "Super Admin", email, password: await hashPassword(password), role: "superadmin" });
    console.log(`[seed] super admin ${email} created`);
  }
  await mongoose.disconnect();
})().catch(e => { console.error(`\n[seed] ${e instanceof Error ? e.message : e}\n`); process.exit(1); });
