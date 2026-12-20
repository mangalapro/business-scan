import Link from "next/link";
import { supabaseServer, getUser } from "@/lib/supabase/server";
import { getCategories, listBusinesses, getMyBusinesses } from "@/lib/data";
import { CategorySelect, SponsorBadge, CallButton } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { ClaimDeal, ShareMenu } from "@/components/Interactive";
import { createDeal } from "@/app/actions";
import { daysLeft, plural, siteUrl } from "@/lib/util";

export const dynamic = "force-dynamic";
export const metadata = { title: "Deals & promotions in Long Beach" };

type SP = { cat?: string; type?: string; sort?: string };

export default async function Deals({ searchParams }: { searchParams: SP }) {
  const user = await getUser();
  const sb = supabaseServer();
  const today = new Date().toISOString().slice(0, 10);
  const [cats, bizList, mine, { data: deals }] = await Promise.all([
    getCategories(), listBusinesses(), user ? getMyBusinesses(user.id) : Promise.resolve([]),
    sb.from("deals").select("*, deal_claims(user_id)").gte("ends_at", today).limit(200),
  ]);
  const byId = new Map(bizList.map((b) => [b.id, b]));
  const sort = searchParams.sort || "ending";
  const list = (deals || [])
    .map((d) => ({ d, b: byId.get(d.business_id)! }))
    .filter(({ b, d }) => b && (!searchParams.cat || b.category_slug === searchParams.cat) && (!searchParams.type || d.type === searchParams.type))
    .sort((x, y) => sort === "popular" ? y.d.deal_claims.length - x.d.deal_claims.length
      : sort === "newest" ? +new Date(y.d.created_at) - +new Date(x.d.created_at)
      : +new Date(x.d.ends_at) - +new Date(y.d.ends_at));
  const link = (k: keyof SP, v: string) => {
    const p = new URLSearchParams(Object.entries(searchParams).filter(([, x]) => x) as [string, string][]);
    if (v) p.set(k, v); else p.delete(k);
    return `/deals?${p.toString()}`;
  };
  const chip = (on: boolean) => `rounded-full border px-4 py-2 text-sm font-semibold ${on ? "border-ink bg-ink text-white" : "border-[#D6D3C8] bg-white"}`;
  const fmt = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });

  return (
    <div className="mx-auto max-w-[1320px] px-5 pb-16 pt-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Deals &amp; promotions in Long Beach</h1>
          <p className="text-muted">Offers posted by local businesses. Get the code, then show it at the business.</p>
        </div>
        <span className="text-sm font-semibold text-muted">{plural(list.length, "offer")}</span>
      </div>
      <form className="mb-5 flex flex-wrap items-center gap-2.5">
        {searchParams.type && <input type="hidden" name="type" value={searchParams.type} />}
        {searchParams.sort && <input type="hidden" name="sort" value={searchParams.sort} />}
        <div className="w-60"><CategorySelect categories={cats} value={searchParams.cat} /></div>
        {[["", "All offers"], ["deal", "Deals"], ["promotion", "Promotions"], ["coupon", "Coupons"]].map(([v, l]) => (
          <Link key={l} href={link("type", v)} className={chip((searchParams.type || "") === v)}>{l}</Link>))}
        <span className="mx-1 h-6 w-px bg-[#D6D3C8]" />
        {[["ending", "Ending soon"], ["popular", "Most claimed"], ["newest", "Newest"]].map(([v, l]) => (
          <Link key={v} href={link("sort", v)} className={chip(sort === v)}>{l}</Link>))}
      </form>

      <div className="flex flex-wrap items-start gap-6">
        <div className="min-w-0 flex-[999_1_600px]">
          {list.length === 0 && <div className="card border-dashed p-8 text-center text-muted">No deals here yet. Check back soon.</div>}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4">
            {list.map(({ d, b }) => {
              const left = daysLeft(d.ends_at); const soon = left <= 3;
              const claimed = !!user && d.deal_claims.some((c: { user_id: string }) => c.user_id === user.id);
              return (
                <article key={d.id} className={`card flex flex-col overflow-hidden ${soon ? "border-rust" : ""}`}>
                  <div className="flex items-start justify-between gap-2 bg-[#FCE0CF] px-4 py-4">
                    <span className="font-display text-3xl font-bold">{d.badge}</span>
                    <div className="flex flex-col items-end gap-1"><span className="pill bg-white capitalize">{d.type}</span><SponsorBadge tier={b.stats.sponsor_tier === "top" || b.stats.sponsor_tier === "featured" ? "x" : null} /></div>
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <Link href={`/biz/${b.slug}`} className="text-sm font-bold text-rust">{b.name} <span className="font-medium text-muted">· {b.categoryName}</span></Link>
                    <h2 className="text-lg font-semibold leading-snug">{d.title}</h2>
                    {d.details && <p className="text-sm text-[#33404C]">{d.details}</p>}
                    <p className="text-sm"><span className={`font-bold ${soon ? "text-rust" : ""}`}>{soon ? `Ending soon · ends ${fmt(d.ends_at)}` : `Ends ${fmt(d.ends_at)} · ${plural(left, "day")} left`}</span> <span className="text-muted">· {d.deal_claims.length} claimed</span></p>
                    <p className="text-xs text-muted">{d.terms}</p>
                    <div className="mt-auto flex flex-wrap gap-2 pt-1">
                      <ClaimDeal dealId={d.id} code={d.code} bizName={b.name} claimed={claimed} signedIn={!!user} />
                      {b.phone && <CallButton phone={b.phone} className="btn-light" />}
                      <ShareMenu url={`${siteUrl()}/deals`} text={`${b.name}: ${d.title}`} />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
        <aside id="post" className="card flex flex-[1_1_300px] flex-col gap-2 p-5">
          <h2 className="text-xl font-bold">Post a deal for your business</h2>
          <p className="text-sm text-muted">Free on every plan. Your deal shows on this page right away.</p>
          {mine.length ? (
            <ActionForm action={createDeal} submitLabel="Post deal" buttonClass="btn-rust w-full" resetOnSuccess>
              <div className="flex flex-col gap-2">
                <label className="label" htmlFor="dl-biz">Business</label>
                <select id="dl-biz" name="business_id" className="input">{mine.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
                <label className="label" htmlFor="dl-title">Offer title</label>
                <input id="dl-title" name="title" required placeholder="e.g. 15% off your first visit" className="input" />
                <label className="label" htmlFor="dl-badge">Short badge</label>
                <input id="dl-badge" name="badge" maxLength={14} placeholder="15% OFF" className="input" />
                <label className="label" htmlFor="dl-details">Details</label>
                <input id="dl-details" name="details" maxLength={400} className="input" />
                <label className="label" htmlFor="dl-type">Type</label>
                <select id="dl-type" name="type" className="input"><option value="deal">Deal</option><option value="promotion">Promotion</option><option value="coupon">Coupon</option></select>
                <label className="label" htmlFor="dl-days">Runs for</label>
                <select id="dl-days" name="days" defaultValue="14" className="input"><option value="7">7 days</option><option value="14">14 days</option><option value="30">30 days</option></select>
                <label className="label" htmlFor="dl-code">Code customers show you</label>
                <input id="dl-code" name="code" maxLength={20} placeholder="WELCOME15" className="input" />
                <label className="label" htmlFor="dl-terms">Terms</label>
                <input id="dl-terms" name="terms" placeholder="One per customer. Can't be combined with other offers." className="input" />
              </div>
            </ActionForm>
          ) : (
            <p className="text-sm">{user ? <Link href="/dashboard" className="font-semibold text-rust underline">Add your business first</Link> : <Link href="/login?next=/deals" className="font-semibold text-rust underline">Sign in to post a deal</Link>}</p>
          )}
          <p className="text-xs text-muted">Businesses must honor every code until the end date. Deals that mislead customers are removed.</p>
        </aside>
      </div>
    </div>
  );
}
