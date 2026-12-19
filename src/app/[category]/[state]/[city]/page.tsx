import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { cache } from "react";
import { cityIndex, getCategories, listBusinesses } from "@/lib/data";
import { getUser, supabaseServer } from "@/lib/supabase/server";
import { STATES, citySlug, stateFromSlug, stateSlug } from "@/lib/geo";
import { CATEGORY_ALIASES, MIN_INDEXED_LISTINGS } from "@/lib/seo";
import { openNow, plural, siteUrl } from "@/lib/util";
import { BizCard } from "@/components/ui";
import { QuoteForm } from "@/components/QuoteForm";

export const dynamic = "force-dynamic";

type P = { category: string; state: string; city: string };

const load = cache(async (p: P) => {
  const cats = await getCategories();
  const cat = cats.find((c) => c.slug === p.category);
  const st = stateFromSlug(p.state);
  if (!cat || !st) return null;
  const inState = await listBusinesses({ category: cat.slug, state: st });
  const list = inState.filter((b) => citySlug(b.city) === p.city).sort((a, b) => b.stats.score - a.stats.score);
  if (!list.length) return null;
  const cityName = list[0].city;
  const idx = await cityIndex(st);
  return { cats, cat, st, list, cityName, idx };
});

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const d = await load(params);
  if (!d) return { title: "Page not found" };
  const n = d.list.length;
  const title = `${d.cat.name} in ${d.cityName}, ${d.st}: ${plural(n, "local business", "local businesses")} compared`;
  const description = `Compare ${plural(n, d.cat.name.toLowerCase() + " business", d.cat.name.toLowerCase() + " businesses")} in ${d.cityName}, ${d.st}: reviews, licenses, hours, services and prices. Call, message or request quotes on Business Scan.`;
  return {
    title, description,
    alternates: { canonical: `/${d.cat.slug}/${stateSlug(d.st)}/${citySlug(d.cityName)}` },
    robots: n >= MIN_INDEXED_LISTINGS ? undefined : { index: false, follow: true },
    openGraph: { title, description },
  };
}

export default async function CityGuide({ params }: { params: P }) {
  const alias = CATEGORY_ALIASES[params.category];
  if (alias) permanentRedirect(`/${alias}/${params.state}/${params.city}`);
  const d = await load(params);
  if (!d) notFound();
  const { cats, cat, st, list, cityName, idx } = d;
  const user = await getUser();
  const path = `/${cat.slug}/${stateSlug(st)}/${citySlug(cityName)}`;

  // Facts drawn only from the listings themselves.
  const reviewed = list.filter((b) => b.stats.review_count > 0);
  const totalReviews = reviewed.reduce((a, b) => a + b.stats.review_count, 0);
  const avg = totalReviews ? reviewed.reduce((a, b) => a + Number(b.stats.avg_stars) * b.stats.review_count, 0) / totalReviews : 0;
  const verified = list.filter((b) => b.stats.verified).length;
  const weekend = list.filter((b) => b.hours?.sat || b.hours?.sun).length;
  const openNowCount = list.filter((b) => openNow(b.hours).open).length;
  const count = (arr: string[]) => Object.entries(arr.reduce<Record<string, number>>((m, x) => ((m[x] = (m[x] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
  const services = count(list.flatMap((b) => b.services.map((s) => s.trim()).filter(Boolean))).slice(0, 12);
  const languages = count(list.flatMap((b) => b.languages)).filter(([l]) => l !== "English").slice(0, 6);
  const hoods = count(list.map((b) => b.neighborhood || "").filter(Boolean)).slice(0, 6);

  const { data: reviews } = await supabaseServer().from("reviews").select("stars,body,created_at,business_id").in("business_id", list.slice(0, 100).map((b) => b.id)).gte("stars", 4).order("created_at", { ascending: false }).limit(3);
  const byId = new Map(list.map((b) => [b.id, b]));

  const otherCities = count(idx.filter((r) => r.category_slug === cat.slug && citySlug(r.city) !== citySlug(cityName)).map((r) => r.city)).slice(0, 10);
  const otherCats = count(idx.filter((r) => citySlug(r.city) === citySlug(cityName) && r.category_slug !== cat.slug).map((r) => r.category_slug)).slice(0, 10);
  const catName = new Map(cats.map((c) => [c.slug, c.name]));
  const lower = cat.name.toLowerCase();

  const jsonLd = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Business Scan", item: siteUrl() },
      { "@type": "ListItem", position: 2, name: cat.name, item: `${siteUrl()}/?cat=${cat.slug}` },
      { "@type": "ListItem", position: 3, name: `${cityName}, ${st}`, item: `${siteUrl()}${path}` },
    ] },
    { "@context": "https://schema.org", "@type": "ItemList", name: `${cat.name} in ${cityName}, ${st}`, itemListElement: list.slice(0, 20).map((b, i) => ({ "@type": "ListItem", position: i + 1, url: `${siteUrl()}/biz/${b.slug}`, name: b.name })) },
  ];

  return (
    <div className="mx-auto max-w-[1200px] px-5 pb-16 pt-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav aria-label="Breadcrumb" className="text-sm font-semibold text-muted"><Link href="/" className="hover:underline">Explore</Link> › <Link href={`/?cat=${cat.slug}`} className="hover:underline">{cat.name}</Link> › <span className="text-ink">{cityName}, {st}</span></nav>
      <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">{cat.name} in {cityName}, {STATES[st]}</h1>
      <p className="mt-2 max-w-3xl text-[17px] text-[#33404C]">
        Business Scan lists {plural(list.length, `${lower} business`, `${lower} businesses`)} in {cityName}.
        {totalReviews > 0 && ` Together they have ${plural(totalReviews, "customer review")}, averaging ${avg.toFixed(1)} stars.`}
        {verified > 0 && ` ${verified} ${verified === 1 ? "has" : "have"} a license verified by Business Scan${cat.state_license ? ` (${cat.state_license})` : ""}.`}
        {weekend > 0 && ` ${weekend} ${weekend === 1 ? "is" : "are"} open on weekends.`}
        {languages.length > 0 && ` Languages spoken besides English include ${languages.map(([l]) => l).join(", ")}.`}
      </p>
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <span className="pill bg-sand">{openNowCount} open now</span>
        {hoods.map(([h, n]) => <span key={h} className="pill bg-sand">{h} · {n}</span>)}
      </div>

      <div className="mt-6 flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3.5">
          <h2 className="text-xl font-bold">Top-rated {lower} businesses in {cityName}</h2>
          <p className="-mt-2 text-sm text-muted">Ordered by the Business Scan score (reviews, rating, recommendations and activity). Paying never changes this order.</p>
          {list.slice(0, 30).map((b, i) => <BizCard key={b.id} b={b} num={i + 1} />)}
          {list.length > 30 && <Link href={`/?cat=${cat.slug}&near=${encodeURIComponent(`${cityName}, ${st}`)}`} className="font-semibold text-rust underline">See all {list.length} on the map →</Link>}

          {(reviews || []).length > 0 && (
            <section className="card p-5">
              <h2 className="mb-2 text-xl font-bold">What customers say</h2>
              {(reviews || []).map((r, i) => { const b = byId.get(r.business_id); return (
                <blockquote key={i} className="border-t border-[#EFEDE6] py-3 first:border-0">
                  <p className="text-[#33404C]">“{r.body.length > 220 ? r.body.slice(0, 217) + "…" : r.body}”</p>
                  <footer className="mt-1 text-sm text-muted">{"★".repeat(r.stars)} review of {b ? <Link href={`/biz/${b.slug}`} className="font-semibold underline">{b.name}</Link> : "a local business"}</footer>
                </blockquote>); })}
            </section>
          )}
        </div>

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-5">
          <section className="card p-5">
            <h2 className="mb-1 text-lg font-bold">Get quotes</h2>
            <p className="mb-3 text-sm text-muted">Send one request to up to 3 {lower} businesses in {cityName}.</p>
            {user ? <QuoteForm businesses={list.slice(0, 6).map((b) => ({ id: b.id, name: b.name }))} source="landing" defaultEmail={user.email || ""} />
              : <p className="text-sm"><Link href={`/login?next=${encodeURIComponent(path)}`} className="font-semibold text-rust underline">Sign in to request quotes</Link></p>}
          </section>
          {services.length > 0 && (
            <section className="card p-5">
              <h2 className="mb-2 text-lg font-bold">Popular services</h2>
              <div className="flex flex-wrap gap-1.5">{services.map(([s, n]) => (
                <Link key={s} href={`/ask?q=${encodeURIComponent(`${s} in ${cityName}, ${st}`)}`} className="rounded-full border border-[#D6D3C8] px-3 py-1 text-xs font-semibold">{s} · {n}</Link>))}</div>
            </section>
          )}
          {otherCities.length > 0 && (
            <section className="card p-5">
              <h2 className="mb-2 text-lg font-bold">{cat.name} in nearby cities</h2>
              <ul className="space-y-1 text-sm">{otherCities.map(([c, n]) => <li key={c}><Link href={`/${cat.slug}/${stateSlug(st)}/${citySlug(c)}`} className="underline">{c}</Link> <span className="text-muted">({n})</span></li>)}</ul>
            </section>
          )}
          {otherCats.length > 0 && (
            <section className="card p-5">
              <h2 className="mb-2 text-lg font-bold">More in {cityName}</h2>
              <ul className="space-y-1 text-sm">{otherCats.map(([c, n]) => <li key={c}><Link href={`/${c}/${stateSlug(st)}/${citySlug(cityName)}`} className="underline">{catName.get(c) || c}</Link> <span className="text-muted">({n})</span></li>)}</ul>
            </section>
          )}
          <p className="px-1 text-xs text-muted">Own a {lower} business in {cityName}? <Link href="/dashboard" className="font-semibold underline">List it free</Link>.</p>
        </aside>
      </div>
    </div>
  );
}
