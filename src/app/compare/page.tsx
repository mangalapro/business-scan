import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { listBusinesses } from "@/lib/data";
import { Initials, CallButton } from "@/components/ui";
import { openNow, priceSigns, hoursTable } from "@/lib/util";
import type { BizWithStats } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Compare businesses side by side" };

type Row = { label: string; text: (b: BizWithStats) => string; val?: (b: BizWithStats) => number; best?: string; flag?: boolean };

export default async function Compare({ searchParams }: { searchParams: { a?: string; b?: string; c?: string; ids?: string } }) {
  const all = await listBusinesses();
  const pre = (searchParams.ids || "").split(",").filter(Boolean);
  const slots = [searchParams.a || pre[0] || "", searchParams.b || pre[1] || "", searchParams.c || pre[2] || ""];
  const chosen = slots.map((id) => all.find((x) => x.id === id) || null);
  const picked = chosen.filter(Boolean) as BizWithStats[];
  const today = new Date().toISOString().slice(0, 10);
  const { data: deals } = picked.length ? await supabaseServer().from("deals").select("business_id,title").in("business_id", picked.map((p) => p.id)).gte("ends_at", today) : { data: [] };
  const { data: menu } = picked.length ? await supabaseServer().from("menu_items").select("business_id,name,price,sort").in("business_id", picked.map((p) => p.id)).order("sort") : { data: [] };
  const dealOf = (id: string) => (deals || []).find((d) => d.business_id === id)?.title || "None right now";
  const pricesOf = (id: string) => (menu || []).filter((m) => m.business_id === id).slice(0, 2).map((m) => `${m.name} ${m.price}`).join(" · ") || "—";

  const rows: Row[] = [
    { label: "Rating", text: (b) => b.stats.review_count ? `${Number(b.stats.avg_stars).toFixed(1)} ★` : "No reviews yet", val: (b) => b.stats.review_count ? Number(b.stats.avg_stars) : -1, best: "Highest" },
    { label: "Number of reviews", text: (b) => String(b.stats.review_count), val: (b) => b.stats.review_count, best: "Most" },
    { label: "Business Scan score", text: (b) => `${b.stats.score} / 99`, val: (b) => b.stats.score, best: "Best" },
    { label: "Neighbor recommendations", text: (b) => String(b.stats.rec_count), val: (b) => b.stats.rec_count, best: "Most" },
    { label: "Price level", text: (b) => priceSigns(b.price_level), val: (b) => -(b.price_level || 9), best: "Lowest" },
    { label: "Open now", text: (b) => (openNow(b.hours).open ? "Open now" : "Closed now"), val: (b) => (openNow(b.hours).open ? 1 : 0), best: "Open", flag: true },
    { label: "Hours", text: (b) => hoursTable(b.hours).map((h) => `${h.day} ${h.time}`).join(", ") },
    { label: "Licensed & verified", text: (b) => (b.stats.verified ? "✓ Verified" : "Not yet verified"), val: (b) => (b.stats.verified ? 1 : 0), best: "Verified", flag: true },
    { label: "Current deal", text: (b) => dealOf(b.id) },
    { label: "Sample prices", text: (b) => pricesOf(b.id) },
    { label: "Services", text: (b) => b.services.join(", ") || "—" },
    { label: "Languages", text: (b) => b.languages.join(", ") },
    { label: "Area", text: (b) => b.neighborhood || b.city },
  ];
  const winners = (r: Row) => {
    if (!r.val || picked.length < 2) return new Set<string>();
    const vs = picked.map((b) => r.val!(b)); const top = Math.max(...vs);
    const w = picked.filter((b) => r.val!(b) === top);
    if (r.flag) return top > 0 && w.length < picked.length ? new Set(w.map((b) => b.id)) : new Set<string>();
    return w.length === 1 ? new Set([w[0].id]) : new Set<string>();
  };
  const sameType = new Set(picked.map((b) => b.category_slug)).size <= 1;

  return (
    <div className="mx-auto max-w-[1320px] px-5 pb-16 pt-6">
      <h1 className="font-display text-3xl font-bold">Compare businesses</h1>
      <p className="mb-4 text-muted">Pick up to three businesses to see them side by side. Sponsored placement never changes these numbers.</p>
      <form className="mb-4 flex flex-wrap items-end gap-3">
        {["a", "b", "c"].map((k, i) => (
          <div key={k} className="min-w-[220px] flex-1">
            <label htmlFor={`cmp-${k}`} className="label">Business {i + 1}</label>
            <select id={`cmp-${k}`} name={k} defaultValue={slots[i]} className="input" data-autosubmit="1">
              <option value="">{i === 0 ? "Choose a business" : "None"}</option>
              {all.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.categoryName}</option>)}
            </select>
          </div>
        ))}
        <noscript><button className="btn-dark">Compare</button></noscript>
      </form>
      <div className="overflow-x-auto">
        <table className="card w-full min-w-[860px] border-separate border-spacing-0 overflow-hidden text-sm">
          <thead>
            <tr className="bg-sand">
              <th scope="col" className="w-48 p-4 text-left">Business</th>
              {chosen.map((b, i) => (
                <th key={i} scope="col" className="border-l border-line p-4 text-left">
                  {b ? <div className="flex items-center gap-2"><Initials b={b} size={40} /><div><div className="font-bold">{b.name}</div><div className="text-xs font-normal text-muted">{b.categoryName}</div></div></div> : <span className="text-muted">—</span>}
                </th>))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const w = winners(r);
              return (
                <tr key={r.label}>
                  <th scope="row" className="border-t border-[#EFEDE6] p-3 text-left font-semibold text-[#33404C]">{r.label}</th>
                  {chosen.map((b, i) => (
                    <td key={i} className={`border-l border-t border-[#EFEDE6] p-3 ${b && w.has(b.id) ? "bg-[#F1F8EE]" : ""}`}>
                      {b ? r.text(b) : "—"}
                      {b && w.has(b.id) && <span className="pill ml-1.5 bg-leaf text-white">{r.best}</span>}
                    </td>))}
                </tr>
              );
            })}
            <tr>
              <td className="border-t border-[#EFEDE6] p-3" />
              {chosen.map((b, i) => (
                <td key={i} className="border-l border-t border-[#EFEDE6] p-3">
                  {b && <div className="flex flex-wrap gap-2">
                    {b.phone && <CallButton phone={b.phone} className="btn-rust" />}
                    <Link href={`/biz/${b.slug}`} className="btn-dark">See profile</Link>
                  </div>}
                </td>))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-muted">
        {picked.length < 2 ? "Choose at least two businesses to see which one leads each row." : sameType ? "Green marks the leader in each row. Ties are not marked." : "These businesses are different types. For a fair comparison, pick businesses of the same type."}
      </p>
    </div>
  );
}
