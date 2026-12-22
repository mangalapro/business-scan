import Link from "next/link";
import { requireAdmin, clean, pageOf, rangeOf, when } from "@/lib/admin";
import { Empty, LoadError, Pager, Row, SearchBox } from "@/components/AdminUi";
import { AdminAction } from "@/components/AdminAction";
import { removeContent } from "../actions";

const KINDS = { posts: "Posts", deals: "Deals", comments: "Comments" } as const;
type Item = { id: string; created_at: string; title?: string; body?: string; details?: string; businesses?: { id: string; name: string } | null; profiles?: { display_name: string } | null; posts?: { title: string } | null };

export default async function Posts({ searchParams: sp }: { searchParams: { q?: string; type?: string; page?: string } }) {
  const { db } = await requireAdmin();
  const type = (sp.type === "deals" || sp.type === "comments" ? sp.type : "posts") as keyof typeof KINDS;
  const page = pageOf(sp.page), q = clean(sp.q);
  let query = db.from(type).select(type === "comments" ? "*, profiles(display_name), posts(title)" : "*, businesses(id,name)", { count: "exact" }).order("created_at", { ascending: false }).range(...rangeOf(page));
  if (q) query = query.ilike(type === "comments" ? "body" : "title", `%${q}%`);
  const { data, count, error } = await query;
  const kind = type.slice(0, -1);
  return (
    <section className="card p-5">
      <div className="mb-3 flex flex-wrap gap-2">{Object.entries(KINDS).map(([k, v]) => <Link key={k} href={`/admin/posts?type=${k}`} className={k === type ? "btn-dark" : "btn-light"}>{v}</Link>)}</div>
      <SearchBox q={sp.q} placeholder={`Search ${type}`}><input type="hidden" name="type" value={type} /></SearchBox>
      <LoadError message={error?.message} />
      {data?.length === 0 && <Empty>No {type} found.</Empty>}
      {((data || []) as unknown as Item[]).map((p) => (
        <Row key={p.id}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-muted">{p.businesses ? <Link href={`/admin/businesses/${p.businesses.id}`} className="font-semibold text-ink underline">{p.businesses.name}</Link> : <><strong className="text-ink">{p.profiles?.display_name}</strong> on “{p.posts?.title}”</>} · {when(p.created_at)}</p>
              {p.title && <p className="font-semibold">{p.title}</p>}<p className="whitespace-pre-line">{p.body || p.details}</p>
            </div>
            <AdminAction action={removeContent} values={{ id: p.id, kind }} label="Remove" confirmText={`Remove this ${kind} permanently?`} />
          </div>
        </Row>))}
      <Pager path="/admin/posts" page={page} total={count || 0} params={{ type, q: sp.q }} />
    </section>
  );
}
