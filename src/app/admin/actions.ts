"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, liveSubscriptions, clean, type Admin } from "@/lib/admin";
import type { supabaseAdmin } from "@/lib/supabase/server";
import { STATES, geocodeAddress } from "@/lib/geo";
import { PLANS, type PlanKey } from "@/lib/plans";

type Result = { ok: boolean; message: string };
type Db = ReturnType<typeof supabaseAdmin>;
type Prev = Result | null;
const fail = (message: string): Result => ({ ok: false, message });
const ok = (message: string): Result => ({ ok: true, message });
const str = (fd: FormData, k: string) => String(fd.get(k) || "").trim();
const isId = (v: string) => z.string().uuid().safeParse(v).success;

async function log(db: Db, admin: Admin, action: string, target: string, details = "") {
  const { error } = await db.from("admin_log").insert({ admin_id: admin.id, admin_name: admin.name, action, target: target.slice(0, 200), details: details.slice(0, 2000) });
  if (error) console.error("Admin history not saved", error.message);
}
const refresh = () => revalidatePath("/", "layout");

async function getBiz(db: Db, id: string) {
  if (!isId(id)) return null;
  const { data } = await db.from("businesses").select("id,name,slug,plan,published,owner_id,street,city,state,zip").eq("id", id).maybeSingle();
  return data;
}

// ---------- Listings ----------
export async function setPublished(_: Prev, fd: FormData): Promise<Result> {
  const { admin, db } = await requireAdmin();
  const b = await getBiz(db, str(fd, "id")); if (!b) return fail("Listing not found.");
  const published = fd.get("published") === "1";
  const { error } = await db.from("businesses").update({ published }).eq("id", b.id);
  if (error) return fail(error.message);
  await log(db, admin, published ? "Showed listing" : "Hid listing", b.name);
  refresh();
  return ok(published ? "Listing is public." : "Listing is hidden.");
}

export async function editListing(_: Prev, fd: FormData): Promise<Result> {
  const { admin, db } = await requireAdmin();
  const b = await getBiz(db, str(fd, "id")); if (!b) return fail("Listing not found.");
  const p = z.object({
    name: z.string().trim().min(2).max(80), category_slug: z.string().min(2), description: z.string().max(1200),
    phone: z.string().trim().max(30), website: z.string().trim().regex(/^https?:\/\//).url().or(z.literal("")), email: z.string().trim().email().or(z.literal("")),
    street: z.string().trim().max(120), city: z.string().trim().min(2).max(60), state: z.string().refine((v) => v in STATES), zip: z.string().trim().max(10),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail("Check: " + p.error.issues.map((i) => i.path.join(".")).join(", "));
  const d = p.data;
  const row: Record<string, unknown> = { ...d, phone: d.phone || null, website: d.website || null, email: d.email || null, street: d.street || null, zip: d.zip || null, updated_at: new Date().toISOString() };
  let note = "";
  if ((b.street || "") !== d.street || b.city !== d.city || b.state !== d.state || (b.zip || "") !== d.zip) {
    const pt = await geocodeAddress({ street: d.street, city: d.city, state: d.state, zip: d.zip });
    if (pt) { row.lat = pt.lat; row.lng = pt.lng; } else note = " The map pin couldn't be updated for the new address.";
  }
  const { error } = await db.from("businesses").update(row).eq("id", b.id);
  if (error) return fail(error.message);
  await log(db, admin, "Edited listing", d.name);
  refresh();
  return ok("Saved." + note);
}

export async function setPlan(_: Prev, fd: FormData): Promise<Result> {
  const { admin, db } = await requireAdmin();
  const b = await getBiz(db, str(fd, "id")); if (!b) return fail("Listing not found.");
  const plan = str(fd, "plan");
  if (!Object.hasOwn(PLANS, plan)) return fail("Pick a plan.");
  try { if ((await liveSubscriptions(db, b.id)).plan) return fail("This business pays through Stripe. Change its plan in Stripe so billing matches."); }
  catch (e) { return fail((e as Error).message); }
  const { error } = await db.from("businesses").update({ plan }).eq("id", b.id);
  if (error) return fail(error.message);
  await log(db, admin, "Changed plan", b.name, `${b.plan} to ${plan} (no charge)`);
  refresh();
  return ok(`Plan is now ${PLANS[plan as PlanKey].name}. Nothing is charged.`);
}

export async function addSponsorship(_: Prev, fd: FormData): Promise<Result> {
  const { admin, db } = await requireAdmin();
  const b = await getBiz(db, str(fd, "id")); if (!b) return fail("Listing not found.");
  const tier = str(fd, "tier"), days = Number(fd.get("days"));
  if (!["top", "featured", "boost"].includes(tier)) return fail("Pick a sponsor level.");
  if (!Number.isInteger(days) || days < 1 || days > 365) return fail("Days must be 1 to 365.");
  const { error } = await db.from("sponsorships").insert({ business_id: b.id, tier, ends_at: new Date(Date.now() + days * 86400000).toISOString() });
  if (error) return fail(error.message);
  await log(db, admin, "Added sponsorship", b.name, `${tier}, ${days} days`);
  refresh();
  return ok("Sponsorship is on. The listing is labeled Sponsored.");
}

export async function endSponsorship(_: Prev, fd: FormData): Promise<Result> {
  const { admin, db } = await requireAdmin();
  const id = str(fd, "id"); if (!isId(id)) return fail("Sponsorship not found.");
  const { data, error } = await db.from("sponsorships").update({ ends_at: new Date().toISOString() }).eq("id", id).select("tier,businesses(name)").maybeSingle();
  if (error || !data) return fail(error?.message || "Sponsorship not found.");
  await log(db, admin, "Ended sponsorship", (data.businesses as unknown as { name: string } | null)?.name || "", data.tier);
  refresh();
  return ok("Ended.");
}

/** Every login account. Supabase returns them in pages of up to 1,000. */
async function findUserByEmail(db: Db, email: string) {
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    const hit = data.users.find((u) => u.email?.toLowerCase() === email);
    if (hit || data.users.length < 1000) return hit || null;
  }
  return null;
}

export async function transferListing(_: Prev, fd: FormData): Promise<Result> {
  const { admin, db } = await requireAdmin();
  const b = await getBiz(db, str(fd, "id")); if (!b) return fail("Listing not found.");
  const email = str(fd, "email").toLowerCase(); if (!email) return fail("Type the new owner's email.");
  try {
    const u = await findUserByEmail(db, email);
    if (!u) return fail("No account uses that email. The new owner needs to sign up first.");
    const { error } = await db.from("businesses").update({ owner_id: u.id }).eq("id", b.id);
    if (error) return fail(error.message);
  } catch (e) { return fail((e as Error).message); }
  await log(db, admin, "Changed owner", b.name, `To ${email}`);
  refresh();
  return ok(`${email} now manages this listing.`);
}

export async function deleteListing(_: Prev, fd: FormData): Promise<Result> {
  const { admin, db } = await requireAdmin();
  const b = await getBiz(db, str(fd, "id")); if (!b) return fail("Listing not found.");
  if (str(fd, "confirm_name") !== b.name.trim()) return fail("Type the exact business name to delete it.");
  try {
    const live = await liveSubscriptions(db, b.id);
    if (live.plan || live.addons) return fail("This business still has a paid subscription. Cancel it in Stripe first, or it would keep being charged.");
  } catch (e) { return fail((e as Error).message); }
  const { error } = await db.from("businesses").delete().eq("id", b.id);
  if (error) return fail(error.message);
  await log(db, admin, "Deleted listing", b.name, `/biz/${b.slug}`);
  refresh();
  return ok("Listing deleted.");
}

// ---------- Licenses ----------
export async function setLicense(_: Prev, fd: FormData): Promise<Result> {
  const { admin, db } = await requireAdmin();
  const id = str(fd, "id"), status = str(fd, "status");
  if (!isId(id) || !["verified", "rejected", "pending"].includes(status)) return fail("License not found.");
  const { data, error } = await db.from("business_licenses").update({ status, verified_at: status === "verified" ? new Date().toISOString() : null })
    .eq("id", id).select("issuer,license_number,businesses(name)").maybeSingle();
  if (error || !data) return fail(error?.message || "License not found.");
  await log(db, admin, `License ${status}`, (data.businesses as unknown as { name: string } | null)?.name || "", `${data.issuer} #${data.license_number}`);
  refresh();
  return ok(status === "verified" ? "Verified." : status === "rejected" ? "Rejected." : "Moved back to pending.");
}

// ---------- Content ----------
export async function removeContent(_: Prev, fd: FormData): Promise<Result> {
  const { admin, db } = await requireAdmin();
  const id = str(fd, "id"), kind = str(fd, "kind"), reason = str(fd, "reason");
  if (!isId(id)) return fail("Not found.");
  if (kind === "review") {
    if (reason.length < 3) return fail("Give a reason, such as spam or not a real customer.");
    const { data, error } = await db.from("reviews").delete().eq("id", id).select("stars,body,businesses(name)").maybeSingle();
    if (error || !data) return fail(error?.message || "Review not found.");
    await log(db, admin, "Removed review", (data.businesses as unknown as { name: string } | null)?.name || "", `Reason: ${reason}. ${data.stars} stars: ${data.body}`);
  } else if (kind === "post" || kind === "deal") {
    const { data, error } = await db.from(kind === "post" ? "posts" : "deals").delete().eq("id", id).select("title").maybeSingle();
    if (error || !data) return fail(error?.message || "Not found.");
    await log(db, admin, `Removed ${kind}`, data.title);
  } else if (kind === "comment") {
    const { data, error } = await db.from("comments").delete().eq("id", id).select("body").maybeSingle();
    if (error || !data) return fail(error?.message || "Comment not found.");
    await log(db, admin, "Removed comment", data.body.slice(0, 80), data.body);
  } else return fail("Not found.");
  refresh();
  return ok("Removed.");
}

// ---------- People ----------
export async function setSuspended(_: Prev, fd: FormData): Promise<Result> {
  const { admin, db } = await requireAdmin();
  const id = str(fd, "id"), suspend = fd.get("suspend") === "1";
  if (!isId(id)) return fail("Person not found.");
  if (id === admin.id) return fail("You can't suspend yourself.");
  const { data, error } = await db.auth.admin.updateUserById(id, { ban_duration: suspend ? "876000h" : "none" });
  if (error) return fail(error.message);
  await log(db, admin, suspend ? "Suspended account" : "Restored account", data.user.email || id);
  refresh();
  return ok(suspend ? "Suspended." : "Restored.");
}

export async function setAdmin(_: Prev, fd: FormData): Promise<Result> {
  const { admin, db } = await requireAdmin();
  const id = str(fd, "id"), make = fd.get("make") === "1";
  if (!isId(id)) return fail("Person not found.");
  if (id === admin.id) return fail("You can't remove your own admin access.");
  const { data, error } = await db.from("profiles").update({ is_admin: make }).eq("id", id).select("display_name").maybeSingle();
  if (error || !data) return fail(error?.message || "Person not found.");
  await log(db, admin, make ? "Gave admin access" : "Removed admin access", data.display_name, id);
  refresh();
  return ok(make ? "Now an admin." : "No longer an admin.");
}

// ---------- Settings ----------
export async function saveSettings(_: Prev, fd: FormData): Promise<Result> {
  const { admin, db } = await requireAdmin();
  const email = str(fd, "support_email"), banner = str(fd, "banner_text").slice(0, 300);
  if (email && !z.string().email().max(120).safeParse(email).success) return fail("Check the support email.");
  const on = (k: string) => fd.get(k) === "on";
  if (on("banner_on") && !banner) return fail("Type the banner message, or turn the banner off.");
  const row = {
    banner_on: on("banner_on"), banner_text: banner, support_email: email,
    allow_listings: on("allow_listings"), allow_reviews: on("allow_reviews"), allow_posts: on("allow_posts"), allow_quotes: on("allow_quotes"),
  };
  const { data, error } = await db.from("site_settings").update({ ...row, updated_at: new Date().toISOString() }).eq("id", true).select("id");
  if (error || !data?.length) return fail("Settings aren't set up yet. Run supabase/migrations/0006_admin.sql in Supabase first.");
  await log(db, admin, "Changed settings", clean(banner) || "Site", JSON.stringify(row));
  refresh();
  return ok("Saved. Changes are live.");
}
