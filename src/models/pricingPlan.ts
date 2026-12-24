import { Schema, model } from "mongoose";
import type { Status } from "./user";

export interface IPricingPlan {
  name: string;
  description: string;
  price: number;
  period: string;       // "Monat"
  features: string[];
  buttonText: string;   // "Jetzt Basic-Tarif starten"
  buttonUrl: string;    // optional – empty: the app opens the contact screen
  highlighted: boolean; // "recommended" plan
  order: number;
  status: Status;
  createdAt: Date;
  updatedAt: Date;
}

const pricingPlanSchema = new Schema<IPricingPlan>(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    price: { type: Number, required: true, min: 0 },
    period: { type: String, default: "Monat", trim: true },
    features: { type: [String], default: [] },
    buttonText: { type: String, default: "", trim: true },
    buttonUrl: { type: String, default: "", trim: true },
    highlighted: { type: Boolean, default: false },
    order: { type: Number, default: 0, index: true },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
  },
  { timestamps: true }
);

export const PricingPlan = model<IPricingPlan>("PricingPlan", pricingPlanSchema);
