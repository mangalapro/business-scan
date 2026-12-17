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
  const [{ data: stats }, cats] = await Promise.all([
    sb.from("business_stats").select("*").in("business_id", ids),
    getCategories(),
  ]);
  const byId = new Map((stats || []).map((s: Stats) => [s.business_id, s]));
  const catName = new Map(cats.map((c) => [c.slug, c.name]));
  return rows.map((b) => ({ ...b, stats: byId.get(b.id) || { business_id: b.id, ...EMPTY }, categoryName: catName.get(b.category_slug) || b.category_slug }));
}

export async function listBusinesses(opts: { category?: string; q?: string; ids?: string[] } = {}) {
  let q = supabaseServer().from("businesses").select("*").eq("published", true).limit(200);
  if (opts.category) q = q.eq("category_slug", opts.category);
  if (opts.ids) q = q.in("id", opts.ids);
  if (opts.q) q = q.or(`name.ilike.%${opts.q.replace(/[%,()]/g, "")}%,description.ilike.%${opts.q.replace(/[%,()]/g, "")}%`);
  const { data } = await q;
  return withStats((data as Business[]) || []);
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
