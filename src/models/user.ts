import { Schema, model, Types } from "mongoose";
import { softDelete, NOT_DELETED } from "./softDelete";

export type Role = "superadmin" | "company";
export type Status = "active" | "inactive";

export interface IUser {
  name: string;
  email: string;
  password: string;
  role: Role;
  company?: Types.ObjectId | null;
  status: Status;
  lastLoginAt?: Date | null;
  passwordChangedAt?: Date | null;
  resetTokenHash?: string | null;
  resetTokenExpires?: Date | null;
  createdBy?: Types.ObjectId | null;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, trim: true, default: "" },
    email: { type: String, required: true, trim: true, lowercase: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ["superadmin", "company"], required: true, index: true },
    company: { type: Schema.Types.ObjectId, ref: "Company", default: null, index: true },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
    resetTokenHash: { type: String, default: null, select: false },
    resetTokenExpires: { type: Date, default: null, select: false },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);
softDelete(userSchema);
// e-mail is unique among users that are not deleted
userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: NOT_DELETED });

export const User = model<IUser>("User", userSchema);
