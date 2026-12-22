import Link from "next/link";
import { requireAdmin, clean, pageOf, rangeOf, when } from "@/lib/admin";
import { Empty, LoadError, Pager, Row, SearchBox } from "@/components/AdminUi";
import { AdminAction } from "@/components/AdminAction";
import { StarIcons } from "@/components/ui";
import { removeContent } from "../actions";

export default async function Reviews({ searchParams: sp }: { searchParams: { q?: string; page?: string } }) {
  const { db } = await requireAdmin();
  const page = pageOf(sp.page), q = clean(sp.q);
  let query = db.from("reviews").select("*, profiles(display_name), businesses(id,name)", { count: "exact" }).order("created_at", { ascending: false }).range(...rangeOf(page));
  if (q) query = query.ilike("body", `%${q}%`);
  const { data, count, error } = await query;
  return (
    <section className="card p-5">
      <SearchBox q={sp.q} placeholder="Search review text" />
      <p className="mb-2 text-sm text-muted">Remove only spam, fakes or abuse, not honest low ratings. Every removal and its reason is kept in History.</p>
      <LoadError message={error?.message} />
      {data?.length === 0 && <Empty>No reviews found.</Empty>}
      {data?.map((r) => (
        <Row key={r.id}>
          <p><strong>{r.profiles?.display_name}</strong> on <Link href={`/admin/businesses/${r.businesses?.id}`} className="font-semibold underline">{r.businesses?.name}</Link> <StarIcons value={r.stars} /> <span className="text-muted">{r.stars}/5 · {when(r.created_at)}</span></p>
          <p className="whitespace-pre-line">{r.body}</p>
          <AdminAction action={removeContent} values={{ id: r.id, kind: "review" }} label="Remove review" confirmText="Remove this review permanently?">
            <label htmlFor={`why-${r.id}`} className="sr-only">Reason</label>
            <input id={`why-${r.id}`} name="reason" required minLength={3} maxLength={200} placeholder="Reason (required)" className="input w-56 py-1.5" />
          </AdminAction>
        </Row>))}
      <Pager path="/admin/reviews" page={page} total={count || 0} params={{ q: sp.q }} />
    </section>
  );
}
