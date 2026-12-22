import { cache } from "react";
import { supabaseServer } from "./supabase/server";
import { SUPPORT_EMAIL } from "./site";

export type SiteSettings = {
  banner_on: boolean; banner_text: string; support_email: string;
  allow_listings: boolean; allow_reviews: boolean; allow_posts: boolean; allow_quotes: boolean;
};
const DEFAULTS: SiteSettings = { banner_on: false, banner_text: "", support_email: "", allow_listings: true, allow_reviews: true, allow_posts: true, allow_quotes: true };

/** Settings from /admin/settings. Falls back to the defaults if migration 0006 hasn't been run. */
export const getSettings = cache(async (): Promise<SiteSettings> => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return DEFAULTS;
  const { data } = await supabaseServer().from("site_settings").select("*").maybeSingle();
  return data ? (data as SiteSettings) : DEFAULTS;
});

export const supportEmail = async () => (await getSettings()).support_email || SUPPORT_EMAIL;

/** The database's "… are paused right now" message, or the given fallback. */
export const pausedOr = (dbMessage: string, fallback: string) => (dbMessage.includes("paused right now") ? dbMessage : fallback);
