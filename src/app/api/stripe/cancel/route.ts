import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { supabaseServer } from "@/lib/supabase/server";
import { isAddon } from "@/lib/plans";
import { siteUrl } from "@/lib/util";

/**
 * Cancels a plan or add-on right away, so the customer is never charged again.
 * The Stripe webhook (customer.subscription.deleted) then updates the database and emails the confirmation.
 */
export async function POST(req: Request) {
  const fd = await req.formData();
  const businessId = String(fd.get("business_id") || "");
  const addon = String(fd.get("addon") || "");
  const sb = supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return NextResponse.redirect(new URL("/login?next=/dashboard", siteUrl()), 303);
  const { data: biz } = await sb.from("businesses").select("id").eq("id", businessId).eq("owner_id", auth.user.id).maybeSingle();
  if (!biz) return NextResponse.redirect(new URL("/dashboard", siteUrl()), 303);

  const { data: row } = isAddon(addon)
    ? await sb.from("business_addons").select("stripe_subscription_id").eq("business_id", biz.id).eq("addon", addon).maybeSingle()
    : await sb.from("subscriptions").select("stripe_subscription_id").eq("business_id", biz.id).maybeSingle();
  if (row?.stripe_subscription_id) {
    try { await stripe().subscriptions.cancel(row.stripe_subscription_id, { prorate: false }); }
    catch (e) { console.error("Cancel failed", e); return NextResponse.redirect(new URL(`/dashboard?b=${biz.id}&canceled=error`, siteUrl()), 303); }
  }
  return NextResponse.redirect(new URL(`/dashboard?b=${biz.id}&canceled=${isAddon(addon) ? addon : "plan"}`, siteUrl()), 303);
}
