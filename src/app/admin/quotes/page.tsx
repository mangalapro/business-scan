import Link from "next/link";
import { requireAdmin, pageOf, rangeOf, when } from "@/lib/admin";
import { Empty, LoadError, Pager, Row } from "@/components/AdminUi";

export default async function Quotes({ searchParams: sp }: { searchParams: { page?: string } }) {
  const { db } = await requireAdmin();
  const page = pageOf(sp.page);
  // Customers agreed to share their contact details only with the businesses they picked, so they aren't loaded here.
  const { data, count, error } = await db.from("leads").select("id,service,status,source,created_at,businesses(id,name)", { count: "exact" }).order("created_at", { ascending: false }).range(...rangeOf(page));
  return (
    <section className="card p-5">
      <p className="mb-2 text-sm text-muted">Shows which businesses get requests and how they follow up. Customer names and contact details stay private to the business the customer chose.</p>
      <LoadError message={error?.message} />
      {data?.length === 0 && <Empty>No quote requests yet.</Empty>}
      {data?.map((l) => { const b = l.businesses as unknown as { id: string; name: string } | null; return (
        <Row key={l.id}><div className="flex flex-wrap items-center justify-between gap-2">
          <span><Link href={`/admin/businesses/${b?.id}`} className="font-semibold underline">{b?.name}</Link>{l.service ? ` · ${l.service}` : ""} <span className="text-muted">· {when(l.created_at)}</span></span>
          <span className="pill bg-sand capitalize">{l.status}</span></div></Row>); })}
      <Pager path="/admin/quotes" page={page} total={count || 0} />
    </section>
  );
}
