import Link from "next/link";
import { supabaseServer, getUser } from "@/lib/supabase/server";
import { getCategories, listBusinesses, getMyBusinesses } from "@/lib/data";
import { rankingAdvice } from "@/lib/advice";
import { ActionForm } from "@/components/ActionForm";
import { CategorySelect, Stars } from "@/components/ui";
import { scanRanking } from "@/app/actions";
import { scanConfigured } from "@/lib/scan";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ranking – scan where your business shows on Google Maps" };

const cellColor = (r: number | null) => (r === null ? "#E5E3DB" : r <= 3 ? "#4E9F2E" : r <= 10 ? "#E0A21B" : "#D9604C");

export default async function Ranking({ searchParams }: { searchParams: { biz?: string; cat?: string } }) {
  const user = await getUser();
  const sb = supabaseServer();
  const [cats, all, mine] = await Promise.all([getCategories(), listBusinesses(), user ? getMyBusinesses(user.id) : Promise.resolve([])]);
  const me = mine.find((b) => b.id === searchParams.biz) || mine[0] || null;

  let advice: ReturnType<typeof rankingAdvice> = [];
  let lastScan: { keyword: string; grid: { row: number; col: number; rank: number | null }[]; top3_pct: number; avg_rank: number; rivals: { name: string; times: number }[]; created_at: string } | null = null;
  if (me) {
    const since = new Date(Date.now() - 14 * 86400000).toISOString();
    const today = new Date().toISOString().slice(0, 10);
    const [{ count: posts }, { count: deals }, { count: unanswered }, { data: menu }, { data: scan }] = await Promise.all([
      sb.from("posts").select("id", { count: "exact", head: true }).eq("business_id", me.id).gte("created_at", since),
      sb.from("deals").select("id", { count: "exact", head: true }).eq("business_id", me.id).gte("ends_at", today),
      sb.from("reviews").select("id", { count: "exact", head: true }).eq("business_id", me.id).is("owner_reply", null),
      sb.from("menu_items").select("price").eq("business_id", me.id),
      sb.from("scans").select("*").eq("business_id", me.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    advice = rankingAdvice(me, {
      hasDeal: (deals || 0) > 0, postsLast14: posts || 0, unansweredReviews: unanswered || 0,
      callForPrice: (menu || []).some((m) => /call/i.test(m.price)), stateLicense: cats.find((c) => c.slug === me.category_slug)?.state_license || null,
    });
    lastScan = scan;
  }
  const board = all.filter((b) => !searchParams.cat || b.category_slug === searchParams.cat).sort((a, b) => b.stats.score - a.stats.score).slice(0, 25);
  const myRank = me ? [...all].filter((b) => b.category_slug === me.category_slug).sort((a, b) => b.stats.score - a.stats.score).findIndex((b) => b.id === me.id) + 1 : 0;
  const sameType = me ? all.filter((b) => b.category_slug === me.category_slug).length : 0;
  const possible = me ? Math.min(99, me.stats.score + advice.reduce((s, a) => s + a.pts, 0)) : 0;
  const impactCls = { High: "bg-[#FCE0CF] text-[#8A2E0A]", Medium: "bg-[#FCE7A8] text-[#5A4200]", Low: "bg-[#E7EEF5] text-[#2B4560]" };

  return (
    <>
      <div className="mx-auto max-w-[1320px] px-5 pt-6">
        <section className="card p-6">
          <h1 className="font-display text-2xl font-bold">Scan your ranking</h1>
          <p className="mb-4 text-sm text-muted">See where your business shows on Google Maps from 49 points around it, who beats you, and what to fix first.</p>
          {!user ? (
            <p className="text-sm"><Link href="/login?next=/ranking" className="font-semibold text-rust underline">Sign in</Link> to scan your business. Every new business gets 1 free scan.</p>
          ) : !me ? (
            <p className="text-sm"><Link href="/dashboard" className="font-semibold text-rust underline">Add your business</Link> to scan its ranking.</p>
          ) : (
            <ActionForm action={scanRanking} submitLabel="Run scan" buttonClass="btn-rust">
              <div className="flex flex-wrap gap-3">
                <div className="min-w-[200px] flex-1">
                  <label htmlFor="scan-biz" className="label">Business</label>
                  <select id="scan-biz" name="business_id" defaultValue={me.id} className="input">{mine.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
                </div>
                <div className="min-w-[220px] flex-1">
                  <label htmlFor="scan-kw" className="label">Search phrase customers type</label>
                  <input id="scan-kw" name="keyword" required defaultValue={`${me.categoryName.split(" ")[0].toLowerCase()} near me`} className="input" />
                </div>
              </div>
              {!scanConfigured() && <p className="mt-2 text-sm text-[#8A5A00]">Scans switch on once the scan provider keys are added.</p>}
            </ActionForm>
          )}
          {lastScan && (
            <div className="mt-6 flex flex-wrap gap-6">
              <div className="max-w-[360px] flex-[0_1_360px]">
                <p className="mb-2 text-sm text-muted">“{lastScan.keyword}” · {new Date(lastScan.created_at).toLocaleDateString("en-US")}</p>
                <div className="grid grid-cols-7 gap-1.5" role="img" aria-label={`Map grid: top 3 in ${lastScan.top3_pct}% of points`}>
                  {[...lastScan.grid].sort((a, b) => a.row - b.row || a.col - b.col).map((g, i) => (
                    <div key={i} className="flex aspect-square items-center justify-center rounded-md text-xs font-bold" style={{ background: cellColor(g.rank), outline: g.row === 3 && g.col === 3 ? "2px solid #17202A" : "none" }}>{g.rank ?? "20+"}</div>
                  ))}
                </div>
                <p className="mt-2 text-xs text-[#33404C]">Green top 3 · yellow 4–10 · red 11–20 · grey not found</p>
              </div>
              <div className="min-w-[260px] flex-1 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-sand p-3"><div className="text-xs text-muted">Top 3 on map</div><div className="text-2xl font-bold">{lastScan.top3_pct}%</div></div>
                  <div className="rounded-xl bg-sand p-3"><div className="text-xs text-muted">Average rank</div><div className="text-2xl font-bold">#{lastScan.avg_rank}</div></div>
                </div>
                <div>
                  <h2 className="mb-1 font-semibold">Who beats you</h2>
                  {lastScan.rivals.length ? lastScan.rivals.map((r) => (
                    <div key={r.name} className="flex justify-between border-t border-[#EFEDE6] py-2 text-sm"><span>{r.name}</span><span className="text-muted">ahead at {r.times} points</span></div>
                  )) : <p className="text-sm text-muted">No one ranked above you.</p>}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="mx-auto flex max-w-[1320px] flex-wrap items-start gap-6 px-5 pb-16 pt-6">
        <section className="card min-w-0 flex-[999_1_560px] p-6">
          {me ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-[280px] flex-1">
                  <h2 className="font-display text-2xl font-bold">How {me.name} can rank higher</h2>
                  <p className="text-sm text-muted">Built from your profile, most impact first. Points are estimates.</p>
                </div>
                <div className="flex gap-2 text-center">
                  <div className="rounded-xl bg-sand px-4 py-2"><div className="text-xs text-muted">Score now</div><div className="text-2xl font-bold">{me.stats.score}</div></div>
                  <div className="rounded-xl bg-[#F1F8EE] px-4 py-2"><div className="text-xs text-leaf">Possible</div><div className="text-2xl font-bold text-leaf">{possible}</div></div>
                  <div className="rounded-xl bg-sand px-4 py-2"><div className="text-xs text-muted">Rank in type</div><div className="text-2xl font-bold">#{myRank} of {sameType}</div></div>
                </div>
              </div>
              <ol className="mt-4">
                {advice.map((a) => (
                  <li key={a.key} className="flex items-start gap-3 border-t border-[#EFEDE6] py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2"><strong>{a.title}</strong><span className={`pill ${impactCls[a.impact]}`}>{a.impact} impact</span><span className="text-xs font-semibold text-leaf">about +{a.pts} pts</span></div>
                      <p className="text-sm text-[#33404C]">{a.why}</p>
                    </div>
                    {a.href && <Link href={a.href} className="btn-light shrink-0">{a.action}</Link>}
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <>
              <h2 className="font-display text-2xl font-bold">How to rank higher</h2>
              <p className="mt-2 text-[#33404C]">Add your business to get a personal checklist: more reviews, replies to reviews, regular posts, a verified license, real photos, prices and matching details everywhere.</p>
            </>
          )}
          <p className="mt-3 text-xs text-muted">Business Scan never sells rank: sponsorship adds a label and placement, not points. Google uses its own signals, but the same steps help there too.</p>
        </section>

        <section className="card min-w-0 flex-[1_1_380px] p-6">
          <h2 className="text-lg font-bold">Business Scan leaderboard</h2>
          <p className="mb-3 text-xs text-muted">Score = reviews, rating, recommendations and likes. Sponsorship never changes it.</p>
          <form className="mb-2"><CategorySelect categories={cats} value={searchParams.cat} /></form>
          <ol>{board.map((b, i) => (
            <li key={b.id} className="flex items-center gap-3 border-t border-[#EFEDE6] py-2.5">
              <span className="w-7 font-bold text-muted">#{i + 1}</span>
              <div className="min-w-0 flex-1"><Link href={`/biz/${b.slug}`} className="font-semibold hover:underline">{b.name}</Link><div className="text-xs text-muted">{b.categoryName}</div><div className="mt-0.5"><Stars value={Number(b.stats.avg_stars)} count={b.stats.review_count} /></div></div>
              <div className="h-2 w-28 overflow-hidden rounded-full bg-[#EFEDE6]"><div className="h-2 bg-rust" style={{ width: `${b.stats.score}%` }} /></div>
              <strong className="w-8 text-right">{b.stats.score}</strong>
            </li>))}</ol>
        </section>
      </div>
    </>
  );
}
