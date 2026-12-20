import Link from "next/link";
import type { BizWithStats } from "@/lib/types";
import { fmtMiles, openNow, priceSigns, plural } from "@/lib/util";

export function StarIcons({ value, className = "" }: { value: number; className?: string }) {
  const pct = Math.max(0, Math.min(100, (value / 5) * 100));
  return (
    <span className={`relative inline-block whitespace-nowrap leading-none tracking-[1px] ${className}`} aria-hidden="true">
      <span className="text-[#DAD6CA]">★★★★★</span>
      <span className="absolute inset-y-0 left-0 overflow-hidden text-[#E0A21B]" style={{ width: `${pct}%` }}>★★★★★</span>
    </span>
  );
}

export function Stars({ value, count }: { value: number; count: number }) {
  if (!count) return <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8A5A00]" aria-label="No reviews yet"><StarIcons value={0} /> New</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8A5A00]" aria-label={`${value.toFixed(1)} out of 5 stars, ${plural(count, "review")}`}>
      <StarIcons value={value} /> {value.toFixed(1)} <span className="font-normal text-muted">({plural(count, "review")})</span>
    </span>
  );
}

/** Turns "(562) 555-0101" into "+15625550101" so phones dial it reliably. */
export const telHref = (phone: string) => {
  const d = phone.replace(/[^0-9+]/g, "");
  return `tel:${d.startsWith("+") ? d : d.length === 10 ? `+1${d}` : d}`;
};

/** Call button that also shows the number, so people on a computer can see what to dial. */
export function CallButton({ phone, className = "btn-rust" }: { phone: string; className?: string }) {
  return <a href={telHref(phone)} className={className} aria-label={`Call ${phone}`}>📞 Call<span className="hidden sm:inline"> {phone}</span></a>;
}

export function SponsorBadge({ tier }: { tier: string | null }) {
  if (!tier) return null;
  return <span className="pill bg-[#FCE7A8] text-[#5A4200]">Sponsored</span>;
}

export function VerifiedBadge({ verified }: { verified: boolean }) {
  return verified ? <span className="pill bg-[#DDEFD9] text-[#1F4A17]">✓ Licensed</span> : null;
}

export function Initials({ b, size = 48 }: { b: { name: string; logo_url: string | null }; size?: number }) {
  if (b.logo_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={b.logo_url} alt={`${b.name} logo`} width={size} height={size} className="rounded-xl object-cover" style={{ width: size, height: size }} />;
  }
  const t = b.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return <span className="inline-flex items-center justify-center rounded-xl bg-[#FCE0CF] font-bold" style={{ width: size, height: size }}>{t}</span>;
}

export function BizCard({ b, num }: { b: BizWithStats; num?: number }) {
  const o = openNow(b.hours);
  return (
    <article className={`card flex gap-4 p-4 ${b.stats.sponsor_tier === "top" ? "border-gold" : ""}`}>
      <Initials b={b} size={72} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/biz/${b.slug}`} className="text-lg font-bold hover:underline">{num ? `${num}. ` : ""}{b.name}</Link>
          <VerifiedBadge verified={b.stats.verified} />
          <SponsorBadge tier={b.stats.sponsor_tier} />
        </div>
        <div className="mt-0.5 flex flex-wrap gap-x-2 text-sm text-muted">
          <Stars value={Number(b.stats.avg_stars)} count={b.stats.review_count} />
          <span>· {priceSigns(b.price_level)} · {b.categoryName}</span>
          {b.neighborhood && <span>· {b.neighborhood}</span>}
          {b.miles != null && <span>· {fmtMiles(b.miles)}</span>}
        </div>
        <div className="mt-1 text-sm"><span className={`font-semibold ${o.open ? "text-leaf" : "text-[#A3311E]"}`}>{o.open ? "Open now" : "Closed now"}</span> · {o.today}</div>
        <div className="mt-3 flex flex-wrap gap-2">
          {b.phone && <CallButton phone={b.phone} className="btn-rust" />}
          <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.name} ${b.street || ""} ${b.city} ${b.state}`)}`} target="_blank" rel="noopener" className="btn-light">Directions</a>
          <Link href={`/biz/${b.slug}`} className="btn-light">See profile</Link>
          <Link href={`/compare?ids=${b.id}`} className="btn-light">Compare</Link>
          <Link href={`/biz/${b.slug}#write-review`} className="btn-light">★ Write a review</Link>
        </div>
      </div>
    </article>
  );
}

export function CategorySelect({ categories, value, name = "cat", label = "Business type", allLabel = "All business types", autoSubmit = true }:
  { categories: { slug: string; name: string }[]; value?: string; name?: string; label?: string; allLabel?: string | null; autoSubmit?: boolean }) {
  return (
    <>
      <label htmlFor={`sel-${name}`} className="sr-only">{label}</label>
      <select id={`sel-${name}`} name={name} defaultValue={value || ""} className="input rounded-full py-2 text-sm" {...(autoSubmit ? { "data-autosubmit": "1" } : {})}>
        {allLabel !== null && <option value="">{allLabel}</option>}
        {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
      </select>
    </>
  );
}
