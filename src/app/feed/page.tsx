import Link from "next/link";
import { supabaseServer, getUser } from "@/lib/supabase/server";
import { getCategories, listBusinesses, getMyBusinesses, recommendedFor, tierRank } from "@/lib/data";
import { CategorySelect, Initials, SponsorBadge, Stars } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { Comments, LikeButton, RecommendButton, ShareMenu } from "@/components/Interactive";
import { createPost } from "@/app/actions";
import { siteUrl } from "@/lib/util";

export const dynamic = "force-dynamic";
export const metadata = { title: "Feed – updates, deals and events from Long Beach businesses" };

const KIND: Record<string, string> = { update: "Update", ad: "Ad", deal: "Deal", event: "Event" };

function ago(d: string) {
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60000);
  if (m < 60) return `${Math.max(1, m)}m`; if (m < 1440) return `${Math.round(m / 60)}h`; return `${Math.round(m / 1440)}d`;
}

export default async function Feed({ searchParams }: { searchParams: { cat?: string } }) {
  const user = await getUser();
  const sb = supabaseServer();
  const [cats, bizList, mine, rec] = await Promise.all([
    getCategories(), listBusinesses(), user ? getMyBusinesses(user.id) : Promise.resolve([]), recommendedFor(user?.id || null),
  ]);
  const byId = new Map(bizList.map((b) => [b.id, b]));
  const { data: posts } = await sb.from("posts").select("*, comments(body, created_at, profiles(display_name)), post_likes(user_id)").order("created_at", { ascending: false }).limit(60);
  const { data: myRecs } = user ? await sb.from("recommendations").select("business_id").eq("user_id", user.id) : { data: [] };
  const { data: boosts } = await sb.from("sponsorships").select("post_id,business_id,tier").gt("ends_at", new Date().toISOString());
  const recSet = new Set((myRecs || []).map((r) => r.business_id));
  const boosted = new Set((boosts || []).filter((x) => x.post_id).map((x) => x.post_id));

  const feed = (posts || [])
    .map((p) => ({ p, b: byId.get(p.business_id)! }))
    .filter(({ b }) => b && (!searchParams.cat || b.category_slug === searchParams.cat))
    .sort((x, y) => (boosted.has(y.p.id) ? 1 : 0) - (boosted.has(x.p.id) ? 1 : 0) || tierRank(y.b.stats.sponsor_tier) - tierRank(x.b.stats.sponsor_tier));
  const sponsors = bizList.filter((b) => b.stats.sponsor_tier).sort((a, b) => tierRank(b.stats.sponsor_tier) - tierRank(a.stats.sponsor_tier)).slice(0, 6);
  const tierLabel: Record<string, string> = { top: "Top sponsor", featured: "Featured", boost: "Boosted" };

  return (
    <>
      <div id="share" className="mx-auto max-w-[1320px] px-5 pt-6">
        <section className="card p-5 shadow-sm">
          <h2 className="mb-2 font-semibold">Share an update from your business</h2>
          {mine.length ? (
            <ActionForm action={createPost} submitLabel="Post" resetOnSuccess>
              <label htmlFor="post-title" className="sr-only">Update</label>
              <input id="post-title" name="title" required maxLength={200} placeholder="New hours, an event, a deal, a photo of today's work…" className="input" />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label htmlFor="post-biz" className="sr-only">Business</label>
                <select id="post-biz" name="business_id" className="input w-auto py-2 text-sm">{mine.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
                <label htmlFor="post-kind" className="sr-only">Type</label>
                <select id="post-kind" name="kind" className="input w-auto py-2 text-sm">{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                <label htmlFor="post-body" className="sr-only">Details</label>
                <input id="post-body" name="body" maxLength={2000} placeholder="More details (optional)" className="input min-w-[200px] flex-1 py-2 text-sm" />
              </div>
              <p className="mt-3 border-t border-line pt-3 text-sm text-muted">After you post, use <strong className="text-ink">Share</strong> on your post to send it to Facebook, X, LinkedIn, WhatsApp, Pinterest, Reddit or Threads. Nothing is posted to social media automatically.</p>
            </ActionForm>
          ) : (
            <p className="text-sm text-muted">{user ? <>Add your business to start posting. <Link href="/dashboard" className="font-semibold text-rust underline">List my business</Link></> : <><Link href="/login?next=/feed" className="font-semibold text-rust underline">Sign in</Link> to post for your business.</>}</p>
          )}
        </section>
      </div>

      <div className="mx-auto flex max-w-[1320px] flex-wrap items-start gap-6 px-5 pb-16 pt-6">
        <aside className="pin flex max-w-[320px] flex-[1_1_260px] flex-col gap-5">
          <form className="card p-4">
            <h2 className="mb-3 font-display text-lg font-bold">Browse</h2>
            <CategorySelect categories={cats} value={searchParams.cat} />
            <p className="mt-2 text-sm text-muted">{searchParams.cat ? `Showing ${cats.find((c) => c.slug === searchParams.cat)?.name}` : `Showing all ${cats.length} business types`}</p>
          </form>
          <section className="card p-4">
            <div className="flex justify-between"><h2 className="text-lg font-bold">Top sponsors</h2><span className="text-sm text-muted">This week</span></div>
            <p className="mb-2 text-sm text-muted">Ranked by sponsor level, then activity.</p>
            {sponsors.length === 0 && <p className="text-sm text-muted">No sponsors yet. <Link href="/pricing" className="font-semibold text-rust underline">Be the first</Link>.</p>}
            <ol>{sponsors.map((b, i) => (
              <li key={b.id} className="flex items-center gap-3 border-t border-[#EFEDE6] py-2.5">
                <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${i === 0 ? "bg-gold" : "bg-[#FCE7A8]"}`}>{i + 1}</span>
                <div><Link href={`/biz/${b.slug}`} className="font-semibold hover:underline">{b.name}</Link><div className="text-xs text-muted">{b.categoryName} · {tierLabel[b.stats.sponsor_tier!]}</div></div>
              </li>))}</ol>
          </section>
        </aside>

        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">
          {feed.length === 0 && <div className="card border-dashed p-8 text-center text-muted">No posts in this category yet.</div>}
          {feed.map(({ p, b }) => {
            const liked = !!user && p.post_likes.some((l: { user_id: string }) => l.user_id === user.id);
            const sponsored = boosted.has(p.id) || !!b.stats.sponsor_tier;
            return (
              <article key={p.id} className={`card p-5 ${b.stats.sponsor_tier === "top" ? "border-gold" : ""}`}>
                <div className="mb-3 flex items-center gap-3">
                  <Initials b={b} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/biz/${b.slug}`} className="font-semibold hover:underline">{b.name}</Link>
                    <div className="text-sm text-muted">{b.categoryName} · <Stars value={Number(b.stats.avg_stars)} count={b.stats.review_count} /> · {ago(p.created_at)}</div>
                  </div>
                  <span className="pill bg-sand">{KIND[p.kind]}</span>
                  {sponsored && <SponsorBadge tier="x" />}
                </div>
                <h3 className="text-lg font-semibold">{p.title}</h3>
                {p.body && <p className="mt-1 text-[15px] text-[#33404C]">{p.body}</p>}
                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#EFEDE6] pt-3">
                  <LikeButton postId={p.id} businessId={b.id} liked={liked} count={p.post_likes.length} signedIn={!!user} />
                  <Comments postId={p.id} businessId={b.id} signedIn={!!user}
                    comments={p.comments.map((c: { body: string; profiles: { display_name: string } | null }) => ({ who: c.profiles?.display_name || "Neighbor", body: c.body }))} />
                  <RecommendButton businessId={b.id} recommended={recSet.has(b.id)} count={b.stats.rec_count} signedIn={!!user} next="/feed" />
                  <Link href={`/biz/${b.slug}#reviews`} className="btn bg-sand">Reviews ({b.stats.review_count})</Link>
                  <Link href={`/messages?b=${b.id}`} className="btn bg-sand">Message</Link>
                  {b.phone && <a href={`tel:${b.phone}`} className="btn-dark">Call</a>}
                  <ShareMenu url={`${siteUrl()}/biz/${b.slug}`} text={`${b.name}: ${p.title}`} />
                </div>
              </article>
            );
          })}
        </div>

        <aside className="pin flex max-w-[360px] flex-[1_1_300px] flex-col gap-5">
          <section className="card p-4">
            <h2 className="text-lg font-bold">Recommended for you</h2>
            <p className="mb-2 text-sm text-muted">Learns from what you browse, like, comment on, recommend, review and message.</p>
            {rec.chips.length > 0 ? (
              <div className="mb-2 flex flex-wrap gap-1.5">{rec.chips.map(([slug, v]) => <span key={slug} className="pill bg-[#DDEFD9] text-[#1F4A17]">{cats.find((c) => c.slug === slug)?.name} · {v}</span>)}</div>
            ) : <p className="mb-2 text-xs text-muted">{user ? "No activity yet, so showing what's popular nearby." : "Sign in so suggestions learn from what you like."}</p>}
            {rec.picks.map(({ b, reason }) => (
              <div key={b.id} className="border-t border-[#EFEDE6] py-2.5">
                <Link href={`/biz/${b.slug}`} className="font-semibold hover:underline">{b.name}</Link>
                <div className="text-xs text-muted">{reason}</div>
              </div>
            ))}
          </section>
          <section className="rounded-2xl bg-ink p-4 text-white">
            <h2 className="font-bold">Promote your business</h2>
            <p className="mb-3 text-sm text-[#C9CED4]">Sponsored posts are labeled and shown higher. They never change ratings or scores.</p>
            <Link href="/pricing" className="btn w-full bg-gold text-ink">See prices</Link>
          </section>
        </aside>
      </div>
    </>
  );
}
