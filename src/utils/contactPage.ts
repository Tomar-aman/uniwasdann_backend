import { z } from "zod";
import { Setting } from "../models";

/** Texts of the public contact page ("Kontakt"), stored in the settings collection. */
export interface ContactPage {
  heading: string;      // "Kontakt"
  description: string;  // rich text under the heading
  boxTitle: string;     // "Kontaktieren Sie uns gerne:"
  phone: string;
  timing: string;       // "Mo. - Fr. 9:00 bis 17:00 Uhr"
  email: string;
  formText: string;     // rich text below the form (consent / privacy notice)
}

export const CONTACT_PAGE_KEY = "contactPage";

export const CONTACT_PAGE_DEFAULTS: ContactPage = {
  heading: "Kontakt",
  description: "<p>Du hast Fragen? Schreib uns – wir melden uns schnellstmöglich bei dir.</p>",
  boxTitle: "Kontaktieren Sie uns gerne:",
  phone: "",
  timing: "Mo. - Fr. 9:00 bis 17:00 Uhr",
  email: "",
  formText: "",
};

const optEmail = z.union([z.literal(""), z.string().trim().email("Invalid e-mail")]);

export const contactPageBody = z.object({
  heading: z.string().trim().min(1, "Page heading is required").max(150),
  description: z.string().max(5000),
  boxTitle: z.string().trim().max(150),
  phone: z.string().trim().max(40),
  timing: z.string().trim().max(150),
  email: optEmail,
  formText: z.string().max(5000),
});

export async function getContactPage(): Promise<ContactPage> {
  const s = await Setting.findOne({ key: CONTACT_PAGE_KEY }).lean();
  return { ...CONTACT_PAGE_DEFAULTS, ...((s?.value || {}) as Partial<ContactPage>) };
}
