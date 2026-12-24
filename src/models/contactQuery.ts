import { Schema, model } from "mongoose";
import { softDelete } from "./softDelete";

export type QueryStatus = "new" | "read";

export interface IContactQuery {
  company: string;
  email: string;
  phone: string;
  description: string;
  consent: boolean;
  status: QueryStatus;
  ip?: string;
  userAgent?: string;
  readAt?: Date | null;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const contactQuerySchema = new Schema<IContactQuery>(
  {
    company: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    consent: { type: Boolean, required: true },
    status: { type: String, enum: ["new", "read"], default: "new", index: true },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "" },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);
softDelete(contactQuerySchema);
contactQuerySchema.index({ createdAt: -1 });

export const ContactQuery = model<IContactQuery>("ContactQuery", contactQuerySchema);
