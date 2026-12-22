import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { getUser, supabaseAdmin } from "./supabase/server";

export type Admin = { id: string; name: string };

/** Is the signed-in person a site admin? Returns null for everyone else. */
export const getAdmin = cache(async (): Promise<Admin | null> => {
  const user = await getUser();
  if (!user || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const { data } = await supabaseAdmin().from("profiles").select("id,display_name,is_admin").eq("id", user.id).maybeSingle();
  return data?.is_admin ? { id: data.id, name: data.display_name } : null;
});

/** Call first in every admin page and every admin action. Layouts alone don't protect pages or actions. */
export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) {
    if (!(await getUser())) redirect("/login?next=/admin");
    notFound(); // Signed in but not an admin: don't reveal that the page exists.
  }
  return { admin, db: supabaseAdmin() };
}

export const LIVE_SUB = ["active", "trialing", "past_due", "unpaid"];

/** Stripe subscriptions still running for a business (plan and add-ons). */
export async function liveSubscriptions(db: ReturnType<typeof supabaseAdmin>, businessId: string) {
  const [plan, addons] = await Promise.all([
    db.from("subscriptions").select("plan").eq("business_id", businessId).in("status", LIVE_SUB),
    db.from("business_addons").select("addon").eq("business_id", businessId).in("status", LIVE_SUB),
  ]);
  if (plan.error || addons.error) throw new Error("Couldn't check this listing's billing, so nothing was changed. Try again.");
  return { plan: plan.data.length > 0, addons: addons.data.length > 0 };
}

export const PER_PAGE = 25;
export const pageOf = (v?: string) => Math.min(10000, Math.max(1, Math.floor(Number(v)) || 1));
export const rangeOf = (page: number) => [(page - 1) * PER_PAGE, page * PER_PAGE - 1] as const;
/** Makes typed text safe to use inside a PostgREST filter. */
export const clean = (v?: string) => (v || "").replace(/[%,()\\*"]/g, " ").trim().slice(0, 80);
export const when = (d: string) => new Date(d).toLocaleString("en-US", { timeZone: "America/Los_Angeles", dateStyle: "medium", timeStyle: "short" });
