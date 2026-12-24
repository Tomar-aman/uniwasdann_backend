import { z } from "zod";
import { Setting } from "../models";

/**
 * Texts of the app's main screens (Welcome, Start, Unternehmen, Jobs, Favoriten),
 * managed in the admin panel (App screens → Screen texts). German only:
 * the app shows them when its language is German and uses its own
 * translations otherwise.
 */
export const SCREEN_TEXTS_KEY = "screenTexts";

export const SCREEN_TEXTS_DEFAULTS = {
  welcomeTitle: "Weiter als Nutzer",
  welcomeSub: "Entdecke TOP-Unternehmen und Jobs in deiner Region!",
  welcomeBtn: "Jetzt entdecken",
  welcomeEmployerText: "ZUGANG FÜR UNTERNEHMEN:",
  welcomeEmployerLink: "Hier anmelden",
  welcomePill: "WILLKOMMEN",
  startTitle: "Finde deinen Traumjob mit Uni was dann?",
  startBody:
    "Entdecke renommierte Unternehmen aus deiner Region mit attraktiven Praktikums-, Studien-, Fachkräfte- und Ausbildungsangeboten. Los geht's! 🚀",
  startCardTitle: "Clever informieren in deiner UniStadt!",
  startCardSub: "Wähle deine Stadt und entdecke die Unternehmen dort.",
  startSearchBtn: "SUCHE STARTEN",
  companiesHeadTitle: "Entdecke TOP-Unternehmen",
  companiesHeadSub: "Lerne interessante Unternehmen kennen und entdecke vielfältige Karriere- und Jobmöglichkeiten.",
  jobsHeadTitle: "Finde deinen Traumjob!",
  jobsHeadSub: "Entdecke attraktive Stellenangebote und vielfältige Karrieremöglichkeiten.",
  favoritesTitle: "Meine Favoriten",
  favoritesSub: "Deine gespeicherten Jobs und Unternehmen an einem Ort.",
};
export type ScreenTexts = typeof SCREEN_TEXTS_DEFAULTS;

const title = (max = 80) => z.string().trim().min(1, "Required").max(max);
const sub = z.string().trim().max(400);

export const screenTextsBody = z.object({
  welcomeTitle: title(),
  welcomeSub: sub,
  welcomeBtn: title(30),
  welcomeEmployerText: title(60),
  welcomeEmployerLink: title(30),
  welcomePill: title(40),
  startTitle: title(),
  startBody: sub,
  startCardTitle: title(),
  startCardSub: sub,
  startSearchBtn: title(30),
  companiesHeadTitle: title(),
  companiesHeadSub: sub,
  jobsHeadTitle: title(),
  jobsHeadSub: sub,
  favoritesTitle: title(),
  favoritesSub: sub,
});

export async function getScreenTexts(): Promise<ScreenTexts> {
  const s = await Setting.findOne({ key: SCREEN_TEXTS_KEY }).lean();
  return { ...SCREEN_TEXTS_DEFAULTS, ...((s?.value || {}) as Partial<ScreenTexts>) };
}
