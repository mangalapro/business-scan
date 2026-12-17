import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { getMyBusinesses } from "@/lib/data";
import { ADDONS, PLANS } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pricing – simple prices for local businesses" };

const FEATURES: [string, string, string, string][] = [
  ["Business profile, hours, photos", "✓", "✓", "✓"],
  ["Posts, deals, events", "✓", "✓", "✓"],
  ["Reviews & recommendations", "✓", "✓", "✓"],
  ["Licensed & verified badge", "—", "✓", "✓"],
  ["Services & prices menu", "—", "✓", "✓"],
  ["Online booking", "—", "✓", "✓"],
  ["Chat with customers", "—", "✓", "✓"],
  ["Ranking scans", "1 total", "Monthly · 3 phrases", "Weekly · 10 phrases"],
  ["Competitor tracking", "—", "—", "✓"],
  ["Locations", "1", "1", "Up to 5"],
];

const FAQ = [
  ["Is the free listing really free?", "Yes. Any licensed local business can list, post and collect reviews at no cost."],
  ["Can I cancel any time?", "Yes. Plans are month to month. Cancel from your dashboard and your plan ends at the close of the billing period."],
  ["Does paying improve my rating?", "No. Sponsorship changes placement and labels only. Star ratings, reviews and your Business Scan score are never for sale."],
  ["What is a ranking scan?", "A check of where your business shows on Google Maps from 49 points around it, with the competitors who beat you and what to fix first."],
];

export default async function Pricing({ searchParams }: { searchParams: { yearly?: string; taken?: string } }) {
  const yearly = searchParams.yearly === "1";
  const user = await getUser();
  const mine = user ? await getMyBusinesses(user.id) : [];
  const per = yearly ? "/year" : "/month";

  function Buy({ item, label, cls }: { item: string; label: string; cls: string }) {
    if (!user) return <Link href="/login?next=/pricing" className={`${cls} w-full`}>{label}</Link>;
    if (!mine.length) return <Link href="/dashboard" className={`${cls} w-full`}>List your business first</Link>;
    return (
      <form action="/api/stripe/checkout" method="post" className="flex flex-col gap-2">
        <input type="hidden" name="item" value={item} />
        {mine.length > 1 ? (
          <select name="business_id" aria-label="Business" className="input py-2 text-sm text-ink">{mine.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
        ) : <input type="hidden" name="business_id" value={mine[0].id} />}
        <button className={`${cls} w-full`}>{label}</button>
      </form>
    );
  }

  const plans = [
    { key: "free", tag: "Get found in Long Beach", price: "$0", per: "forever", cta: null, items: ["Business profile with logo, hours, address and photos", "Post updates, deals and events", "Customer reviews and recommendations", "Call, Directions and Share buttons", "1 free ranking scan"] },
    { key: "growth", tag: "For businesses ready to grow", price: `$${yearly ? PLANS.growth.yearly : PLANS.growth.monthly}`, per, cta: yearly ? "growth_yearly" : "growth_monthly", popular: true, items: ["Everything in Free", "✓ Licensed & verified badge", "Services & prices menu with booking", "Customer chat and messages", "Monthly ranking scan (3 search phrases)", "Profile analytics: views, calls, directions"] },
    { key: "pro", tag: "For busy and multi-location businesses", price: `$${yearly ? PLANS.pro.yearly : PLANS.pro.monthly}`, per, cta: yearly ? "pro_yearly" : "pro_monthly", items: ["Everything in Growth", "Weekly ranking scans (10 search phrases)", "Competitor tracking and fix lists", "Up to 5 locations", "Team accounts", "Priority support"] },
  ] as const;

  return (
    <div className="mx-auto max-w-[1200px] px-5 pb-16 pt-8">
      <div className="mx-auto mb-7 max-w-[720px] text-center">
        <h1 className="font-display text-4xl font-bold">Simple prices for local businesses</h1>
        <p className="mt-2 text-lg text-[#4A5560]">List your business free. Upgrade for booking, price menus and ranking scans. Month to month, cancel any time.</p>
        <div className="mt-4 inline-flex gap-1 rounded-full bg-[#EFEDE6] p-1">
          <Link href="/pricing" className={`rounded-full px-4 py-2 text-sm font-semibold ${!yearly ? "bg-ink text-white" : ""}`}>Monthly</Link>
          <Link href="/pricing?yearly=1" className={`rounded-full px-4 py-2 text-sm font-semibold ${yearly ? "bg-ink text-white" : ""}`}>Yearly (2 months free)</Link>
        </div>
        {searchParams.taken && <p className="mt-3 font-semibold text-[#A3311E]">Another business already holds Top sponsor in your category. Try Featured, or check back when it ends.</p>}
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-5">
        {plans.map((p) => {
          const dark = "popular" in p && p.popular;
          return (
            <section key={p.key} className={`flex flex-col rounded-2xl border p-6 ${dark ? "border-gold bg-ink text-white" : "border-line bg-white"}`}>
              <div className="flex items-center justify-between"><h2 className="text-2xl font-bold">{PLANS[p.key].name}</h2>{dark && <span className="pill bg-gold text-ink">Most popular</span>}</div>
              <p className={`text-sm ${dark ? "text-[#C9CED4]" : "text-muted"}`}>{p.tag}</p>
              <p className="my-4"><span className="font-display text-4xl font-bold">{p.price}</span> <span className="text-sm">{p.per}</span></p>
              <ul className="mb-5 list-disc space-y-1 pl-5 text-sm">{p.items.map((i) => <li key={i}>{i}</li>)}</ul>
              <div className="mt-auto">{p.cta ? <Buy item={p.cta} label={`Start ${PLANS[p.key].name}`} cls={dark ? "btn bg-gold text-ink" : "btn-dark"} /> : <Link href="/dashboard" className="btn-dark w-full">List my business free</Link>}</div>
            </section>
          );
        })}
      </div>

      <h2 className="mb-1 mt-10 text-2xl font-bold">Sponsor add-ons</h2>
      <p className="mb-4 text-sm text-muted">Add to any plan. Sponsored places are always labeled, and paying never changes star ratings, reviews or your Business Scan score.</p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-4">
        {(Object.keys(ADDONS) as (keyof typeof ADDONS)[]).map((k) => (
          <section key={k} className="card flex flex-col p-4">
            <h3 className="font-bold">{ADDONS[k].name}</h3>
            <p className="font-bold text-rust">${ADDONS[k].price}/{ADDONS[k].per}</p>
            <p className="mb-3 text-sm text-muted">{ADDONS[k].desc}</p>
            <div className="mt-auto"><Buy item={k} label="Buy" cls="btn-light" /></div>
          </section>
        ))}
      </div>

      <h2 className="mb-3 mt-10 text-2xl font-bold">Compare plans</h2>
      <div className="overflow-x-auto">
        <table className="card w-full min-w-[640px] border-separate border-spacing-0 overflow-hidden text-sm">
          <thead><tr className="bg-sand"><th scope="col" className="p-3 text-left">Feature</th><th scope="col" className="p-3 text-left">Free</th><th scope="col" className="p-3 text-left">Growth</th><th scope="col" className="p-3 text-left">Pro</th></tr></thead>
          <tbody>{FEATURES.map((f) => <tr key={f[0]}>{f.map((c, i) => i === 0 ? <th key={i} scope="row" className="border-t border-[#EFEDE6] p-3 text-left font-normal">{c}</th> : <td key={i} className="border-t border-[#EFEDE6] p-3">{c}</td>)}</tr>)}</tbody>
        </table>
      </div>

      <h2 className="mb-3 mt-10 text-2xl font-bold">Questions</h2>
      <div className="card px-5">{FAQ.map(([q, a]) => <div key={q} className="border-b border-[#EFEDE6] py-4 last:border-0"><h3 className="font-bold">{q}</h3><p className="text-sm text-[#4A5560]">{a}</p></div>)}</div>
    </div>
  );
}
