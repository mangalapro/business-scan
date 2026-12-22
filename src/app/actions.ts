"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { supabaseServer, supabaseAdmin } from "@/lib/supabase/server";
import { logActivity } from "@/lib/data";
import { slugify, siteUrl } from "@/lib/util";
import { runScan, scanConfigured } from "@/lib/scan";
import { SCAN_ALLOWANCE, type PlanKey } from "@/lib/plans";
import { STATES, geocodeAddress, findGooglePlace } from "@/lib/geo";
import { pausedOr } from "@/lib/settings";
import { CONSENT_VERSION, consentText } from "@/lib/consent";

type Result = { ok: boolean; message: string };
const fail = (message: string): Result => ({ ok: false, message });
const ok = (message: string): Result => ({ ok: true, message });

async function requireUser() {
  const sb = supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) redirect("/login");
  return { sb, user: data.user };
}

async function categoryOfBusiness(businessId: string) {
  const { data } = await supabaseServer().from("businesses").select("category_slug,slug").eq("id", businessId).single();
  return data;
}

// ---------- Auth ----------
export async function signUp(_: Result | null, fd: FormData): Promise<Result> {
  const p = z.object({ email: z.string().email(), password: z.string().min(8), name: z.string().min(1).max(60) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail("Enter your name, a valid email and a password of 8 or more characters.");
  const { error } = await supabaseServer().auth.signUp({
    email: p.data.email, password: p.data.password,
    options: { data: { display_name: p.data.name }, emailRedirectTo: `${siteUrl()}/auth/callback` },
  });
  if (error) return fail(error.message);
  return ok("Check your email to confirm your account, then sign in.");
}

export async function signIn(_: Result | null, fd: FormData): Promise<Result> {
  const { error } = await supabaseServer().auth.signInWithPassword({ email: String(fd.get("email")), password: String(fd.get("password")) });
  if (error) return fail("Email or password is wrong.");
  const next = String(fd.get("next") || "/");
  redirect(next.startsWith("/") ? next : "/");
}

export async function signOut() {
  await supabaseServer().auth.signOut();
  redirect("/");
}

// ---------- Business profile ----------
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

function readHours(fd: FormData) {
  const hours: Record<string, { open: string; close: string } | null> = {};
  for (const d of DAYS) {
    const closed = fd.get(`${d}_closed`) === "on";
    const open = String(fd.get(`${d}_open`) || ""), close = String(fd.get(`${d}_close`) || "");
    hours[d] = closed || !open || !close ? null : { open, close };
  }
  return hours;
}

const list = (v: FormDataEntryValue | null) => String(v || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20);

export async function saveBusiness(_: Result | null, fd: FormData): Promise<Result> {
  const { sb, user } = await requireUser();
  const schema = z.object({
    name: z.string().min(2).max(80), category_slug: z.string().min(2), description: z.string().max(1200),
    phone: z.string().max(30).optional(), website: z.string().url().or(z.literal("")).optional(), email: z.string().email().or(z.literal("")).optional(),
    street: z.string().max(120).optional(), zip: z.string().max(10).optional(), neighborhood: z.string().max(60).optional(),
    city: z.string().trim().min(2).max(60), state: z.string().length(2).refine((v) => v.toUpperCase() in STATES),
    price_level: z.coerce.number().int().min(1).max(3).optional(),
  });
  const p = schema.safeParse(Object.fromEntries(fd));
  if (!p.success) return fail("Check the form: " + p.error.issues.map((i) => i.path.join(".")).join(", "));
  const socials: Record<string, string> = {};
  for (const k of ["facebook", "instagram", "tiktok", "youtube", "x", "linkedin", "google", "yelp", "nextdoor"]) {
    const v = String(fd.get(`social_${k}`) || "").trim();
    if (v.startsWith("https://")) socials[k] = v;
  }
  let lat = fd.get("lat") ? Number(fd.get("lat")) : null, lng = fd.get("lng") ? Number(fd.get("lng")) : null;
  // Find the business on Google Maps from its name + address, every time it's added or its details are saved.
  const typedPlace = String(fd.get("google_place_id") || "").trim();
  const found = await findGooglePlace({ name: p.data.name, street: p.data.street, city: p.data.city, state: p.data.state.toUpperCase(), zip: p.data.zip });
  if ((lat == null || lng == null) && found?.lat != null && found?.lng != null) { lat = found.lat; lng = found.lng; }
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    // No map point typed in: place the business from its address (Google key) or ZIP code centre.
    const pt = await geocodeAddress({ street: p.data.street, city: p.data.city, state: p.data.state.toUpperCase(), zip: p.data.zip });
    lat = pt?.lat ?? null; lng = pt?.lng ?? null;
  }
  const row = {
    ...p.data, state: p.data.state.toUpperCase(), website: p.data.website || null, email: p.data.email || null,
    languages: list(fd.get("languages")).length ? list(fd.get("languages")) : ["English"],
    services: list(fd.get("services")), socials, hours: readHours(fd),
    lat, lng,
    google_place_id: found?.placeId || typedPlace || null, updated_at: new Date().toISOString(),
  };
  const id = String(fd.get("id") || "");
  if (id) {
    const { error } = await sb.from("businesses").update(row).eq("id", id).eq("owner_id", user.id);
    if (error) return fail(error.message);
  } else {
    const base = slugify(`${p.data.name} ${row.city}`);
    const { error } = await sb.from("businesses").insert({ ...row, owner_id: user.id, slug: `${base}-${Math.random().toString(36).slice(2, 6)}` });
    if (error) return fail(error.message);
  }
  revalidatePath("/", "layout");
  return ok(found ? `Saved. Your profile is live and matched on Google Maps: ${found.name}, ${found.address}.`
    : "Saved. Your profile is live. We couldn't find it on Google Maps yet; check the name and address match your Google listing.");
}

export async function addMenuItem(_: Result | null, fd: FormData): Promise<Result> {
  const { sb } = await requireUser();
  const { error } = await sb.from("menu_items").insert({
    business_id: String(fd.get("business_id")), name: String(fd.get("name") || "").slice(0, 80),
    note: String(fd.get("note") || "").slice(0, 160), price: String(fd.get("price") || "").slice(0, 30),
  });
  if (error) return fail(error.message);
  revalidatePath("/dashboard");
  return ok("Added to your prices.");
}

export async function deleteMenuItem(id: string) {
  const { sb } = await requireUser();
  await sb.from("menu_items").delete().eq("id", id);
  revalidatePath("/dashboard");
}

export async function addPhotoUrls(businessId: string, urls: string[]) {
  const { sb, user } = await requireUser();
  const { data } = await sb.from("businesses").select("photo_urls").eq("id", businessId).eq("owner_id", user.id).single();
  if (!data) return;
  await sb.from("businesses").update({ photo_urls: [...(data.photo_urls || []), ...urls].slice(0, 30) }).eq("id", businessId);
  revalidatePath("/", "layout");
}

async function featureOk(sb: Awaited<ReturnType<typeof requireUser>>["sb"], businessId: string, key: "logo_ok" | "license_ok") {
  const { data } = await sb.rpc("business_features", { ids: [businessId] });
  const row = (data as { logo_ok: boolean; license_ok: boolean }[] | null)?.[0];
  return !!row?.[key];
}

export async function setLogo(businessId: string, url: string): Promise<{ ok: boolean; message: string }> {
  const { sb, user } = await requireUser();
  if (!(await featureOk(sb, businessId, "logo_ok"))) return { ok: false, message: "Logos need the Logo add-on ($1/mo, 30 days free) or a paid plan." };
  await sb.from("businesses").update({ logo_url: url }).eq("id", businessId).eq("owner_id", user.id);
  revalidatePath("/", "layout");
  return { ok: true, message: "Logo saved." };
}

export async function submitLicense(_: Result | null, fd: FormData): Promise<Result> {
  const { sb } = await requireUser();
  if (!(await featureOk(sb, String(fd.get("business_id")), "license_ok"))) return fail("License display needs the License add-on ($1/mo, 30 days free) or a paid plan.");
  const { error } = await sb.from("business_licenses").insert({
    business_id: String(fd.get("business_id")), issuer: String(fd.get("issuer") || "").slice(0, 120),
    license_number: String(fd.get("license_number") || "").slice(0, 60), document_url: String(fd.get("document_path") || "") || null,
  });
  if (error) return fail(error.message);
  revalidatePath("/dashboard");
  return ok("Sent for review. We check licenses with the issuing board, usually within 2 business days.");
}

// ---------- Posts, likes, comments, recommendations ----------
export async function createPost(_: Result | null, fd: FormData): Promise<Result> {
  const { sb } = await requireUser();
  const title = String(fd.get("title") || "").trim();
  if (!title) return fail("Write something first.");
  const kind = String(fd.get("kind") || "update");
  const { error } = await sb.from("posts").insert({ business_id: String(fd.get("business_id")), kind, title: title.slice(0, 200), body: String(fd.get("body") || "").slice(0, 2000) });
  if (error) return fail(pausedOr(error.message, "Only the owner of this business can post for it."));
  revalidatePath("/feed");
  return ok("Posted to Business Scan. Tap Share on your post to send it to social media.");
}

export async function toggleLike(postId: string, businessId: string, liked: boolean) {
  const { sb, user } = await requireUser();
  if (liked) await sb.from("post_likes").delete().eq("post_id", postId).eq("user_id", user.id);
  else {
    await sb.from("post_likes").insert({ post_id: postId, user_id: user.id });
    const c = await categoryOfBusiness(businessId); if (c) await logActivity(user.id, "like", c.category_slug);
  }
  revalidatePath("/feed");
}

export async function addComment(postId: string, businessId: string, body: string) {
  const { sb, user } = await requireUser();
  if (!body.trim()) return;
  await sb.from("comments").insert({ post_id: postId, user_id: user.id, body: body.trim().slice(0, 1000) });
  const c = await categoryOfBusiness(businessId); if (c) await logActivity(user.id, "comment", c.category_slug);
  revalidatePath("/feed");
}

export async function toggleRecommend(businessId: string, recommended: boolean) {
  const { sb, user } = await requireUser();
  if (recommended) await sb.from("recommendations").delete().eq("business_id", businessId).eq("user_id", user.id);
  else {
    const { error } = await sb.from("recommendations").insert({ business_id: businessId, user_id: user.id });
    if (!error) { const c = await categoryOfBusiness(businessId); if (c) await logActivity(user.id, "recommend", c.category_slug); }
  }
  revalidatePath("/", "layout");
}

export async function logView(businessId: string) {
  const sb = supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) return;
  const c = await categoryOfBusiness(businessId); if (c) await logActivity(data.user.id, "view", c.category_slug);
}

// ---------- Reviews ----------
export async function addReview(_: Result | null, fd: FormData): Promise<Result> {
  const { sb, user } = await requireUser();
  const stars = Number(fd.get("stars")); const body = String(fd.get("body") || "").trim();
  if (!(stars >= 1 && stars <= 5) || !body) return fail("Pick stars and write a few words.");
  const businessId = String(fd.get("business_id"));
  const { error } = await sb.from("reviews").upsert({ business_id: businessId, user_id: user.id, stars, body: body.slice(0, 2000) }, { onConflict: "business_id,user_id" });
  if (error) return fail(pausedOr(error.message, "You can't review your own business."));
  const c = await categoryOfBusiness(businessId); if (c) { await logActivity(user.id, "review", c.category_slug, stars); revalidatePath(`/biz/${c.slug}`); }
  return ok("Thanks! Your review is posted.");
}

export async function replyToReview(reviewId: string, reply: string) {
  const { sb } = await requireUser();
  await sb.rpc("reply_to_review", { review_id: reviewId, reply });
  revalidatePath("/", "layout");
}

// ---------- Deals ----------
export async function createDeal(_: Result | null, fd: FormData): Promise<Result> {
  const { sb } = await requireUser();
  const title = String(fd.get("title") || "").trim();
  if (!title) return fail("Add an offer title first.");
  const days = Math.min(90, Math.max(1, Number(fd.get("days") || 14)));
  const ends = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  const { error } = await sb.from("deals").insert({
    business_id: String(fd.get("business_id")), type: String(fd.get("type") || "deal"),
    badge: (String(fd.get("badge") || "").trim() || "DEAL").toUpperCase().slice(0, 14), title: title.slice(0, 120),
    details: String(fd.get("details") || "").slice(0, 400), code: (String(fd.get("code") || "").trim() || "SHOWTHIS").toUpperCase().slice(0, 20),
    terms: String(fd.get("terms") || "").trim() || "One per customer. Can't be combined with other offers.", ends_at: ends,
  });
  if (error) return fail(pausedOr(error.message, "Only the owner of this business can post deals for it."));
  revalidatePath("/deals");
  return ok("Your deal is live. Tap Share on it to send it to social media.");
}

export async function claimDeal(dealId: string) {
  const { sb, user } = await requireUser();
  await sb.from("deal_claims").upsert({ deal_id: dealId, user_id: user.id }, { onConflict: "deal_id,user_id" });
  revalidatePath("/deals");
}

// ---------- Booking and messages ----------
export async function requestBooking(_: Result | null, fd: FormData): Promise<Result> {
  const { sb, user } = await requireUser();
  const { error } = await sb.from("bookings").insert({ business_id: String(fd.get("business_id")), user_id: user.id, service: String(fd.get("service") || "").slice(0, 120), note: String(fd.get("note") || "").slice(0, 500) });
  if (error) return fail(error.message);
  return ok("Booking request sent. The business will confirm by message.");
}

export async function setBookingStatus(id: string, status: "confirmed" | "declined") {
  const { sb } = await requireUser();
  await sb.from("bookings").update({ status }).eq("id", id);
  revalidatePath("/dashboard");
}

export async function sendMessage(_: Result | null, fd: FormData): Promise<Result> {
  const { sb, user } = await requireUser();
  const body = String(fd.get("body") || "").trim();
  if (!body) return fail("Type a message.");
  const businessId = String(fd.get("business_id"));
  const asBusiness = fd.get("as_business") === "1";
  const row = asBusiness
    ? { business_id: businessId, customer_id: String(fd.get("customer_id")), from_business: true, body }
    : { business_id: businessId, customer_id: user.id, from_business: false, body };
  const { error } = await sb.from("messages").insert(row);
  if (error) return fail(asBusiness ? "Only the business owner can reply here." : "Your message didn't send. Please try again.");
  if (!asBusiness) { const c = await categoryOfBusiness(businessId); if (c) await logActivity(user.id, "message", c.category_slug); }
  revalidatePath("/messages");
  return ok("Sent.");
}

// ---------- Ranking scan ----------
export async function scanRanking(_: Result | null, fd: FormData): Promise<Result> {
  const { sb, user } = await requireUser();
  const businessId = String(fd.get("business_id"));
  const keyword = String(fd.get("keyword") || "").trim().slice(0, 80);
  if (!keyword) return fail("Type the phrase customers search for.");
  const { data: b } = await sb.from("businesses").select("*").eq("id", businessId).eq("owner_id", user.id).single();
  if (!b) return fail("You can only scan a business you own.");
  if (b.lat == null || b.lng == null) return fail("Add your map location (latitude and longitude) in your profile first.");
  if (!scanConfigured()) return fail("Ranking scans aren't switched on yet. The site owner needs to add the scan provider keys.");

  // Allowance: Free = 1 ever; Starter 1, Pro 4, Premium 8 per 30 days.
  const admin = supabaseAdmin();
  const allow = SCAN_ALLOWANCE[(b.plan as PlanKey) in SCAN_ALLOWANCE ? (b.plan as PlanKey) : "free"];
  const since = allow.lifetime ? "1970-01-01" : new Date(Date.now() - 30 * 86400000).toISOString();
  const { count } = await admin.from("scans").select("id", { count: "exact", head: true }).eq("business_id", businessId).gte("created_at", since);
  if ((count || 0) >= allow.scans) return fail(allow.lifetime ? "You've used your free scan. Upgrade on the Pricing page for monthly scans." : "You've used your scans for this 30-day period. Upgrade on the Pricing page for more.");

  try {
    const r = await runScan({ keyword, lat: b.lat, lng: b.lng, name: b.name, placeId: b.google_place_id });
    await admin.from("scans").insert({ business_id: businessId, keyword, grid: r.grid, top3_pct: r.top3Pct, avg_rank: r.avgRank, rivals: r.rivals });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "The scan failed. Try again later.");
  }
  revalidatePath("/ranking");
  return ok("Scan finished.");
}

export async function replyReviewForm(fd: FormData) {
  await replyToReview(String(fd.get("review_id")), String(fd.get("reply") || "").trim());
}

// ---------- Quote requests (leads) ----------
export async function requestQuotes(_: Result | null, fd: FormData): Promise<Result> {
  const { sb, user } = await requireUser();
  const ids = Array.from(new Set(fd.getAll("business_id").map(String).filter(Boolean))).slice(0, 3);
  if (!ids.length) return fail("Pick at least one business.");
  const p = z.object({
    name: z.string().trim().min(1).max(80), phone: z.string().trim().max(30).optional(), email: z.string().trim().email().max(120).or(z.literal("")).optional(),
    zip: z.string().trim().max(10).optional(), service: z.string().trim().max(120).optional(), details: z.string().trim().min(5).max(2000),
    contact_pref: z.enum(["phone", "text", "email"]), source: z.enum(["profile", "ai_search", "landing"]).default("profile"),
  }).safeParse(Object.fromEntries(Array.from(fd.entries()).filter(([k]) => k !== "business_id")));
  if (!p.success) return fail("Add your name, what you need (a few words) and how to reach you.");
  const d = p.data;
  if (!d.phone && !d.email) return fail("Add a phone number or an email so the business can reply.");
  if (d.contact_pref !== "email" && !d.phone) return fail("Add a phone number, or choose email as your contact preference.");
  if (fd.get("consent") !== "on") return fail("Tick the box to agree to be contacted, or the businesses can't reply.");

  // Basic flood guard: at most 10 requests an hour per person.
  const { count } = await sb.from("leads").select("id", { count: "exact", head: true }).eq("customer_id", user.id).gte("created_at", new Date(Date.now() - 3600000).toISOString());
  if ((count || 0) + ids.length > 10) return fail("You've sent a lot of requests in the last hour. Please try again later.");

  const { data: biz } = await sb.from("businesses").select("id,name,owner_id").in("id", ids).eq("published", true);
  const targets = (biz || []).filter((b) => b.owner_id !== user.id);
  if (!targets.length) return fail("Those businesses can't take requests right now.");
  const text = consentText(targets.map((b) => b.name));
  const ua = (headers().get("user-agent") || "").slice(0, 300);

  for (const b of targets) {
    const { data: lead, error } = await sb.from("leads").insert({
      business_id: b.id, customer_id: user.id, name: d.name, phone: d.phone || null, email: d.email || null, zip: d.zip || null,
      service: d.service || "", details: d.details, contact_pref: d.contact_pref, source: d.source,
    }).select("id").single();
    if (error || !lead) return fail(pausedOr(error?.message || "", "Your request couldn't be sent. Please try again."));
    const { error: cErr } = await sb.from("consent_records").insert({
      user_id: user.id, business_id: b.id, lead_id: lead.id, consent_text: text, consent_version: CONSENT_VERSION, user_agent: ua,
    });
    if (cErr) { await supabaseAdmin().from("leads").delete().eq("id", lead.id); return fail("Your request couldn't be sent. Please try again."); }
  }
  revalidatePath("/requests");
  return ok(`Sent to ${targets.map((b) => b.name).join(", ")}. They'll contact you, and you can follow your requests under My requests.`);
}

export async function updateLeadForm(fd: FormData) {
  const { sb } = await requireUser();
  await sb.rpc("update_lead", { p_lead: String(fd.get("lead_id")), p_status: String(fd.get("status")), p_note: String(fd.get("note") || "") });
  revalidatePath("/dashboard");
}
