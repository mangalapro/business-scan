import Link from "next/link";
import { requireAdmin, clean, pageOf, rangeOf } from "@/lib/admin";
import { Empty, LoadError, Pager, Row, SearchBox } from "@/components/AdminUi";
import { AdminAction } from "@/components/AdminAction";
import { setPublished } from "../actions";

export default async function Listings({ searchParams: sp }: { searchParams: { q?: string; show?: string; page?: string } }) {
  const { db } = await requireAdmin();
  const page = pageOf(sp.page), q = clean(sp.q);
  let query = db.from("businesses").select("id,name,slug,city,state,plan,published,profiles!businesses_owner_id_fkey(display_name)", { count: "exact" }).order("created_at", { ascending: false }).range(...rangeOf(page));
  if (q) query = query.or(`name.ilike.%${q}%,city.ilike.%${q}%,phone.ilike.%${q}%`);
  if (sp.show === "hidden") query = query.eq("published", false);
  if (sp.show === "paid") query = query.neq("plan", "free");
  if (sp.show === "sponsored") {
    const { data } = await db.from("sponsorships").select("business_id").gt("ends_at", new Date().toISOString());
    query = query.in("id", (data || []).map((s) => s.business_id));
  }
  const { data, count, error } = await query;
  return (
    <section className="card p-5">
      <SearchBox q={sp.q} placeholder="Search name, city or phone">
        <label htmlFor="show" className="sr-only">Show</label>
        <select id="show" name="show" defaultValue={sp.show || ""} className="input w-auto py-2"><option value="">All listings</option><option value="hidden">Hidden</option><option value="paid">On a paid plan</option><option value="sponsored">Sponsored</option></select>
      </SearchBox>
      <LoadError message={error?.message} />
      {data?.length === 0 && <Empty>No listings match.</Empty>}
      {data?.map((b) => (
        <Row key={b.id}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Link href={`/admin/businesses/${b.id}`} className="text-base font-semibold underline">{b.name}</Link> {!b.published && <span className="pill bg-[#FBE3DE] text-[#A3311E]">Hidden</span>}
              <div className="text-muted">{b.city}, {b.state} · <span className="capitalize">{b.plan}</span> plan · Owner: {(b.profiles as unknown as { display_name: string } | null)?.display_name}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/admin/businesses/${b.id}`} className="btn-dark">Manage</Link>
              <AdminAction action={setPublished} values={{ id: b.id, published: b.published ? "0" : "1" }} label={b.published ? "Hide" : "Show"} confirmText={b.published ? `Hide ${b.name} from the public site?` : undefined} />
            </div>
          </div>
        </Row>))}
      <Pager path="/admin/businesses" page={page} total={count || 0} params={{ q: sp.q, show: sp.show }} />
    </section>
  );
}
