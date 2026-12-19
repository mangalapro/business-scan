import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { supabaseServer } from "@/lib/supabase/server";
import { PRICE_ENV, isPaidPlan } from "@/lib/plans";
import { siteUrl } from "@/lib/util";

export async function POST(req: Request) {
  const fd = await req.formData();
  const plan = String(fd.get("plan"));
  const businessId = String(fd.get("business_id") || "");
  if (!isPaidPlan(plan)) return NextResponse.json({ error: "Unknown plan" }, { status: 400 });

  const sb = supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return NextResponse.redirect(new URL("/login?next=/pricing", siteUrl()), 303);
  const { data: biz } = await sb.from("businesses").select("id").eq("id", businessId).eq("owner_id", auth.user.id).maybeSingle();
  if (!biz) return NextResponse.redirect(new URL("/dashboard?need=business", siteUrl()), 303);

  const price = process.env[PRICE_ENV[plan]];
  if (!price) return NextResponse.json({ error: `${PRICE_ENV[plan]} is not set` }, { status: 500 });
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price, quantity: 1 }],
    customer_email: auth.user.email,
    client_reference_id: biz.id,
    metadata: { business_id: biz.id, plan },
    subscription_data: { metadata: { business_id: biz.id, plan } },
    success_url: `${siteUrl()}/dashboard?paid=${plan}`,
    cancel_url: `${siteUrl()}/pricing`,
  });
  return NextResponse.redirect(session.url!, 303);
}
