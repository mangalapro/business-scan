import Link from "next/link";
import type { Metadata } from "next";
import { getCategories, listBusinesses } from "@/lib/data";
import { getUser, supabaseServer } from "@/lib/supabase/server";
import { matchBusinesses, sortMatches, sponsoredPicks, understand, SORT_MODES, type SortMode } from "@/lib/ai";
import { geocode, type Place } from "@/lib/geo";
import { fmtMiles, openNow, plural, priceSigns } from "@/lib/util";
import { Initials, SponsorBadge, Stars, VerifiedBadge } from "@/components/ui";
import { QuoteForm } from "@/components/QuoteForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ask AI – describe what you need", description: "Describe what you need in your own words and Business Scan finds local businesses whose listings match.", robots: { index: false } };

const EXAMPLES = [
  "Affordable auto insurance in Long Beach that accepts drivers with a DUI and offers SR-22 filing",
  "Best rated auto insurance in Long Beach",
  "Most recommended plumber near 90804",
  "Mechanic near 90813 open now that does brakes",
  "Spanish-speaking tax preparer in Long Beach",
  "Vegan restaurant within 5 miles of 90802, 4 stars and up",
];

const SORT_LABEL: Record<SortMode, string> = { best_match: "Best match", top_rated: "Best rated", most_recommended: "Most recommended" };
const QUICK = [
  { label: "⭐ Best rated near me", q: "Best rated businesses in Long Beach" },
  { label: "👍 Most recommended", q: "Most recommended businesses in Long Beach" },
  { label: "🛡️ Best rated insurance", q: "Best rated insurance in Long Beach" },
  { label: "🔧 Top rated mechanic", q: "Top rated mechanic in Long Beach" },
  { label: "🍽️ Most popular restaurants", q: "Most popular restaurants in Long Beach" },
  { label: "🏠 Recommended home services", q: "Most recommended home services in Long Beach" },
];

export default async function Ask({ searchParams }: { searchParams: { q?: string; sort?: string } }) {
  const q = (searchParams.q || "").trim().slice(0, 300);
  const user = q ? await getUser() : null;

  let body: React.ReactNode = null;
  if (q) {
    const cats = await getCategories();
    const { need, usedAI } = await understand(q, cats);
    let place: Place | null = null;
    if (need.near) place = await geocode(need.near);
    const miles = need.radius_miles || 10;
    let list = await listBusinesses({ category: need.category_slug || undefined, near: place ? { lat: place.lat, lng: place.lng, miles } : undefined });
    if (need.open_now) list = list.filter((b) => openNow(b.hours).open);
    if (need.min_stars) list = list.filter((b) => b.stats.review_count > 0 && Number(b.stats.avg_stars) >= need.min_stars!);
    if (need.price_max) list = list.filter((b) => !b.price_level || b.price_level <= need.price_max!);
    if (need.language) list = list.filter((b) => b.languages.some((l) => l.toLowerCase().startsWith(need.language!.toLowerCase().slice(0, 4))));

    const { data: menu } = list.length
      ? await supabaseServer().from("menu_items").select("business_id,name").in("business_id", list.slice(0, 200).map((b) => b.id))
      : { data: [] as { business_id: string; name: string }[] };
    const menuByBiz = new Map<string, string[]>();
    (menu || []).forEach((m) => menuByBiz.set(m.business_id, [...(menuByBiz.get(m.business_id) || []), m.name]));
    const sort: SortMode = SORT_MODES.includes(searchParams.sort as SortMode) ? (searchParams.sort as SortMode) : need.sort;
    const matched = matchBusinesses(list, need, menuByBiz);
    const results = sortMatches(matched, sort).slice(0, 10);
    const sponsored = sponsoredPicks(matched);
    const full = results.filter((r) => need.keywords.length && !r.missing.length);
    const cat = cats.find((c) => c.slug === need.category_slug);

    const chips = [
      cat?.name, place ? `within ${miles} mi of ${place.label}` : need.near ? `“${need.near}” (location not found, showing all areas)` : null,
      need.open_now ? "open now" : null, need.min_stars ? `${need.min_stars}★ and up` : null,
      need.price_max ? `${priceSigns(need.price_max)} or less` : null, need.language ? `speaks ${need.language}` : null,
      ...need.keywords.map((k) => `mentions “${k}”`),
    ].filter(Boolean) as string[];

    body = (
      <>
        <section className="card mb-5 p-5">
          <h2 className="text-sm font-bold uppercase tracking-wide text-muted">What I looked for</h2>
          {usedAI && need.summary && <p className="mt-1">{need.summary}</p>}
          <div className="mt-2 flex flex-wrap gap-1.5">{chips.length ? chips.map((c) => <span key={c} className="pill bg-sand">{c}</span>) : <span className="text-sm text-muted">All businesses</span>}</div>
          <p className="mt-3 text-xs text-muted">Matches come only from what each business put on its Business Scan listing. Always confirm details, prices and eligibility with the business. Sponsored businesses appear only in the labeled Sponsored box and never change the ranked results.{sort === "top_rated" ? " Best rated weighs the star average by how many reviews a business has." : ""}</p>
        </section>

        {sponsored.length > 0 && (
          <section className="mb-5 rounded-2xl border border-[#F1D98A] bg-[#FFF9E6] p-4" aria-label="Sponsored">
            <div className="mb-2 flex items-center gap-2"><SponsorBadge tier="sponsored" /><span className="text-xs text-muted">Paid placement. Shown separately so it never changes the ranked results below.</span></div>
            <ul className="grid gap-3 sm:grid-cols-2">{sponsored.map(({ b }) => (
              <li key={b.id} className="flex gap-3 rounded-xl bg-white p-3">
                <Initials b={b} size={48} />
                <div className="min-w-0">
                  <Link href={`/biz/${b.slug}`} className="font-bold hover:underline">{b.name}</Link>
                  <div className="text-sm text-muted"><Stars value={Number(b.stats.avg_stars)} count={b.stats.review_count} /></div>
                  <div className="mt-1.5 flex gap-2">{b.phone && <a href={`tel:${b.phone}`} className="btn-rust">Call</a>}<Link href={`/biz/${b.slug}`} className="btn-light">See profile</Link></div>
                </div>
              </li>))}</ul>
          </section>
        )}

        {results.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="Sort results">
            <span className="text-sm font-semibold">Show me:</span>
            {SORT_MODES.map((m) => (
              <Link key={m} href={`/ask?${new URLSearchParams({ q, sort: m })}`} aria-current={m === sort ? "true" : undefined}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold ${m === sort ? "bg-ink text-white" : "border border-[#D6D3C8]"}`}>
                {m === "top_rated" ? "⭐ " : m === "most_recommended" ? "👍 " : ""}{SORT_LABEL[m]}
              </Link>))}
          </div>
        )}

        {results.length === 0 ? (
          <div className="card border-dashed p-8 text-center text-muted">
            No listed businesses fit yet. Try a bigger area or fewer requirements, or <Link href={`/?${new URLSearchParams({ ...(need.category_slug ? { cat: need.category_slug } : {}) })}`} className="font-semibold text-rust underline">browse {cat?.name || "all businesses"}</Link>.
          </div>
        ) : (
          <>
            {need.keywords.length > 0 && !full.length && <p className="mb-3 rounded-xl bg-[#FCE7A8] p-3 text-sm">No listing mentions everything you asked for. These are the closest; ask them directly about the rest.</p>}
            <ol className="space-y-3">{results.map(({ b, hits, missing }, i) => {
              const o = openNow(b.hours);
              return (
                <li key={b.id} className="card flex gap-4 p-4">
                  <Initials b={b} size={64} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><Link href={`/biz/${b.slug}`} className="text-lg font-bold hover:underline">{i + 1}. {b.name}</Link><VerifiedBadge verified={b.stats.verified} />
                      {i === 0 && sort === "top_rated" && b.stats.review_count > 0 && <span className="pill bg-[#FCE7A8] text-[#5A4200]">🏆 Best rated</span>}
                      {i === 0 && sort === "most_recommended" && b.stats.rec_count > 0 && <span className="pill bg-[#DDEFD9] text-[#1F4A17]">👍 Most recommended</span>}</div>
                    <div className="flex flex-wrap gap-x-2 text-sm text-muted">
                      <Stars value={Number(b.stats.avg_stars)} count={b.stats.review_count} />
                      <span>· {priceSigns(b.price_level)} · {b.categoryName} · {b.city}</span>
                      {b.miles != null && <span>· {fmtMiles(b.miles)}</span>}
                      <span className={o.open ? "font-semibold text-leaf" : ""}>· {o.open ? "Open now" : "Closed now"}</span>
                    </div>
                    <ul className="mt-2 space-y-0.5 text-sm">
                      {hits.length > 0 && <li><span className="font-semibold text-leaf">✓ Listing mentions:</span> {hits.join(", ")}</li>}
                      {missing.length > 0 && <li className="text-muted">? Not on listing: {missing.join(", ")} (ask them)</li>}
                      {b.languages.length > 1 && <li className="text-muted">Speaks {b.languages.join(", ")}</li>}
                      {b.stats.rec_count > 0 ? <li className="text-muted">👍 Recommended by {plural(b.stats.rec_count, "neighbor")}</li> : sort === "most_recommended" && <li className="text-muted">No recommendations yet</li>}
                    </ul>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {b.phone && <a href={`tel:${b.phone}`} className="btn-rust">Call</a>}
                      <Link href={`/biz/${b.slug}`} className="btn-light">See profile</Link>
                      <Link href={`/compare?ids=${b.id}`} className="btn-light">Compare</Link>
                    </div>
                  </div>
                </li>);
            })}</ol>

            <section id="quote" className="card mt-6 p-6">
              <h2 className="mb-1 text-xl font-bold">Get quotes from up to 3 of these</h2>
              <p className="mb-3 text-sm text-muted">Your request goes only to the businesses you tick.</p>
              {user ? (
                <QuoteForm businesses={results.slice(0, 6).map(({ b }) => ({ id: b.id, name: b.name }))} source="ai_search" defaultDetails={q} defaultEmail={user.email || ""} />
              ) : <p className="text-sm"><Link href={`/login?next=${encodeURIComponent(`/ask?q=${encodeURIComponent(q)}`)}`} className="font-semibold text-rust underline">Sign in to request quotes</Link></p>}
            </section>
          </>
        )}
      </>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-5 pb-16 pt-8">
      <h1 className="font-display text-3xl font-bold">Describe what you need</h1>
      <p className="mb-4 text-muted">Say it the way you&apos;d tell a friend. Business Scan finds local businesses whose listings match, and you can ask up to 3 of them for a quote.</p>
      <form className="mb-6">
        <label htmlFor="ask-q" className="sr-only">What do you need?</label>
        <textarea id="ask-q" name="q" rows={3} maxLength={300} required defaultValue={q} placeholder={EXAMPLES[0]} className="input text-base" />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button className="btn-rust">Find businesses</button>
          {!q && EXAMPLES.slice(1).map((e) => <Link key={e} href={`/ask?q=${encodeURIComponent(e)}`} className="rounded-full border border-[#D6D3C8] px-3 py-1.5 text-xs font-semibold">{e}</Link>)}
        </div>
      </form>
      {!q && (
        <section className="mb-6">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">Not sure what to type? Tap one</h2>
          <div className="grid gap-2 sm:grid-cols-3">{QUICK.map((x) => (
            <Link key={x.label} href={`/ask?q=${encodeURIComponent(x.q)}`} className="card p-3 text-sm font-semibold hover:border-rust">{x.label}</Link>))}</div>
        </section>
      )}
      {body}
    </div>
  );
}
