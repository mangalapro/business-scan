import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { supabaseServer, getUser } from "@/lib/supabase/server";
import { getBusinessBySlug, getCategories, listBusinesses, logActivity } from "@/lib/data";
import { Initials, SponsorBadge, Stars, StarIcons, CallButton, telHref } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { QuoteForm } from "@/components/QuoteForm";
import { CopyLink, RecommendButton, ShareMenu } from "@/components/Interactive";
import { addReview, requestBooking } from "@/app/actions";
import { supportEmail } from "@/lib/settings";
import { citySlug, stateSlug } from "@/lib/geo";
import { hoursTable, openNow, plural, priceSigns, siteUrl } from "@/lib/util";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const b = await getBusinessBySlug(params.slug);
  if (!b) return { title: "Business not found" };
  const desc = `${b.name} in ${b.city}, ${b.state}. ${b.description.slice(0, 120)} See reviews, deals, prices and hours, call or message them on Business Scan.`;
  return { title: `${b.name} – ${b.categoryName} in ${b.city}, ${b.state}`, description: desc, alternates: { canonical: `/biz/${b.slug}` }, openGraph: { title: b.name, description: desc, images: b.photo_urls[0] ? [b.photo_urls[0]] : [] } };
}

const STAR_WORDS: Record<number, string> = { 5: "Excellent", 4: "Good", 3: "OK", 2: "Poor", 1: "Bad" };

export default async function Profile({ params }: { params: { slug: string } }) {
  const b = await getBusinessBySlug(params.slug);
  if (!b) notFound();
  const user = await getUser();
  const sb = supabaseServer();
  const today = new Date().toISOString().slice(0, 10);
  const [cats, all, { data: reviews }, { data: menu }, { data: posts }, { data: deals }, { data: licenses }, myRec] = await Promise.all([
    getCategories(), listBusinesses({ category: b.category_slug }),
    sb.from("reviews").select("*, profiles(display_name)").eq("business_id", b.id).order("created_at", { ascending: false }),
    sb.from("menu_items").select("*").eq("business_id", b.id).order("sort"),
    sb.from("posts").select("*").eq("business_id", b.id).order("created_at", { ascending: false }).limit(5),
    sb.from("deals").select("*").eq("business_id", b.id).gte("ends_at", today),
    sb.from("business_licenses").select("issuer,license_number,status").eq("business_id", b.id),
    user ? sb.from("recommendations").select("business_id").eq("business_id", b.id).eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  if (user && user.id !== b.owner_id) await logActivity(user.id, "view", b.category_slug);

  const o = openNow(b.hours);
  const cat = cats.find((c) => c.slug === b.category_slug);
  const similar = all.filter((x) => x.id !== b.id).sort((x, y) => y.stats.score - x.stats.score).slice(0, 3);
  const rv = reviews || [];
  const url = `${siteUrl()}/biz/${b.slug}`;
  const address = [b.street, b.city, b.state, b.zip].filter(Boolean).join(", ");
  const dir = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.name} ${address}`)}`;
  const isOwner = user?.id === b.owner_id;
  const myReview = user ? rv.find((r) => r.user_id === user.id) : undefined;

  const jsonLd = {
    "@context": "https://schema.org", "@type": "LocalBusiness", name: b.name, url, telephone: b.phone || undefined,
    image: b.photo_urls[0] || b.logo_url || undefined, priceRange: b.price_level ? "$".repeat(b.price_level) : undefined,
    address: { "@type": "PostalAddress", streetAddress: b.street || undefined, addressLocality: b.city, addressRegion: b.state, postalCode: b.zip || undefined, addressCountry: "US" },
    geo: b.lat && b.lng ? { "@type": "GeoCoordinates", latitude: b.lat, longitude: b.lng } : undefined,
    aggregateRating: b.stats.review_count ? { "@type": "AggregateRating", ratingValue: Number(b.stats.avg_stars).toFixed(1), reviewCount: b.stats.review_count } : undefined,
    sameAs: Object.values(b.socials || {}),
  };

  return (
    <div className="mx-auto max-w-[1320px] px-5 pb-16 pt-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav aria-label="Breadcrumb" className="text-sm font-semibold text-muted">
        <Link href="/" className="hover:underline">Explore</Link> ›{" "}
        <Link href={`/${b.category_slug}/${stateSlug(b.state)}/${citySlug(b.city)}`} className="hover:underline">{b.categoryName} in {b.city}, {b.state}</Link> › <span className="text-ink">{b.name}</span>
      </nav>

      {b.photo_urls.length > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-2 overflow-hidden rounded-2xl">
          {b.photo_urls.slice(0, 3).map((p, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={p} alt={`${b.name} photo ${i + 1}`} className="h-56 w-full object-cover" />
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-start gap-6">
        <div className="min-w-0 flex-[999_1_600px] space-y-5">
          <section className="card p-6">
            <div className="flex flex-wrap items-start gap-4">
              <Initials b={b} size={84} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap gap-2">
                  {b.stats.license_ok && (b.stats.verified ? <span className="pill bg-[#DDEFD9] text-[#1F4A17]">✓ Licensed &amp; verified by Business Scan</span> : <span className="pill bg-[#FCE7A8] text-[#5A4200]">License not yet verified</span>)}
                  <SponsorBadge tier={b.stats.sponsor_tier} />
                </div>
                <h1 className="mt-1 font-display text-3xl font-bold">{b.name}</h1>
                <div className="text-[15px]"><Stars value={Number(b.stats.avg_stars)} count={b.stats.review_count} /> <span className="text-muted">· {priceSigns(b.price_level)} · {b.categoryName}</span> {!isOwner && <a href="#write-review" className="ml-1 text-sm font-semibold text-rust underline">Write a review</a>}</div>
                <div className="text-[15px]"><span className={`font-semibold ${o.open ? "text-leaf" : "text-[#A3311E]"}`}>{o.open ? "Open now" : "Closed now"}</span> · {o.today}</div>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {b.phone && <CallButton phone={b.phone} className="btn-rust" />}
              <a href={dir} target="_blank" rel="noopener" className="btn-dark">Directions</a>
              {b.website && <a href={b.website} target="_blank" rel="noopener" className="btn-light">Website</a>}
              {!isOwner && <a href="#quote" className="btn bg-gold text-ink">Get a quote</a>}
              {isOwner ? <Link href="/messages" className="btn-light">💬 My inbox</Link> : <Link href={`/messages?b=${b.id}`} className="btn-light">💬 Message</Link>}
              <RecommendButton businessId={b.id} recommended={!!myRec.data} count={b.stats.rec_count} signedIn={!!user} next={`/biz/${b.slug}`} />
              <Link href={`/compare?ids=${b.id}`} className="btn-light">Compare</Link>
              <ShareMenu url={url} text={b.name} />
            </div>
          </section>

          <section className="card p-6">
            <h2 className="mb-2 text-xl font-bold">About</h2>
            <p className="text-[#33404C]">{b.description || `${b.name} is a ${b.categoryName.toLowerCase()} business in ${b.city}.`}</p>
            {b.services.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{b.services.map((s) => <span key={s} className="pill bg-sand">{s}</span>)}</div>}
          </section>

          {!isOwner && (
            <section id="quote" className="card p-6">
              <h2 className="mb-1 text-xl font-bold">Request a quote</h2>
              <p className="mb-3 text-sm text-muted">Tell {b.name} what you need. Your request goes only to them.</p>
              {user ? (
                <QuoteForm businesses={[{ id: b.id, name: b.name }]} source="profile" defaultEmail={user.email || ""}
                  services={Array.from(new Set([...b.services, ...(menu || []).map((m) => m.name as string)])).slice(0, 30)} />
              ) : <p className="text-sm"><Link href={`/login?next=/biz/${b.slug}`} className="font-semibold text-rust underline">Sign in to request a quote</Link></p>}
            </section>
          )}

          {(menu || []).length > 0 && (
            <section className="card p-6">
              <h2 className="mb-2 text-xl font-bold">Services &amp; prices</h2>
              {(menu || []).map((m) => (
                <div key={m.id} className="flex justify-between gap-3 border-t border-[#EFEDE6] py-2.5"><div><div className="font-semibold">{m.name}</div>{m.note && <div className="text-sm text-muted">{m.note}</div>}</div><strong>{m.price}</strong></div>
              ))}
              <p className="mt-2 text-xs text-muted">Prices are set by the business and may change. Confirm when you book.</p>
              {!isOwner && (
                <ActionForm action={requestBooking} submitLabel="Request booking" buttonClass="btn bg-gold text-ink" className="mt-3 border-t border-line pt-3">
                  <input type="hidden" name="business_id" value={b.id} />
                  <div className="flex flex-wrap gap-2">
                    <label htmlFor="bk-svc" className="sr-only">Service</label>
                    <select id="bk-svc" name="service" className="input w-auto">{(menu || []).map((m) => <option key={m.id}>{m.name}</option>)}</select>
                    <label htmlFor="bk-note" className="sr-only">Preferred day and time</label>
                    <input id="bk-note" name="note" placeholder="Preferred day and time" className="input min-w-[200px] flex-1" />
                  </div>
                </ActionForm>
              )}
            </section>
          )}

          {(deals || []).length > 0 && (
            <section className="card p-6">
              <h2 className="mb-2 text-xl font-bold">Current deals</h2>
              {(deals || []).map((d) => <p key={d.id} className="border-t border-[#EFEDE6] py-2"><strong className="text-rust">{d.badge}</strong> {d.title} <Link href="/deals" className="text-sm font-semibold underline">Get code</Link></p>)}
            </section>
          )}

          <section id="reviews" className="card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold">Reviews</h2>
              {isOwner && <CopyLink url={`${url}#reviews`} label="Copy review link" />}
            </div>
            <div className="my-3 space-y-1">
              {[5, 4, 3, 2, 1].map((k) => { const n = rv.filter((r) => r.stars === k).length; const pct = rv.length ? Math.round((n / rv.length) * 100) : 0; return (
                <div key={k} className="flex items-center gap-2 text-sm"><span className="w-12">{k} star</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EFEDE6]"><div className="h-2 bg-gold" style={{ width: `${pct}%` }} /></div><span className="w-6 text-right text-muted">{n}</span></div>); })}
            </div>
            {rv.length === 0 && <p className="text-muted">No reviews yet. Be the first.</p>}
            {rv.map((r) => (
              <div key={r.id} className="border-t border-[#EFEDE6] py-3">
                <div className="text-sm"><strong>{r.profiles?.display_name || "Neighbor"}</strong> <StarIcons value={r.stars} className="text-[15px]" /> <span className="text-muted">· {new Date(r.created_at).toLocaleDateString("en-US")}</span></div>
                <p className="text-[#33404C]">{r.body}</p>
                {r.owner_reply && <p className="mt-1 rounded-lg bg-sand p-2 text-sm"><strong>Reply from {b.name}:</strong> {r.owner_reply}</p>}
              </div>
            ))}
            <div id="write-review" className="scroll-mt-24">
            {isOwner ? (
              <p className="mt-3 rounded-xl bg-sand p-3 text-sm">This is your business, so you can&apos;t review it yourself. Share your review link with customers to collect reviews.</p>
            ) : user ? (
              <ActionForm action={addReview} submitLabel={myReview ? "Update my review" : "Post review"} className="mt-3 border-t border-line pt-3">
                <h3 className="mb-2 text-lg font-bold">{myReview ? "Update your review" : `Rate ${b.name}`}</h3>
                <input type="hidden" name="business_id" value={b.id} />
                <fieldset className="mb-3"><legend className="label">Your rating</legend>
                  <div className="flex flex-wrap gap-2">{[5, 4, 3, 2, 1].map((s) => (
                    <label key={s} className="cursor-pointer">
                      <input type="radio" name="stars" value={s} defaultChecked={s === (myReview?.stars ?? 5)} className="peer sr-only" />
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6D3C8] px-3 py-1.5 text-sm font-semibold peer-checked:border-gold peer-checked:bg-[#FFF4CC] peer-focus-visible:ring-2 peer-focus-visible:ring-rust">
                        <StarIcons value={s} /> {STAR_WORDS[s]}
                      </span>
                    </label>))}</div>
                </fieldset>
                <label htmlFor="rv-body" className="label">Your review</label>
                <textarea id="rv-body" name="body" required rows={3} maxLength={2000} defaultValue={myReview?.body || ""} placeholder="What went well? What could be better?" className="input" />
              </ActionForm>
            ) : (
              <div className="mt-3 rounded-xl border border-dashed border-[#D6D3C8] p-4 text-center">
                <p className="mb-2 font-semibold">Been to {b.name}? Share your experience.</p>
                <Link href={`/login?next=${encodeURIComponent(`/biz/${b.slug}#write-review`)}`} className="btn-rust">★ Sign in to write a review</Link>
                <p className="mt-2 text-xs text-muted">New here? <Link href="/signup" className="underline">Create a free account</Link> – it takes a minute.</p>
              </div>
            )}
            </div>
          </section>

          {(posts || []).length > 0 && (
            <section className="card p-6">
              <h2 className="mb-2 text-xl font-bold">Posts from the business</h2>
              {(posts || []).map((p) => <div key={p.id} className="border-t border-[#EFEDE6] py-2.5"><div className="text-xs font-semibold uppercase text-muted">{p.kind}</div><div className="font-semibold">{p.title}</div>{p.body && <p className="text-sm text-[#33404C]">{p.body}</p>}</div>)}
            </section>
          )}

          {similar.length > 0 && (
            <section className="card p-6">
              <h2 className="mb-2 text-xl font-bold">Similar businesses nearby</h2>
              {similar.map((s) => <div key={s.id} className="flex justify-between border-t border-[#EFEDE6] py-2.5"><Link href={`/biz/${s.slug}`} className="font-semibold hover:underline">{s.name}</Link><Stars value={Number(s.stats.avg_stars)} count={s.stats.review_count} /></div>)}
            </section>
          )}
        </div>

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-5">
          <section className="card p-5">
            <h2 className="mb-2 text-lg font-bold">Hours</h2>
            {hoursTable(b.hours).map((h) => <div key={h.day} className="flex justify-between border-t border-[#EFEDE6] py-1.5 text-sm"><span>{h.day}</span><span>{h.time}</span></div>)}
          </section>
          {b.stats.license_ok && <section className="card p-5">
            <h2 className="mb-2 text-lg font-bold">Business license</h2>
            {(licenses || []).length === 0 && <p className="text-sm text-muted">No license on file yet.{cat?.state_license ? ` This type of business is licensed by ${cat.state_license}.` : ""}</p>}
            {(licenses || []).map((l, i) => (
              <div key={i} className="border-t border-[#EFEDE6] py-2 text-sm"><div className="font-semibold">{l.issuer}</div><div>License # {l.license_number}</div>
                <div className={l.status === "verified" ? "font-semibold text-leaf" : "font-semibold text-[#8A5A00]"}>{l.status === "verified" ? "Verified" : l.status === "pending" ? "Being checked" : "Not verified"}</div></div>
            ))}
          </section>}
          <section className="card p-5 text-sm">
            <h2 className="mb-2 text-lg font-bold">Location &amp; contact</h2>
            {address && <p>{address}</p>}
            {b.phone && <p><a href={telHref(b.phone)} className="font-semibold">{b.phone}</a></p>}
            {b.website && <p><a href={b.website} target="_blank" rel="noopener" className="underline">{b.website.replace(/^https?:\/\//, "")}</a></p>}
            <p className="mt-1">Languages: {b.languages.join(", ")}</p>
            {Object.keys(b.socials || {}).length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{Object.entries(b.socials).map(([k, v]) => <a key={k} href={v} target="_blank" rel="noopener" className="rounded-full border border-[#D6D3C8] px-2.5 py-1 text-xs font-semibold capitalize">{k}</a>)}</div>}
          </section>
          <section className="card p-5">
            <h2 className="text-lg font-bold">Business Scan score</h2>
            <p className="font-display text-4xl font-bold">{b.stats.score}<span className="text-base text-muted"> / 99</span></p>
            <p className="text-xs text-muted">From {plural(b.stats.review_count, "review")}, {plural(b.stats.rec_count, "recommendation")} and activity. Never for sale.</p>
            {isOwner && <Link href={`/ranking?biz=${b.id}`} className="btn-dark mt-3 w-full">See how to rank higher</Link>}
          </section>
          <p className="px-1 text-xs text-muted">Something wrong on this page? <a href={`mailto:${await supportEmail()}?subject=${encodeURIComponent("Listing problem: " + b.name)}`} className="underline">Report a problem</a></p>
        </aside>
      </div>
    </div>
  );
}
