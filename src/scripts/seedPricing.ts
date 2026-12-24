import mongoose from "mongoose";
import { env } from "../config/env";
import { connectDb } from "../db";
import { PricingPlan } from "../models";

/** Adds the three starter plans (Basic, Classic, Premium). Does nothing if any plan exists. */
const PLANS = [
  {
    name: "Basic", price: 39, order: 1, description: "Perfekt zum Testen für kleine Unternehmen und Start-Ups",
    buttonText: "Jetzt Basic-Tarif starten",
    features: ["Individuelles Firmenprofil mit Logo", "Kontaktdaten / Vorstellung Unternehmen", "Telefonsupport Mo-Fr 8-18 Uhr"],
  },
  {
    name: "Classic", price: 79, order: 2, description: "Perfekt für aufstrebende Unternehmen",
    buttonText: "Jetzt Classic-Tarif starten",
    features: ["Individuelles Firmenprofil mit Logo", "Kontaktdaten / Vorstellung Unternehmen", "Telefonsupport Mo-Fr 8-18 Uhr", "Bildergalerie", "1 Stellenanzeige zur Veröffentlichung"],
  },
  {
    name: "Premium", price: 150, order: 3, description: "Full-Service-Angebot",
    buttonText: "Jetzt Premium-Tarif starten",
    features: [
      "Individuelles Firmenprofil mit Logo", "Kontaktdaten / Vorstellung Unternehmen", "Bildergalerie",
      "bis zu 3 Stellenanzeigen zur Veröffentlichung mit separaten Landing Pages",
      "Individuelle Werbeanzeige zur Ansicht & zum Download als PDF/JPG Datei", "Premium Telefonsupport Mo-Sa 8-18 Uhr",
    ],
  },
];

(async () => {
  await connectDb(env.mongoUri);
  const n = await PricingPlan.countDocuments();
  if (n) console.log(`[seed] ${n} plan(s) already exist – nothing added`);
  else {
    await PricingPlan.insertMany(PLANS.map(p => ({ ...p, period: "Monat" })));
    console.log(`[seed] ${PLANS.length} plans added`);
  }
  await mongoose.disconnect();
})().catch(e => { console.error(`\n[seed] ${e instanceof Error ? e.message : e}\n`); process.exit(1); });
