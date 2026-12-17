import Link from "next/link";
import { getCategories, listBusinesses, tierRank } from "@/lib/data";
import { BizCard, CategorySelect } from "@/components/ui";
import { openNow } from "@/lib/util";

export const dynamic = "force-dynamic";

type SP = { cat?: string; q?: string; open?: string; top?: string; sort?: string };

export default async function Explore({ searchParams }: { searchParams: SP }) {
  const [cats, all] = await Promise.all([getCategories(), listBusinesses({ category: searchParams.cat, q: searchParams.q })]);
  let list = all;
  if (searchParams.open) list = list.filter((b) => openNow(b.hours).open);
  if (searchParams.top) list = list.filter((b) => b.stats.review_count > 0 && Number(b.stats.avg_stars) >= 4);
  const sort = searchParams.sort || "best";
  list = [...list].sort((a, b) =>
    sort === "reviews" ? b.stats.review_count - a.stats.review_count
      : tierRank(b.stats.sponsor_tier) - tierRank(a.stats.sponsor_tier) || b.stats.score - a.stats.score);
  const catName = cats.find((c) => c.slug === searchParams.cat)?.name;
  const toggle = (k: keyof SP, v: string) => {
    const p = new URLSearchParams(Object.entries(searchParams).filter(([, x]) => x) as [string, string][]);
    if (p.get(k) === v) p.delete(k); else p.set(k, v);
    return `/?${p.toString()}`;
  };
  const chip = (on: boolean) => `rounded-full border px-4 py-2 text-sm font-semibold ${on ? "border-ink bg-ink text-white" : "border-[#D6D3C8] bg-white"}`;

  return (
    <div className="mx-auto max-w-[1320px] px-5 pb-16 pt-6">
      <form className="mb-4 flex flex-wrap items-center gap-2.5">
        <h1 className="mr-3 font-display text-2xl font-bold">{searchParams.q ? `Results for “${searchParams.q}”` : `${catName || "Best businesses"} in Long Beach, CA`}</h1>
        {searchParams.q && <input type="hidden" name="q" value={searchParams.q} />}
        <div className="w-60"><CategorySelect categories={cats} value={searchParams.cat} /></div>
        <Link href={toggle("open", "1")} className={chip(!!searchParams.open)}>Open now</Link>
        <Link href={toggle("top", "1")} className={chip(!!searchParams.top)}>4★ &amp; up</Link>
        <Link href={toggle("sort", "best")} className={chip(sort === "best")}>Best match</Link>
        <Link href={toggle("sort", "reviews")} className={chip(sort === "reviews")}>Most reviewed</Link>
      </form>
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3.5">
          {list.length === 0 && (
            <div className="card border-dashed p-8 text-center text-muted">
              No businesses match yet. <Link href="/dashboard" className="font-semibold text-rust underline">List your business free</Link>.
            </div>
          )}
          {list.map((b, i) => <BizCard key={b.id} b={b} num={i + 1} />)}
          <p className="text-xs text-muted">Sponsored businesses are labeled. Paying never changes ratings, reviews or the Business Scan score.</p>
        </div>
        <aside className="pin min-w-0 flex-[1_1_360px]">
          <iframe title="Map of Long Beach" className="h-[520px] w-full rounded-2xl border border-line" loading="lazy"
            src={`https://maps.google.com/maps?q=${encodeURIComponent(`${catName || "businesses"} Long Beach CA`)}&z=12&output=embed`} />
        </aside>
      </div>
    </div>
  );
}
