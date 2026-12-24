import { Schema, model, Types } from "mongoose";
import { softDelete } from "./softDelete";
import { fileSchema, StoredFile } from "./file";
import type { Status } from "./user";

export interface ICompany {
  name: string;
  logo?: StoredFile | null;
  industry?: Types.ObjectId | null;
  cities: Types.ObjectId[];
  status: Status;
  email: string;
  phone: string;
  mobile: string;
  website: string;
  address: { street: string; zip: string; city: string };
  description: string;
  images: StoredFile[];
  documents: StoredFile[];
  videos: string[];
  createdBy?: Types.ObjectId | null;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const companySchema = new Schema<ICompany>(
  {
    name: { type: String, required: true, trim: true },
    logo: { type: fileSchema, default: null },
    industry: { type: Schema.Types.ObjectId, ref: "Industry", default: null, index: true },
    cities: [{ type: Schema.Types.ObjectId, ref: "City", index: true }],
    status: { type: String, enum: ["active", "inactive"], default: "active", index: true },
    email: { type: String, trim: true, lowercase: true, default: "" },
    phone: { type: String, trim: true, default: "" },
    mobile: { type: String, trim: true, default: "" },
    website: { type: String, trim: true, default: "" },
    address: {
      street: { type: String, trim: true, default: "" },
      zip: { type: String, trim: true, default: "" },
      city: { type: String, trim: true, default: "" },
    },
    description: { type: String, default: "" },
    images: { type: [fileSchema], default: [] },
    documents: { type: [fileSchema], default: [] },
    videos: { type: [String], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);
softDelete(companySchema);
companySchema.index({ name: "text" });

export const Company = model<ICompany>("Company", companySchema);
