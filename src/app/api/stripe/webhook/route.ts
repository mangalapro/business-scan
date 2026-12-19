import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase/server";
import { PRICE_ENV, isPaidPlan, type PaidPlan } from "@/lib/plans";

export const runtime = "nodejs";

/** Works out the plan from the Stripe price first (so plan changes in the billing portal count), then from metadata. */
function planOf(sub: Stripe.Subscription): PaidPlan | null {
  const priceId = sub.items?.data?.[0]?.price?.id;
  for (const [plan, env] of Object.entries(PRICE_ENV)) if (priceId && process.env[env] === priceId) return plan as PaidPlan;
  const meta = sub.metadata?.plan;
  return isPaidPlan(meta) ? meta : null;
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
    if (businessId && s.subscription) {
      const sub = await stripe().subscriptions.retrieve(String(s.subscription));
      const plan = planOf(sub);
      if (plan) {
        await db.from("subscriptions").upsert({
          business_id: businessId, plan, stripe_customer_id: String(s.customer), stripe_subscription_id: sub.id,
          status: sub.status, current_period_end: new Date(sub.current_period_end * 1000).toISOString(),
        });
        await db.from("businesses").update({ plan }).eq("id", businessId);
      }
    }
  }

  if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
    const sub = event.data.object as Stripe.Subscription;
    const businessId = sub.metadata?.business_id;
    if (businessId) {
      const active = event.type === "customer.subscription.updated" && (sub.status === "active" || sub.status === "trialing");
      const plan = planOf(sub);
      await db.from("subscriptions").update({ status: sub.status, ...(plan ? { plan } : {}), current_period_end: new Date(sub.current_period_end * 1000).toISOString() }).eq("stripe_subscription_id", sub.id);
      await db.from("businesses").update({ plan: active && plan ? plan : "free" }).eq("id", businessId);
    }
  }
  return NextResponse.json({ ok: true });
}
