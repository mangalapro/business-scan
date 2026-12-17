import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { supabaseServer } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/util";

export async function POST(req: Request) {
  const fd = await req.formData();
  const sb = supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return NextResponse.redirect(new URL("/login", siteUrl()), 303);
  const { data: sub } = await sb.from("subscriptions").select("stripe_customer_id").eq("business_id", String(fd.get("business_id"))).maybeSingle();
  if (!sub?.stripe_customer_id) return NextResponse.redirect(new URL("/pricing", siteUrl()), 303);
  const portal = await stripe().billingPortal.sessions.create({ customer: sub.stripe_customer_id, return_url: `${siteUrl()}/dashboard` });
  return NextResponse.redirect(portal.url, 303);
}
