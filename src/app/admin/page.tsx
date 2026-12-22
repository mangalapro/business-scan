import Link from "next/link";
import { requireAdmin, LIVE_SUB, when } from "@/lib/admin";
import { Empty, LoadError, Row } from "@/components/AdminUi";

export default async function Overview() {
  const { db } = await requireAdmin();
  const week = new Date(Date.now() - 7 * 86400000).toISOString();
  const n = (t: string) => db.from(t).select("*", { count: "exact", head: true });
  const r = await Promise.all([
    n("business_licenses").eq("status", "pending"), n("businesses"), n("businesses").eq("published", false), n("profiles"), n("profiles").gte("created_at", week),
    n("reviews").gte("created_at", week), n("leads").gte("created_at", week), n("subscriptions").in("status", LIVE_SUB), n("sponsorships").gt("ends_at", new Date().toISOString()),
  ]);
  const { data: newest, error } = await db.from("businesses").select("id,name,city,state,created_at,published").order("created_at", { ascending: false }).limit(8);
  const c = r.map((x) => (x.error ? "–" : x.count ?? 0));
  const tiles: [string, string | number, string][] = [
    ["Listings", c[1], "/admin/businesses"], ["Hidden listings", c[2], "/admin/businesses?show=hidden"], ["People", c[3], "/admin/users"], ["New people, 7 days", c[4], "/admin/users"],
    ["New reviews, 7 days", c[5], "/admin/reviews"], ["Quote requests, 7 days", c[6], "/admin/quotes"], ["Paid subscriptions", c[7], "/admin/businesses?show=paid"], ["Active sponsors", c[8], "/admin/businesses?show=sponsored"],
  ];
  return (
    <>
      <LoadError message={error?.message} />
      {Number(c[0]) > 0 && (
        <Link href="/admin/licenses" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold bg-[#FFFCF2] p-4 font-semibold">
          <span>{c[0] === 1 ? "1 license is" : `${c[0]} licenses are`} waiting for your review</span><span className="btn-rust">Review now</span>
        </Link>)}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{tiles.map(([label, v, href]) => (
        <Link key={label} href={href} className="card p-4 hover:border-ink"><div className="font-display text-3xl font-bold">{v}</div><div className="text-sm text-muted">{label}</div></Link>))}</div>
      <section className="card p-5">
        <h2 className="mb-1 text-xl font-bold">Newest listings</h2>
        {newest?.length === 0 && <Empty>No listings yet.</Empty>}
        {newest?.map((b) => <Row key={b.id}><Link href={`/admin/businesses/${b.id}`} className="font-semibold underline">{b.name}</Link> · {b.city}, {b.state} <span className="text-muted">· {when(b.created_at)}{b.published ? "" : " · hidden"}</span></Row>)}
      </section>
    </>
  );
}
