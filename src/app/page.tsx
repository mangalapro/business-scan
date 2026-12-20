import Link from "next/link";
import { getCategories, listBusinesses, tierRank } from "@/lib/data";
import { BizCard, CategorySelect } from "@/components/ui";
import { BizMap } from "@/components/BizMap";
import { LocateMe } from "@/components/LocateMe";
import { openNow } from "@/lib/util";
import { RADII, citySlug, geocode, stateSlug, type Place } from "@/lib/geo";

export const dynamic = "force-dynamic";

type SP = { cat?: string; q?: string; open?: string; top?: string; sort?: string; near?: string; miles?: string; lat?: string; lng?: string };

export default async function Explore({ searchParams }: { searchParams: SP }) {
  const miles = RADII.includes(Number(searchParams.miles) as (typeof RADII)[number]) ? Number(searchParams.miles) : 10;
  let place: Place | null = null;
  let placeError = "";
  const lat = Number(searchParams.lat), lng = Number(searchParams.lng);
  if (searchParams.near?.trim()) {
    place = await geocode(searchParams.near);
    if (!place) placeError = `We couldn't find “${searchParams.near}”. Try a 5-digit ZIP code.`;
  } else if (searchParams.lat && searchParams.lng && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    place = { lat, lng, label: "your location" };
  }

  const [cats, all] = await Promise.all([
    getCategories(),
    listBusinesses({ category: searchParams.cat, q: searchParams.q, near: place ? { lat: place.lat, lng: place.lng, miles } : undefined }),
  ]);
  let list = all;
  if (searchParams.open) list = list.filter((b) => openNow(b.hours).open);
  if (searchParams.top) list = list.filter((b) => b.stats.review_count > 0 && Number(b.stats.avg_stars) >= 4);
  const sort = searchParams.sort || (place ? "near" : "best");
  list = [...list].sort((a, b) =>
    // Sponsored profiles always come first (Top sponsor, then Featured, then Boost) and carry a Sponsored label.
    tierRank(b.stats.sponsor_tier) - tierRank(a.stats.sponsor_tier) ||
    (sort === "reviews" ? b.stats.review_count - a.stats.review_count
      : sort === "near" && place ? (a.miles ?? 999) - (b.miles ?? 999)
        : b.stats.score - a.stats.score));
  const cat = cats.find((c) => c.slug === searchParams.cat);
  const where = place ? `within ${miles} mi of ${place.label}` : "near you";
  const toggle = (k: keyof SP, v: string) => {
    const p = new URLSearchParams(Object.entries(searchParams).filter(([, x]) => x) as [string, string][]);
    if (p.get(k) === v) p.delete(k); else p.set(k, v);
    return `/?${p.toString()}`;
  };
  const chip = (on: boolean) => `rounded-full border px-4 py-2 text-sm font-semibold ${on ? "border-ink bg-ink text-white" : "border-[#D6D3C8] bg-white"}`;
  const pins = list.filter((b) => b.lat != null && b.lng != null).slice(0, 100)
    .map((b) => ({ name: b.name, slug: b.slug, lat: b.lat!, lng: b.lng!, note: `${b.categoryName}${b.stats.review_count ? ` · ★ ${Number(b.stats.avg_stars).toFixed(1)}` : ""}` }));
  // City guide link when every result is in one city.
  const cities = new Set(list.map((b) => `${b.state}|${b.city}`));
  const guide = cat && cities.size === 1 && list.length ? { href: `/${cat.slug}/${stateSlug(list[0].state)}/${citySlug(list[0].city)}`, label: `${cat.name} guide for ${list[0].city}` } : null;

  return (
    <div className="mx-auto max-w-[1320px] px-5 pb-16 pt-6">
      <h1 className="mb-3 font-display text-2xl font-bold">{searchParams.q ? `Results for “${searchParams.q}” ${where}` : `${cat?.name || "Best businesses"} ${where}`}</h1>
      <form className="mb-3 flex flex-wrap items-center gap-2.5">
        {searchParams.q && <input type="hidden" name="q" value={searchParams.q} />}
        {searchParams.sort && <input type="hidden" name="sort" value={searchParams.sort} />}
        <input type="hidden" name="lat" defaultValue={searchParams.near ? "" : searchParams.lat || ""} />
        <input type="hidden" name="lng" defaultValue={searchParams.near ? "" : searchParams.lng || ""} />
        <div className="w-56"><CategorySelect categories={cats} value={searchParams.cat} autoSubmit={false} /></div>
        <label htmlFor="near" className="sr-only">City or ZIP code</label>
        <input id="near" name="near" defaultValue={searchParams.near || ""} placeholder="City or ZIP code" className="input w-48 rounded-full py-2 text-sm" />
        <label htmlFor="miles" className="sr-only">Distance</label>
        <select id="miles" name="miles" defaultValue={String(miles)} className="input w-auto rounded-full py-2 text-sm">
          {RADII.map((r) => <option key={r} value={r}>Within {r} mi</option>)}
        </select>
        <button className="btn-dark">Search</button>
        <LocateMe />
      </form>
      {placeError && <p role="alert" className="mb-3 font-semibold text-[#A3311E]">{placeError}</p>}
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <Link href={toggle("open", "1")} className={chip(!!searchParams.open)}>Open now</Link>
        <Link href={toggle("top", "1")} className={chip(!!searchParams.top)}>4★ &amp; up</Link>
        <Link href={toggle("sort", "best")} className={chip(sort === "best")}>Best match</Link>
        {place && <Link href={toggle("sort", "near")} className={chip(sort === "near")}>Nearest</Link>}
        <Link href={toggle("sort", "reviews")} className={chip(sort === "reviews")}>Most reviewed</Link>
        <Link href={`/ask${searchParams.q ? `?q=${encodeURIComponent(searchParams.q)}` : ""}`} className="ml-auto text-sm font-semibold text-rust underline">Describe what you need instead →</Link>
      </div>
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3.5">
          {list.length === 0 && (
            <div className="card border-dashed p-8 text-center text-muted">
              No businesses match yet{place ? `. Try a bigger distance` : ""}. <Link href="/dashboard" className="font-semibold text-rust underline">Add your business free</Link>.
            </div>
          )}
          {list.map((b, i) => <BizCard key={b.id} b={b} num={i + 1} />)}
          {guide && <Link href={guide.href} className="text-sm font-semibold text-rust underline">{guide.label} →</Link>}
          <p className="text-xs text-muted">Sponsored businesses are labeled and shown first. Paying never changes ratings, reviews or the Business Scan score. Distances are straight-line.</p>
        </div>
        <aside className="pin min-w-0 flex-[1_1_360px]">
          <BizMap pins={pins} center={place} label={`Map of ${cat?.name || "businesses"} ${where}`} />
          {list.length > pins.length && <p className="mt-2 text-xs text-muted">{list.length - pins.length} businesses haven&apos;t added a map location yet.</p>}
        </aside>
      </div>
    </div>
  );
}
