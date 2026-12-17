import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase/server";
import { ADDONS } from "@/lib/plans";

export const runtime = "nodejs";

function planOf(item?: string) {
  return item?.startsWith("pro") ? "pro" : item?.startsWith("growth") ? "growth" : null;
}

export async function POST(req: Request) {
  const sig = req.headers.get("stripe-signature");
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, sig!, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return NextResponse.json({ error: "Bad signature" }, { status: 400 });
  }
  const db = supabaseAdmin();

  if (event.type === "checkout.session.completed") {
    const s = event.data.object as Stripe.Checkout.Session;
    const businessId = s.metadata?.business_id;
    const item = s.metadata?.item;
    if (!businessId || !item) return NextResponse.json({ ok: true });
    const plan = planOf(item);
    if (plan && s.subscription) {
      const sub = await stripe().subscriptions.retrieve(String(s.subscription));
      await db.from("subscriptions").upsert({
        business_id: businessId, plan, stripe_customer_id: String(s.customer), stripe_subscription_id: sub.id,
        status: sub.status, current_period_end: new Date(sub.current_period_end * 1000).toISOString(),
      });
      await db.from("businesses").update({ plan }).eq("id", businessId);
    } else if (item === "scan") {
      const { data } = await db.from("scan_credits").select("extra").eq("business_id", businessId).maybeSingle();
      await db.from("scan_credits").upsert({ business_id: businessId, extra: (data?.extra || 0) + 1 });
    } else if (item === "boost" || item === "featured" || item === "top") {
      const days = ADDONS[item].days;
      await db.from("sponsorships").upsert({
        business_id: businessId, tier: item, post_id: s.metadata?.post_id || null, stripe_ref: s.id,
        ends_at: new Date(Date.now() + days * 86400000).toISOString(),
      }, { onConflict: "stripe_ref" });
    }
  }

  if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
    const sub = event.data.object as Stripe.Subscription;
    const businessId = sub.metadata?.business_id;
    if (businessId) {
      const active = sub.status === "active" || sub.status === "trialing";
      await db.from("subscriptions").update({ status: sub.status, current_period_end: new Date(sub.current_period_end * 1000).toISOString() }).eq("stripe_subscription_id", sub.id);
      await db.from("businesses").update({ plan: active ? planOf(sub.metadata?.item) || "free" : "free" }).eq("id", businessId);
    }
  }
  return NextResponse.json({ ok: true });
}
