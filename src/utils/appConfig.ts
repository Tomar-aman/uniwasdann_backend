import { z } from "zod";
import { Setting } from "../models";

/** App-wide settings managed in the admin panel (Settings → App). */
export interface AppConfig {
  /** "device" = German, or English when the phone's language is English. */
  language: "de" | "en" | "device";
}

export const APP_CONFIG_KEY = "app";
export const APP_CONFIG_DEFAULTS: AppConfig = { language: "de" };
export const appConfigBody = z.object({ language: z.enum(["de", "en", "device"]) });

export async function getAppConfig(): Promise<AppConfig> {
  const s = await Setting.findOne({ key: APP_CONFIG_KEY }).lean();
  return { ...APP_CONFIG_DEFAULTS, ...((s?.value || {}) as Partial<AppConfig>) };
}
