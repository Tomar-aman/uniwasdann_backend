import { Schema, model, Types } from "mongoose";
import { softDelete } from "./softDelete";
import { fileSchema, StoredFile } from "./file";
import type { Status } from "./user";

export interface IJob {
  company: Types.ObjectId;
  title: string;
  jobTypes: Types.ObjectId[];
  status: Status;
  applicationEmail: string;
  phone: string;
  website: string;
  description: string;
  images: StoredFile[];
  documents: StoredFile[];
  createdBy?: Types.ObjectId | null;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const jobSchema = new Schema<IJob>(
  {
    company: { type: Schema.Types.ObjectId, ref: "Company", required: true, index: true },
    title: { type: String, required: true, trim: true },
    jobTypes: [{ type: Schema.Types.ObjectId, ref: "JobType", index: true }],
    status: { type: String, enum: ["active", "inactive"], default: "active", index: true },
    applicationEmail: { type: String, trim: true, lowercase: true, default: "" },
    phone: { type: String, trim: true, default: "" },
    website: { type: String, trim: true, default: "" },
    description: { type: String, default: "" },
    images: { type: [fileSchema], default: [] },
    documents: { type: [fileSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);
softDelete(jobSchema);

export const Job = model<IJob>("Job", jobSchema);
