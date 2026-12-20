import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase/server";
import { PRICE_ENV, isPaidPlan, isAddon, ADDONS, PLANS, type PaidPlan } from "@/lib/plans";
import { sendEmail, cancellationEmail } from "@/lib/email";
import { siteUrl } from "@/lib/util";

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

  // ---- Unsubscribe email: sent as soon as a plan or add-on is canceled (right away, or set to end with the period). ----
  if (event.type === "customer.subscription.deleted" || event.type === "customer.subscription.updated") {
    const sub = event.data.object as Stripe.Subscription;
    const prev = (event.data as { previous_attributes?: Partial<Stripe.Subscription> }).previous_attributes;
    const deleted = event.type === "customer.subscription.deleted";
    const scheduled = !deleted && sub.cancel_at_period_end && prev?.cancel_at_period_end === false;
    if (deleted || scheduled) {
      try {
        const customer = await stripe().customers.retrieve(String(sub.customer));
        const to = !customer.deleted ? customer.email : null;
        const { data: biz } = await db.from("businesses").select("name").eq("id", sub.metadata?.business_id || "").maybeSingle();
        const addon = sub.metadata?.addon; const plan = planOf(sub);
        const item = isAddon(addon) ? `${ADDONS[addon].name} add-on` : plan ? `${PLANS[plan].name} plan` : "Business Scan subscription";
        const mail = cancellationEmail({
          businessName: biz?.name || "your business", item, siteUrl: siteUrl(),
          endedAt: new Date((sub.canceled_at || Math.floor(Date.now() / 1000)) * 1000),
          accessUntil: scheduled ? new Date(sub.current_period_end * 1000) : undefined,
        });
        if (to) await sendEmail(to, mail.subject, mail.html);
      } catch (e) { console.error("Cancellation email failed", e); }
    }
  }

  // ---- $1/mo add-ons (logo, license). Kept apart from plans so they never change the business's plan. ----
  const addonSub = async (sub: Stripe.Subscription, customer?: string) => {
    const businessId = sub.metadata?.business_id; const addon = sub.metadata?.addon;
    if (!businessId || !isAddon(addon)) return false;
    await db.from("business_addons").upsert({
      business_id: businessId, addon, stripe_subscription_id: sub.id, status: sub.status, trial_used: true,
      ...(customer ? { stripe_customer_id: customer } : {}),
      current_period_end: new Date(sub.current_period_end * 1000).toISOString(), updated_at: new Date().toISOString(),
    });
    return true;
  };
  if (event.type === "checkout.session.completed") {
    const s = event.data.object as Stripe.Checkout.Session;
    if (s.metadata?.addon && s.subscription) {
      await addonSub(await stripe().subscriptions.retrieve(String(s.subscription)), String(s.customer));
      return NextResponse.json({ ok: true });
    }
  }
  if ((event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted")
    && isAddon((event.data.object as Stripe.Subscription).metadata?.addon)) {
    const sub = event.data.object as Stripe.Subscription;
    await addonSub(event.type === "customer.subscription.deleted" ? { ...sub, status: "canceled" } as Stripe.Subscription : sub);
    return NextResponse.json({ ok: true });
  }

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
