import { supabaseServer } from "./supabase/server";
import type { Business, BizWithStats, Stats } from "./types";

export type Category = { slug: string; name: string; state_license: string | null };

const EMPTY: Omit<Stats, "business_id"> = { review_count: 0, avg_stars: 0, rec_count: 0, like_count: 0, score: 20, sponsor_tier: null, verified: false };
const TIER: Record<string, number> = { top: 3, featured: 2, boost: 1 };
export const tierRank = (t: string | null) => (t ? TIER[t] || 0 : 0);

export async function getCategories(): Promise<Category[]> {
  const { data } = await supabaseServer().from("categories").select("*").order("name");
  return data || [];
}

async function withStats(rows: Business[]): Promise<BizWithStats[]> {
  if (!rows.length) return [];
  const sb = supabaseServer();
  const ids = rows.map((r) => r.id);
  const [{ data: stats }, cats, feats] = await Promise.all([
    sb.from("business_stats").select("*").in("business_id", ids),
    getCategories(),
    sb.rpc("business_features", { ids }),
  ]);
  const byId = new Map((stats || []).map((s: Stats) => [s.business_id, s]));
  const featById = new Map(((feats.data as { business_id: string; logo_ok: boolean; license_ok: boolean }[]) || []).map((f) => [f.business_id, f]));
  const catName = new Map(cats.map((c) => [c.slug, c.name]));
  return rows.map((b) => {
    // Free accounts show a logo or license only with the $1/mo add-on (paid plans include both).
    const f = featById.get(b.id) || { logo_ok: b.plan !== "free", license_ok: b.plan !== "free" };
    const st = byId.get(b.id) || { business_id: b.id, ...EMPTY };
    return {
      ...b, logo_url: f.logo_ok ? b.logo_url : null,
      stats: { ...st, verified: st.verified && f.license_ok, logo_ok: f.logo_ok, license_ok: f.license_ok },
      categoryName: catName.get(b.category_slug) || b.category_slug,
    };
  });
}

export type ListOpts = { category?: string; q?: string; ids?: string[]; state?: string; near?: { lat: number; lng: number; miles: number } };

export async function listBusinesses(opts: ListOpts = {}) {
  const sb = supabaseServer();
  let dist: Map<string, number> | null = null;
  if (opts.near) {
    const { data } = await sb.rpc("businesses_near", { p_lat: opts.near.lat, p_lng: opts.near.lng, p_miles: opts.near.miles });
    dist = new Map(((data as { business_id: string; miles: number }[]) || []).map((r) => [r.business_id, r.miles]));
    if (!dist.size) return [];
  }
  let q = sb.from("businesses").select("*").eq("published", true).limit(200);
  if (opts.category) q = q.eq("category_slug", opts.category);
  if (opts.state) q = q.eq("state", opts.state);
  const ids = dist ? Array.from(dist.keys()).filter((id) => !opts.ids || opts.ids.includes(id)) : opts.ids;
  if (ids) q = q.in("id", ids);
  if (opts.q) { const t = opts.q.replace(/[%,()\\*]/g, " ").trim(); if (t) q = q.or(`name.ilike.%${t}%,description.ilike.%${t}%`); }
  const { data } = await q;
  const rows = await withStats((data as Business[]) || []);
  if (dist) { rows.forEach((r) => (r.miles = dist!.get(r.id))); rows.sort((a, b) => (a.miles ?? 0) - (b.miles ?? 0)); }
  return rows;
}

export async function getBusinessBySlug(slug: string) {
  const { data } = await supabaseServer().from("businesses").select("*").eq("slug", slug).maybeSingle();
  if (!data) return null;
  return (await withStats([data as Business]))[0];
}

export async function getMyBusinesses(userId: string) {
  const { data } = await supabaseServer().from("businesses").select("*").eq("owner_id", userId).order("created_at");
  return withStats((data as Business[]) || []);
}

export async function topSponsors(limit = 6) {
  const all = await listBusinesses();
  return all.filter((b) => b.stats.sponsor_tier).sort((a, b) => tierRank(b.stats.sponsor_tier) - tierRank(a.stats.sponsor_tier) || b.stats.score - a.stats.score).slice(0, limit);
}

const WEIGHT: Record<string, number> = { view: 1, like: 2, comment: 3, recommend: 3, review: 4, message: 4 };
const VERB: Record<string, string> = { view: "browsed", like: "liked", comment: "commented on", recommend: "recommended", review: "reviewed", message: "messaged" };

/** "Recommended for you": weights a person's own activity by category; a review of 2 stars or less counts against. */
export async function recommendedFor(userId: string | null, limit = 3) {
  const all = await listBusinesses();
  const interest: Record<string, number> = {};
  const did: Record<string, Record<string, number>> = {};
  if (userId) {
    const { data } = await supabaseServer().from("activity_events").select("kind,category_slug,stars").eq("user_id", userId).order("created_at", { ascending: false }).limit(300);
    (data || []).forEach((e) => {
      const w = e.kind === "review" && (e.stars ?? 5) <= 2 ? -2 : WEIGHT[e.kind] || 0;
      interest[e.category_slug] = (interest[e.category_slug] || 0) + w;
      (did[e.category_slug] ||= {})[e.kind] = (did[e.category_slug][e.kind] || 0) + 1;
    });
  }
  const picks = all
    .map((b) => ({ b, s: (interest[b.category_slug] || 0) * 10 + b.stats.rec_count / 10 + b.stats.avg_stars }))
    .sort((x, y) => y.s - x.s)
    .slice(0, limit)
    .map(({ b }) => {
      const d = did[b.category_slug];
      const reason = d && (interest[b.category_slug] || 0) > 0
        ? "Because you " + Object.keys(d).sort((x, y) => WEIGHT[y] - WEIGHT[x]).slice(0, 2).map((k) => `${VERB[k]} ${b.categoryName}`).join(" and ")
        : `Popular nearby · recommended by ${b.stats.rec_count} neighbors`;
      return { b, reason };
    });
  const chips = Object.entries(interest).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  return { picks, chips };
}

export async function logActivity(userId: string | undefined, kind: string, category_slug: string, stars?: number) {
  if (!userId) return;
  await supabaseServer().from("activity_events").insert({ user_id: userId, kind, category_slug, stars: stars ?? null });
}

/** Category + city combinations that have published businesses (for city guide pages and the sitemap). */
export async function cityIndex(state?: string) {
  let q = supabaseServer().from("businesses").select("category_slug,city,state").eq("published", true).limit(20000);
  if (state) q = q.eq("state", state);
  const { data } = await q;
  return (data || []) as { category_slug: string; city: string; state: string }[];
}
