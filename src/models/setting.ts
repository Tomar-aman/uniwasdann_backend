import { Schema, model } from "mongoose";

export interface ISetting { key: string; value: any; updatedAt: Date }

const settingSchema = new Schema<ISetting>(
  { key: { type: String, required: true, unique: true }, value: { type: Schema.Types.Mixed, default: {} } },
  { timestamps: true }
);

export const Setting = model<ISetting>("Setting", settingSchema);
