import { Schema } from "mongoose";

export interface StoredFile { url: string; name: string; size: number; mimeType: string }

export const fileSchema = new Schema<StoredFile>(
  { url: { type: String, required: true }, name: { type: String, required: true }, size: Number, mimeType: String },
  { _id: false }
);
