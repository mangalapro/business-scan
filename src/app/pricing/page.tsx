import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { getMyBusinesses } from "@/lib/data";
import { PLANS, ADDONS, ADDON_TRIAL_DAYS, type PlanKey } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pricing – simple prices for local businesses" };

const FEATURES: [string, string, string, string, string][] = [
  ["Business profile, hours, photos", "✓", "✓", "✓", "✓"],
  ["Show your logo", "$1/mo add-on", "✓", "✓", "✓"],
  ["Show your license & ✓ Licensed badge", "$1/mo add-on", "✓", "✓", "✓"],
  ["Posts, deals, events", "✓", "✓", "✓", "✓"],
  ["Reviews, replies & recommendations", "✓", "✓", "✓", "✓"],
  ["Quote requests (leads) & lead inbox", "✓", "✓", "✓", "✓"],
  ["Shown in AI search & city guide pages", "✓", "✓", "✓", "✓"],
  ["Licensed & verified badge", "—", "✓", "✓", "✓"],
  ["Services & prices menu with booking", "—", "✓", "✓", "✓"],
  ["Chat with customers", "—", "✓", "✓", "✓"],
  ["Ranking scans", "1 total", "Monthly · 3 phrases", "Weekly · 10 phrases", "Twice a week · 25 phrases"],
  ["Competitor tracking", "—", "—", "✓", "✓"],
  ["Locations", "1", "1", "Up to 5", "Unlimited"],
  ["Support", "Email", "Email", "Priority", "Priority + setup help"],
];

const FAQ = [
  ["Is the free listing really free?", "Yes. Any licensed local business can list, post, collect reviews and receive quote requests at no cost."],
  ["Can I cancel any time?", "Yes. Plans are month to month. Cancel from your dashboard and your plan ends at the close of the billing period."],
  ["Does paying improve my rating or my place in search?", "No. Star ratings, reviews, your Business Scan score and AI search results are never for sale."],
  ["How do quote requests work?", "A customer describes what they need and agrees to be contacted by the businesses they pick. You see their request and contact details in your dashboard."],
  ["What is a ranking scan?", "A check of where your business shows on Google Maps from 49 points around it, with the competitors who beat you and what to fix first."],
];

export default async function Pricing() {
  const user = await getUser();
  const mine = user ? await getMyBusinesses(user.id) : [];

  function Buy({ plan, label, cls }: { plan: string; label: string; cls: string }) {
    if (!user) return <Link href="/login?next=/pricing" className={`${cls} w-full`}>{label}</Link>;
    if (!mine.length) return <Link href="/dashboard" className={`${cls} w-full`}>Add your business first</Link>;
    return (
      <form action="/api/stripe/checkout" method="post" className="flex flex-col gap-2">
        <input type="hidden" name="plan" value={plan} />
        {mine.length > 1 ? (
          <select name="business_id" aria-label="Business" className="input py-2 text-sm text-ink">{mine.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
        ) : <input type="hidden" name="business_id" value={mine[0].id} />}
        <button className={`${cls} w-full`}>{label}</button>
      </form>
    );
  }

  const plans: { key: PlanKey; tag: string; items: string[]; popular?: boolean }[] = [
    { key: "free", tag: "Get found by local customers", items: ["Business profile with logo, hours, address and photos", "Post updates, deals and events", "Reviews and recommendations", "Receive quote requests", "1 free ranking scan"] },
    { key: "starter", tag: "For businesses ready to grow", items: ["Everything in Free", "✓ Licensed & verified badge", "Services & prices menu with booking", "Customer chat and messages", "Monthly ranking scan (3 search phrases)"] },
    { key: "pro", tag: "For busy businesses", popular: true, items: ["Everything in Starter", "Weekly ranking scans (10 search phrases)", "Competitor tracking and fix lists", "Up to 5 locations", "Priority support"] },
    { key: "premium", tag: "For multi-location and high-volume businesses", items: ["Everything in Pro", "Ranking scans twice a week (25 search phrases)", "Unlimited locations", "Priority support and setup help"] },
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-16 pt-8">
      <div className="mx-auto mb-7 max-w-[720px] text-center">
        <h1 className="font-display text-4xl font-bold">Simple prices for local businesses</h1>
        <p className="mt-2 text-lg text-[#4A5560]">Add your business free. Upgrade for booking, price menus, chat and ranking scans. Month to month, cancel any time.</p>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(250px,1fr))] gap-5">
        {plans.map((p) => {
          const dark = !!p.popular;
          return (
            <section key={p.key} className={`flex flex-col rounded-2xl border p-6 ${dark ? "border-gold bg-ink text-white" : "border-line bg-white"}`}>
              <div className="flex items-center justify-between"><h2 className="text-2xl font-bold">{PLANS[p.key].name}</h2>{dark && <span className="pill bg-gold text-ink">Most popular</span>}</div>
              <p className={`text-sm ${dark ? "text-[#C9CED4]" : "text-muted"}`}>{p.tag}</p>
              <p className="my-4"><span className="font-display text-4xl font-bold">${PLANS[p.key].monthly}</span> <span className="text-sm">{p.key === "free" ? "forever" : "/month"}</span></p>
              <ul className="mb-5 list-disc space-y-1 pl-5 text-sm">{p.items.map((i) => <li key={i}>{i}</li>)}</ul>
              <div className="mt-auto">{p.key === "free" ? <Link href="/dashboard" className="btn-dark w-full">Add My Business free</Link> : <Buy plan={p.key} label={`Start ${PLANS[p.key].name}`} cls={dark ? "btn bg-gold text-ink" : "btn-dark"} />}</div>
            </section>
          );
        })}
      </div>

      <section className="mt-8 rounded-2xl border border-gold bg-[#FFFCF2] p-6">
        <h2 className="text-xl font-bold">Free account add-ons</h2>
        <p className="mb-3 text-sm text-muted">The Free plan lists your business at no cost. Add only what you need, {ADDON_TRIAL_DAYS} days free, then $1/month each. Cancel any time from your dashboard and billing stops right away.</p>
        <div className="grid gap-3 sm:grid-cols-2">{Object.values(ADDONS).map((a) => (
          <div key={a.name} className="rounded-xl bg-white p-4"><div className="flex justify-between"><strong>{a.name}</strong><span className="font-bold">${a.monthly}/mo</span></div><p className="text-sm text-muted">{a.blurb}</p></div>))}</div>
        <p className="mt-3 text-sm"><Link href="/dashboard" className="font-semibold text-rust underline">Turn them on in your dashboard</Link></p>
      </section>

      <h2 className="mb-3 mt-10 text-2xl font-bold">Compare plans</h2>
      <div className="overflow-x-auto">
        <table className="card w-full min-w-[760px] border-separate border-spacing-0 overflow-hidden text-sm">
          <thead><tr className="bg-sand"><th scope="col" className="p-3 text-left">Feature</th><th scope="col" className="p-3 text-left">Free</th><th scope="col" className="p-3 text-left">Starter</th><th scope="col" className="p-3 text-left">Pro</th><th scope="col" className="p-3 text-left">Premium</th></tr></thead>
          <tbody>{FEATURES.map((f) => <tr key={f[0]}>{f.map((c, i) => i === 0 ? <th key={i} scope="row" className="border-t border-[#EFEDE6] p-3 text-left font-normal">{c}</th> : <td key={i} className="border-t border-[#EFEDE6] p-3">{c}</td>)}</tr>)}</tbody>
        </table>
      </div>

      <h2 className="mb-3 mt-10 text-2xl font-bold">Questions</h2>
      <div className="card px-5">{FAQ.map(([q, a]) => <div key={q} className="border-b border-[#EFEDE6] py-4 last:border-0"><h3 className="font-bold">{q}</h3><p className="text-sm text-[#4A5560]">{a}</p></div>)}</div>
    </div>
  );
}
