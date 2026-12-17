import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { supabaseServer } from "@/lib/supabase/server";
import { PRICE_ENV, type CheckoutItem } from "@/lib/plans";
import { siteUrl } from "@/lib/util";

const SUBS: CheckoutItem[] = ["growth_monthly", "growth_yearly", "pro_monthly", "pro_yearly"];

export async function POST(req: Request) {
  const fd = await req.formData();
  const item = String(fd.get("item")) as CheckoutItem;
  const businessId = String(fd.get("business_id") || "");
  const postId = String(fd.get("post_id") || "");
  if (!(item in PRICE_ENV)) return NextResponse.json({ error: "Unknown item" }, { status: 400 });

  const sb = supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return NextResponse.redirect(new URL("/login?next=/pricing", siteUrl()), 303);
  const { data: biz } = await sb.from("businesses").select("id,name,category_slug").eq("id", businessId).eq("owner_id", auth.user.id).maybeSingle();
  if (!biz) return NextResponse.redirect(new URL("/dashboard?need=business", siteUrl()), 303);

  if (item === "top") {
    // One Top sponsor per category at a time.
    const { data: taken } = await sb.from("sponsorships").select("id, businesses!inner(category_slug)").eq("tier", "top").gt("ends_at", new Date().toISOString()).eq("businesses.category_slug", biz.category_slug).neq("business_id", biz.id).limit(1);
    if (taken && taken.length) return NextResponse.redirect(new URL("/pricing?taken=top", siteUrl()), 303);
  }

  const price = process.env[PRICE_ENV[item]];
  if (!price) return NextResponse.json({ error: `${PRICE_ENV[item]} is not set` }, { status: 500 });
  const isSub = SUBS.includes(item);
  const session = await stripe().checkout.sessions.create({
    mode: isSub ? "subscription" : "payment",
    line_items: [{ price, quantity: 1 }],
    customer_email: auth.user.email,
    client_reference_id: biz.id,
    metadata: { business_id: biz.id, item, post_id: postId },
    ...(isSub ? { subscription_data: { metadata: { business_id: biz.id, item } } } : {}),
    success_url: `${siteUrl()}/dashboard?paid=${item}`,
    cancel_url: `${siteUrl()}/pricing`,
  });
  return NextResponse.redirect(session.url!, 303);
}
